const { Notification } = require('../models');

/**
 * Persist an in-app notification and optionally push it over Socket.IO.
 */
async function createNotification({ userId, title, message, type = 'INFO', linkUrl = null, io = null, tx = null }) {
  try {
    const notif = await Notification.create(
      {
        user_id: userId,
        title,
        message,
        type,
        link_url: linkUrl,
        is_read: false,
      },
      tx ? { transaction: tx } : undefined
    );
    if (io) {
      io.to(`user:${userId}`).emit('notification:new', notif);
    }
    return notif;
  } catch (err) {
    console.error('createNotification error:', err.message);
    return null;
  }
}

/**
 * Create multiple notifications in one query and emit socket events per user.
 */
async function createNotificationsBulk(items, { io = null, tx = null } = {}) {
  if (!Array.isArray(items) || items.length === 0) return [];
  try {
    const rows = items.map((item) => ({
      user_id: item.userId,
      title: item.title,
      message: item.message,
      type: item.type || 'INFO',
      link_url: item.linkUrl || null,
      is_read: false,
    }));
    const created = await Notification.bulkCreate(rows, tx ? { transaction: tx } : undefined);
    if (io) {
      created.forEach((n) => {
        io.to(`user:${n.user_id}`).emit('notification:new', n);
      });
    }
    return created;
  } catch (err) {
    console.error('createNotificationsBulk error:', err.message);
    return [];
  }
}

module.exports = {
  createNotification,
  createNotificationsBulk,
};
