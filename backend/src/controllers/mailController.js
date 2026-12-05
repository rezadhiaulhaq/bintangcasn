const mailService = require('../services/mailService');
const { logAudit } = require('../utils/auditLogger');

function handleMailError(res, err, fallbackMessage) {
  const status = err?.statusCode || 500;
  if (status >= 500) {
    console.error('mailController error:', err);
  }
  return res.status(status).json({
    success: false,
    message: err?.message || fallbackMessage,
  });
}

async function getMailStatus(req, res) {
  try {
    const summary = await mailService.getInboxSummary();
    return res.json({ success: true, data: summary });
  } catch (err) {
    return handleMailError(res, err, 'Gagal memeriksa status kotak masuk email.');
  }
}

async function listMailMessages(req, res) {
  try {
    const { folder = 'inbox', page = '1', limit = '25', search = '' } = req.query;
    const data = await mailService.listMessages({ folder, page, limit, search });
    return res.json({ success: true, data });
  } catch (err) {
    return handleMailError(res, err, 'Gagal memuat daftar email.');
  }
}

async function getMailMessageDetail(req, res) {
  try {
    const { folder = 'inbox' } = req.query;
    const data = await mailService.getMessage({ folder, uid: req.params.uid });
    return res.json({ success: true, data });
  } catch (err) {
    return handleMailError(res, err, 'Gagal memuat isi email.');
  }
}

async function downloadMailAttachment(req, res) {
  try {
    const { folder = 'inbox' } = req.query;
    const att = await mailService.getAttachment({
      folder,
      uid: req.params.uid,
      index: req.params.index,
    });
    const safeName = String(att.filename || 'lampiran').replace(/["\r\n]/g, '_');
    res.setHeader('Content-Type', att.contentType || 'application/octet-stream');
    res.setHeader('Content-Disposition', `attachment; filename="${safeName}"`);
    return res.send(att.content);
  } catch (err) {
    return handleMailError(res, err, 'Gagal mengunduh lampiran email.');
  }
}

async function markMailRead(req, res) {
  try {
    const { folder = 'inbox', seen = true } = req.body || {};
    const data = await mailService.setMessageSeen({
      folder,
      uid: req.params.uid,
      seen: Boolean(seen),
    });
    return res.json({ success: true, data });
  } catch (err) {
    return handleMailError(res, err, 'Gagal mengubah status baca email.');
  }
}

async function deleteMailMessage(req, res) {
  try {
    const { folder = 'inbox' } = req.query;
    const data = await mailService.deleteMessage({ folder, uid: req.params.uid });
    return res.json({
      success: true,
      message: data.deletedPermanently ? 'Email dihapus permanen.' : 'Email dipindahkan ke Trash.',
      data,
    });
  } catch (err) {
    return handleMailError(res, err, 'Gagal menghapus email.');
  }
}

async function sendMailMessage(req, res) {
  try {
    const { to, cc, subject, body, inReplyTo, references } = req.body || {};
    const files = Array.isArray(req.files) ? req.files : [];

    const result = await mailService.sendDirectEmail({
      to,
      cc,
      subject,
      body,
      inReplyTo,
      references,
      attachments: files,
    });

    await logAudit({
      userId: req.user.id,
      action: 'ADMIN_EMAIL_SENT',
      entityType: 'Mail',
      details: { to, cc: cc || null, subject, attachments: files.length },
      ipAddress: req.ip,
    });

    return res.json({
      success: true,
      message: `Email berhasil dikirim ke ${result.to}.`,
      data: result,
    });
  } catch (err) {
    return handleMailError(res, err, 'Gagal mengirim email.');
  }
}

module.exports = {
  getMailStatus,
  listMailMessages,
  getMailMessageDetail,
  downloadMailAttachment,
  markMailRead,
  deleteMailMessage,
  sendMailMessage,
};
