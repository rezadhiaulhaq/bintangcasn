const jwt = require('jsonwebtoken');
const env = require('../config/env');
const { User, Role, ExamAttempt } = require('../models');

function setupSockets(io) {
  io.use(async (socket, next) => {
    try {
      const token = socket.handshake.auth?.token;
      if (!token) return next(); // Allow public batch slot updates
      const decoded = jwt.verify(token, env.jwt.secret);
      const user = await User.findByPk(decoded.userId, {
        include: [{ model: Role, as: 'roles', attributes: ['name'] }],
      });
      if (user) {
        socket.user = {
          id: user.id,
          full_name: user.full_name,
          roles: (user.roles || []).map((r) => r.name),
        };
      }
      next();
    } catch (err) {
      next();
    }
  });

  io.on('connection', (socket) => {
    if (socket.user) {
      socket.join(`user:${socket.user.id}`);
      const isAdmin = socket.user.roles.some((r) => r !== 'PARTICIPANT');
      if (isAdmin) {
        socket.join('admin');
      }
    }

    socket.on('join:batch', (batchId) => {
      if (batchId) socket.join(`batch:${batchId}`);
    });

    socket.on('exam:heartbeat', async ({ attemptId }) => {
      if (!socket.user || !attemptId) return;
      try {
        await ExamAttempt.update(
          { last_heartbeat_at: new Date(), connection_status: 'ONLINE' },
          { where: { id: attemptId, user_id: socket.user.id, status: 'IN_PROGRESS' } }
        );
        socket.emit('exam:time_sync', { serverNow: new Date().toISOString() });
      } catch (err) {
        // ignore transient errors
      }
    });

    socket.on('disconnect', () => {
      // Connection status is tracked via heartbeat timeout
    });
  });
}

module.exports = { setupSockets };
