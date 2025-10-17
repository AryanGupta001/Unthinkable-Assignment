import React from "react";
import Chat from "./components/Chat.jsx";

const App = () => {
  return (
    <div style={{ background: "#f5f7fb" }}>
      <div className="app-root">
        <header className="app-header">
          <h1 className="brand">AI Support</h1>
          <p className="subtitle">Simple React Frontend</p>
      </header>

      <main className="app-main">
        <Chat />
      </main>

      <footer className="app-footer">
    
      </footer>
    </div>
    </div>
  );
};

export default App;
