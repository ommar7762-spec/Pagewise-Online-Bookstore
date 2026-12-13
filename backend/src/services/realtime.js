const { Server } = require('socket.io');
const jwt = require('jsonwebtoken');
const config = require('../config');

let io = null;

/** Attach Socket.IO to the HTTP server. Clients authenticate with their access token. */
function init(httpServer) {
  io = new Server(httpServer, { cors: { origin: config.corsOrigins } });

  io.use((socket, next) => {
    try {
      const token = socket.handshake.auth && socket.handshake.auth.token;
      const payload = jwt.verify(token, config.jwtSecret, { algorithms: ['HS256'] });
      socket.data.user = { id: Number(payload.sub), role: payload.role };
      next();
    } catch {
      next(new Error('unauthorized'));
    }
  });

  io.on('connection', (socket) => {
    const { id, role } = socket.data.user;
    socket.join(`user:${id}`);
    if (role === 'staff' || role === 'admin') socket.join('staff');
  });
  return io;
}

// No-ops when the socket server is not running (e.g. in tests).
const emitToUser = (userId, event, payload) => io && io.to(`user:${userId}`).emit(event, payload);
const emitToStaff = (event, payload) => io && io.to('staff').emit(event, payload);

module.exports = { init, emitToUser, emitToStaff };
