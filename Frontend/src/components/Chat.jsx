// src/components/Chat.jsx
import React, { useState, useRef, useEffect } from "react";

/**
 * Environment: set REACT_APP_API_BASE_URL in your React .env if backend is on a different origin,
 * e.g. REACT_APP_API_BASE_URL=http://localhost:4000
 */
const API_BASE = process.env.VITE_API_BASE_URL || "";
 // empty uses same origin (CRA proxy)

const MAX_MESSAGE_LENGTH = 5000; // truncate huge messages to avoid large payloads

// small helper to create stable-ish ids
const makeId = () => `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;

// simple sanitizer (keeps text, trims, prevents accidental huge messages)
const sanitize = (text) => {
  if (typeof text !== "string") return "";
  const trimmed = text.trim();
  if (trimmed.length === 0) return "";
  return trimmed.length > MAX_MESSAGE_LENGTH ? trimmed.slice(0, MAX_MESSAGE_LENGTH) : trimmed;
};

// localStorage keys
const LS_SESSION_KEY = "chatSessionId";
const LS_MESSAGES_KEY = "chatMessages_v1";

const mapServerMessageToUI = (m, idx) => {
  // server messages expected as { role: "user"|"assistant"|"system", text, timestamp }
  return {
    id: m.id || `${m.role}-${idx}-${new Date(m.timestamp || Date.now()).getTime()}`,
    sender: m.role === "user" ? "user" : "bot",
    text: m.text || m.body || "",
    time: m.timestamp || new Date().toISOString(),
  };
};

const Chat = () => {
  const [messages, setMessages] = useState(() => {
    // load initial from localStorage so UI appears instantly
    try {
      const raw = localStorage.getItem(LS_MESSAGES_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length) return parsed;
      }
    } catch (e) {
      // ignore parse errors
    }
    // default welcome
    return [
      {
        id: "bot-welcome",
        sender: "bot",
        text: "Hello! How can I help you today?",
        time: new Date().toISOString(),
      },
    ];
  });

  const [input, setInput] = useState("");
  const [sessionId, setSessionId] = useState(() => localStorage.getItem(LS_SESSION_KEY) || null);
  const [isSending, setIsSending] = useState(false);
  const listRef = useRef(null);

  // scroll to bottom on messages change
  useEffect(() => {
    if (listRef.current) {
      listRef.current.scrollTop = listRef.current.scrollHeight;
    }
    // persist messages locally for instant restore on reload
    try {
      localStorage.setItem(LS_MESSAGES_KEY, JSON.stringify(messages));
    } catch (e) {
      // ignore storage exceptions
    }
  }, [messages]);

  // On mount: try to restore from server if we have a session id.
  useEffect(() => {
    const sid = sessionId;
    if (!sid) return;

    let didCancel = false;
    const restore = async () => {
      try {
        const res = await fetch(`${API_BASE}/api/chat/session/${sid}`);
        if (!res.ok) {
          // server might not have the session — remove local session and keep local messages
          console.warn("No server session available:", res.status);
          localStorage.removeItem(LS_SESSION_KEY);
          setSessionId(null);
          return;
        }
        const data = await res.json();
        if (didCancel) return;
        // normalize server messages
        const serverMsgs = Array.isArray(data.messages)
          ? data.messages.map(mapServerMessageToUI)
          : [];

        // Merge strategy:
        // - If server has messages (likely authoritative), use server messages.
        // - Otherwise (server empty), keep local messages.
        if (serverMsgs.length) {
          setMessages(serverMsgs);
          // re-saving messages to localStorage happens in the other useEffect
        } else {
          console.log("Server returned empty message history; keeping local messages.");
        }
      } catch (err) {
        // network error — keep local messages (we already restored them from localStorage)
        console.warn("Error restoring session from server:", err);
      }
    };

    restore();
    return () => {
      didCancel = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []); // run only once on mount

  // helper to append message
  const pushMessage = (msg) => setMessages((prev) => [...prev, msg]);

  // send message to backend and process response
  const sendMessageToServer = async (sid, userText) => {
    setIsSending(true);
    try {
      const res = await fetch(`${API_BASE}/api/chat`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sessionId: sid, message: userText }),
      });

      if (!res.ok) {
        // read body for error info if available
        const errBody = await res.text().catch(() => "");
        throw new Error(`Server error ${res.status}: ${errBody}`);
      }

      const data = await res.json();
      // Expected: { sessionId, reply }
      const newSessionId = data.sessionId || sid;
      const assistantText = (typeof data.reply === "string" && data.reply) || "Sorry — no response.";

      // store session id persistently
      if (newSessionId) {
        localStorage.setItem(LS_SESSION_KEY, newSessionId);
        setSessionId(newSessionId);
      }

      // Append assistant reply
      pushMessage({
        id: makeId(),
        sender: "bot",
        text: assistantText,
        time: new Date().toISOString(),
      });
    } catch (err) {
      console.error("sendMessageToServer error:", err);
      // append friendly error message from assistant
      pushMessage({
        id: makeId(),
        sender: "bot",
        text: "Sorry — I couldn't reach the server. Please try again later.",
        time: new Date().toISOString(),
      });
    } finally {
      setIsSending(false);
    }
  };

  // Entry point when user submits text
  const addUserMessage = (rawText) => {
    const text = sanitize(rawText);
    if (!text) return;
    if (isSending) {
      // optional: queue, for now we prevent concurrent sends
      pushMessage({
        id: makeId(),
        sender: "bot",
        text: "Please wait for the previous message to finish.",
        time: new Date().toISOString(),
      });
      return;
    }

    const userMsg = {
      id: makeId(),
      sender: "user",
      text,
      time: new Date().toISOString(),
    };

    // optimistic UI: append user message immediately
    pushMessage(userMsg);

    // add typing indicator
    const typingId = makeId();
    pushMessage({
      id: typingId,
      sender: "bot",
      text: "Typing...",
      time: new Date().toISOString(),
      meta: { typing: true },
    });

    // Send to server and when done remove typing indicator
    (async () => {
      await sendMessageToServer(sessionId, text);
      // remove typing indicator (if still present)
      setMessages((prev) => prev.filter((m) => m.id !== typingId));
    })();
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!input.trim() || isSending) return;
    const toSend = input;
    setInput("");
    addUserMessage(toSend);
  };

  const handleKeyDown = (e) => {
    // Enter sends, Shift+Enter newline
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSubmit(e);
    }
  };

  return (
    <div className="chat-container" style={{ maxWidth: 800, margin: "0 auto", fontFamily: "Inter, Roboto, sans-serif" }}>
      <div
        className="chat-window"
        ref={listRef}
        aria-live="polite"
        style={{
          height: "60vh",
          overflowY: "auto",
          border: "1px solid #e6e6e6",
          padding: 12,
          borderRadius: 8,
          background: "#fafafa",
        }}
      >
        {messages.map((msg) => (
          <div
            key={msg.id}
            style={{
              display: "flex",
              justifyContent: msg.sender === "user" ? "flex-end" : "flex-start",
              marginBottom: 8,
            }}
          >
            <div
              className={`chat-message ${msg.sender === "user" ? "from-user" : "from-bot"}`}
              style={{
                maxWidth: "78%",
                padding: "8px 12px",
                borderRadius: 12,
                background: msg.sender === "user" ? "#DCF8C6" : "#ffffff",
                boxShadow: "0 1px 2px rgba(0,0,0,0.06)",
                opacity: msg.meta?.typing ? 0.9 : 1,
                fontSize: 14,
                whiteSpace: "pre-wrap",
                wordBreak: "break-word",
              }}
            >
              <div className="message-content">{msg.text}</div>
              <div className="message-time" style={{ fontSize: 11, color: "#666", marginTop: 6, textAlign: "right" }}>
                {new Date(msg.time).toLocaleTimeString()}
              </div>
            </div>
          </div>
        ))}
      </div>

      <form className="chat-input-area" onSubmit={handleSubmit} style={{ marginTop: 12 }}>
        <textarea
          aria-label="Type your message"
          placeholder="Type your message... (Enter to send, Shift+Enter for newline)"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={handleKeyDown}
          className="chat-input"
          style={{
            width: "100%",
            padding: 8,
            borderRadius: 8,
            border: "1px solid #ddd",
            resize: "vertical",
            fontSize: 14,
            minHeight: 44,
          }}
          disabled={isSending}
          maxLength={MAX_MESSAGE_LENGTH}
        />
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: 8 }}>
          <div style={{ color: "#666", fontSize: 12 }}>{isSending ? "Sending..." : ""}</div>
          <button
            type="submit"
            className="chat-send"
            style={{
              padding: "8px 16px",
              borderRadius: 8,
              border: "none",
              background: isSending ? "#ccc" : "#007bff",
              color: "#fff",
              cursor: isSending ? "not-allowed" : "pointer",
            }}
            disabled={isSending || !input.trim()}
          >
            Send
          </button>
        </div>
      </form>
    </div>
  );
};

export default Chat;
