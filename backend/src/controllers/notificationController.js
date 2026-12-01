const { Notification, SystemSetting } = require('../models');

async function getActiveAnnouncement(req, res) {
  try {
    const row = await SystemSetting.findOne({ where: { setting_key: 'active_announcement' } });
    if (!row || !row.setting_value) {
      return res.json({ success: true, data: null });
    }
    const parsed = JSON.parse(row.setting_value);
    if (!parsed?.active) {
      return res.json({ success: true, data: null });
    }
    return res.json({ success: true, data: parsed });
  } catch (err) {
    return res.json({ success: true, data: null });
  }
}

async function listMyNotifications(req, res) {
  try {
    const [items, unreadCount] = await Promise.all([
      Notification.findAll({
        where: { user_id: req.user.id },
        order: [['created_at', 'DESC']],
        limit: 30,
      }),
      Notification.count({
        where: { user_id: req.user.id, is_read: false },
      }),
    ]);
    return res.json({ success: true, data: { items, unreadCount } });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Gagal memuat notifikasi.' });
  }
}

async function markAsRead(req, res) {
  try {
    const notif = await Notification.findOne({
      where: { id: req.params.id, user_id: req.user.id },
    });
    if (!notif) return res.status(404).json({ success: false, message: 'Notifikasi tidak ditemukan.' });
    await notif.update({ is_read: true });
    return res.json({ success: true, data: notif });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Gagal memperbarui notifikasi.' });
  }
}

async function markAllAsRead(req, res) {
  try {
    await Notification.update(
      { is_read: true },
      { where: { user_id: req.user.id, is_read: false } }
    );
    return res.json({ success: true, message: 'Semua notifikasi ditandai sudah dibaca.' });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Gagal menandai notifikasi.' });
  }
}

module.exports = {
  getActiveAnnouncement,
  listMyNotifications,
  markAsRead,
  markAllAsRead,
};
