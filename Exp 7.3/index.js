// server/index.js
const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const cors = require('cors');

const app = express();
app.use(cors());
app.use(express.json());

const server = http.createServer(app);
const io = new Server(server, {
  cors: { origin: '*' } // adjust for production
});

const PORT = process.env.PORT || 5000;

// In-memory store (for demo only)
const users = new Map(); // socketId -> { username, userId }

function nowISO() {
  return new Date().toISOString();
}

// Basic HTTP endpoints
app.get('/', (req, res) => res.send({ ok: true, ts: nowISO() }));
app.get('/users', (req, res) => {
  const list = [...users.values()];
  res.json(list);
});

// Socket.io handlers
io.on('connection', (socket) => {
  console.log('socket connected', socket.id);

  // Client should emit "join" with { userId, username }
  socket.on('join', (payload) => {
    const { userId, username } = payload || {};
    users.set(socket.id, { userId: userId || socket.id, username: username || `User-${socket.id.slice(0,5)}` });

    // broadcast updated user list
    io.emit('users', [...users.values()]);

    // welcome this user
    socket.emit('system', { text: `Welcome ${username || 'guest'}`, ts: nowISO() });

    // notify others
    socket.broadcast.emit('system', { text: `${username || 'A user'} joined the chat`, ts: nowISO() });
  });

  // handle public message: { text, userId, username }
  socket.on('message', (msg) => {
    const meta = users.get(socket.id) || {};
    const payload = {
      id: `${socket.id}:${Date.now()}`,
      text: msg.text,
      userId: meta.userId,
      username: meta.username,
      ts: nowISO()
    };
    // broadcast to all
    io.emit('message', payload);
  });

  // handle private message: { toUserId, text }
  socket.on('private_message', ({ toUserId, text }) => {
    // find socket by userId
    const dest = [...users.entries()].find(([_, v]) => v.userId === toUserId);
    const sender = users.get(socket.id) || {};
    const payload = {
      id: `${socket.id}:pm:${Date.now()}`,
      text,
      userId: sender.userId,
      username: sender.username,
      ts: nowISO(),
      private: true
    };
    if (dest) {
      const destSocketId = dest[0];
      socket.to(destSocketId).emit('private_message', payload);
      // echo to sender too
      socket.emit('private_message', { ...payload, toUserId });
    } else {
      socket.emit('system', { text: 'User not found for private message', ts: nowISO() });
    }
  });

  socket.on('typing', (isTyping) => {
    const sender = users.get(socket.id) || {};
    socket.broadcast.emit('typing', { userId: sender.userId, username: sender.username, typing: !!isTyping });
  });

  socket.on('disconnect', () => {
    const left = users.get(socket.id);
    users.delete(socket.id);
    io.emit('users', [...users.values()]);
    if (left) {
      io.emit('system', { text: `${left.username} left the chat`, ts: nowISO() });
    }
    console.log('socket disconnected', socket.id);
  });
});

server.listen(PORT, () => console.log(`Socket.io server running on http://localhost:${PORT}`));
