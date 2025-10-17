const express = require('express');
const router = express.Router();
const { v4: uuidv4 } = require('uuid');

const Session = require('../models/Session');
const { generateReply } = require('../lib/geminiClient');

// Create/continue a chat message and get assistant reply
// POST /api/chat
// body: { sessionId?: string, message: "user text" }
router.post('/', async (req, res) => {
  try {
    const { sessionId, message } = req.body;
    if (!message) return res.status(400).json({ error: 'message required' });

    let session = null;
    let sid = sessionId;
    if (sid) {
      session = await Session.findOne({ sessionId: sid });
    }
    if (!session) {
      sid = uuidv4();
      session = new Session({ sessionId: sid, messages: [] });
    }

    // push user message
    session.messages.push({ role: 'user', text: message });

    // Prepare history for LLM — simple: pass all messages (or last N)
    const history = session.messages.map(m => ({ role: m.role, text: m.text }));

    // generate assistant reply using Gemini
    const assistantText = await generateReply(history, message);

    // save assistant message
    session.messages.push({ role: 'assistant', text: assistantText });
    await session.save();

    res.json({
      sessionId: sid,
      reply: assistantText
    });
  } catch (err) {
    console.error('chat error', err);
    res.status(500).json({ error: 'internal error' });
  }
});

// Restore session messages
// GET /api/chat/session/:sessionId
router.get('/session/:sessionId', async (req, res) => {
  const { sessionId } = req.params;
  const session = await Session.findOne({ sessionId });
  if (!session) return res.status(404).json({ error: 'session not found' });
  res.json({ sessionId: session.sessionId, messages: session.messages });
});

module.exports = router;
