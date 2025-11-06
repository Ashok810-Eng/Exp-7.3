// src/App.js
import React, { useEffect, useRef, useState } from 'react';
import { io } from 'socket.io-client';

const SOCKET_URL = process.env.REACT_APP_SOCKET_URL || 'http://localhost:5000';

function App() {
  const [socket, setSocket] = useState(null);
  const [username, setUsername] = useState('');
  const [userId] = useState(() => `u_${Math.random().toString(36).slice(2,9)}`);
  const [connectedUsers, setConnectedUsers] = useState([]);
  const [messages, setMessages] = useState([]); // {id, text, username, ts, private}
  const [input, setInput] = useState('');
  const [typingInfo, setTypingInfo] = useState(null);
  const inputRef = useRef(null);

  useEffect(() => {
    const s = io(SOCKET_URL, { transports: ['websocket', 'polling'] });
    setSocket(s);

    s.on('connect', () => console.log('connected', s.id));
    s.on('disconnect', () => console.log('disconnected'));
    s.on('users', (list) => setConnectedUsers(list));
    s.on('message', (m) => setMessages((prev) => [...prev, m]));
    s.on('system', (m) => setMessages((prev) => [...prev, { ...m, system: true }]));
    s.on('private_message', (m) => setMessages((prev) => [...prev, { ...m, private: true }]));
    s.on('typing', (t) => setTypingInfo(t));

    return () => s.disconnect();
  }, []);

  useEffect(() => {
    // auto-join after username entered
    if (socket && username) {
      socket.emit('join', { userId, username });
    }
  }, [socket, username, userId]);

  const sendMessage = (e) => {
    e?.preventDefault();
    if (!input.trim() || !socket) return;
    socket.emit('message', { text: input.trim() });
    setInput('');
    socket.emit('typing', false);
  };

  const sendPrivate = (toUserId) => {
    const text = prompt('Enter private message:');
    if (!text || !socket) return;
    socket.emit('private_message', { toUserId, text });
  };

  const handleTyping = (v) => {
    setInput(v);
    if (!socket) return;
    socket.emit('typing', v.length > 0);
  };

  return (
    <div style={{ padding: 20, fontFamily: 'sans-serif' }}>
      {!username ? (
        <div>
          <h2>Enter chat — choose a display name</h2>
          <input placeholder="Your name" onChange={(e) => setUsername(e.target.value)} />
          <p style={{ color: '#666' }}>You will be known as: <strong>{userId}</strong> (internal id)</p>
        </div>
      ) : (
        <div style={{ display: 'flex', gap: 20 }}>
          <div style={{ flex: 1, maxWidth: 720 }}>
            <h2>Chat Room</h2>

            <div style={{ border: '1px solid #ddd', padding: 10, height: 400, overflow: 'auto', borderRadius: 6 }}>
              {messages.map((m) => (
                <div key={m.id || `${m.ts}-${Math.random()}`} style={{ marginBottom: 8 }}>
                  {m.system ? (
                    <div style={{ color: '#666', fontStyle: 'italic' }}>{m.text} <small>— {new Date(m.ts).toLocaleTimeString()}</small></div>
                  ) : (
                    <div>
                      <strong>{m.username || 'Unknown'}</strong>
                      {m.private && <span style={{ marginLeft: 8, color: '#b00' }}>[private]</span>}
                      <div>{m.text}</div>
                      <small style={{ color: '#666' }}>{new Date(m.ts).toLocaleTimeString()}</small>
                    </div>
                  )}
                </div>
              ))}
              {typingInfo && <div style={{ color: '#666', fontStyle: 'italic' }}>{typingInfo.username} is typing...</div>}
            </div>

            <form onSubmit={sendMessage} style={{ marginTop: 10 }}>
              <input
                ref={inputRef}
                value={input}
                onChange={(e) => handleTyping(e.target.value)}
                placeholder="Type a message..."
                style={{ width: '70%', padding: 8 }}
              />
              <button type="submit" style={{ padding: 8, marginLeft: 8 }}>Send</button>
              <button type="button" style={{ padding: 8, marginLeft: 8 }} onClick={() => socket && socket.emit('typing', false)}>Stop typing</button>
            </form>
          </div>

          <div style={{ width: 220 }}>
            <h3>Users ({connectedUsers.length})</h3>
            <ul style={{ listStyle: 'none', padding: 0 }}>
              {connectedUsers.map((u) => (
                <li key={u.userId} style={{ padding: '6px 0', borderBottom: '1px solid #f0f0f0' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <div>
                      <div style={{ fontWeight: '600' }}>{u.username}</div>
                      <div style={{ fontSize: 12, color: '#666' }}>{u.userId}</div>
                    </div>
                    <div>
                      <button onClick={() => sendPrivate(u.userId)} style={{ fontSize: 12 }}>PM</button>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}
    </div>
  );
}

export default App;
