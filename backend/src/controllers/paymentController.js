const { Payment, BatchRegistration, ExamBatch, SystemSetting, sequelize } = require('../models');
const { logAudit } = require('../utils/auditLogger');

async function getQrisInfo(req, res) {
  try {
    const keys = ['qris_merchant_name', 'qris_image_url', 'qris_bank_info', 'qris_instructions', 'tryout_price'];
    const rows = await SystemSetting.findAll({ where: { setting_key: keys } });
    const info = {};
    rows.forEach((r) => {
      info[r.setting_key] = r.setting_value;
    });
    return res.json({ success: true, data: info });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Gagal mengambil informasi QRIS.' });
  }
}

async function getMyPayments(req, res) {
  try {
    const payments = await Payment.findAll({
      where: { user_id: req.user.id },
      include: [
        { model: ExamBatch, as: 'batch' },
        { model: BatchRegistration, as: 'registration' },
      ],
      order: [['created_at', 'DESC']],
    });
    return res.json({ success: true, data: payments });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Gagal mengambil riwayat pembayaran.' });
  }
}

async function getPaymentDetail(req, res) {
  try {
    const payment = await Payment.findOne({
      where: { id: req.params.id, user_id: req.user.id },
      include: [
        { model: ExamBatch, as: 'batch' },
        { model: BatchRegistration, as: 'registration' },
      ],
    });
    if (!payment) return res.status(404).json({ success: false, message: 'Transaksi tidak ditemukan.' });
    return res.json({ success: true, data: payment });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Gagal mengambil detail pembayaran.' });
  }
}

async function uploadProof(req, res) {
  const tx = await sequelize.transaction();
  try {
    const payment = await Payment.findOne({
      where: { id: req.params.id, user_id: req.user.id },
      transaction: tx,
      lock: tx.LOCK.UPDATE,
    });

    if (!payment) {
      await tx.rollback();
      return res.status(404).json({ success: false, message: 'Transaksi tidak ditemukan.' });
    }

    if (!['PENDING', 'REJECTED'].includes(payment.status)) {
      await tx.rollback();
      return res.status(400).json({ success: false, message: `Status pembayaran saat ini (${payment.status}) tidak dapat diubah.` });
    }

    if (payment.status === 'PENDING' && new Date(payment.expires_at) < new Date()) {
      await payment.update({ status: 'EXPIRED' }, { transaction: tx });
      await BatchRegistration.update({ status: 'EXPIRED' }, { where: { id: payment.registration_id }, transaction: tx });
      await tx.commit();
      return res.status(400).json({ success: false, message: 'Batas waktu reservasi telah habis. Silakan daftar ulang.' });
    }

    const proofUrl = req.file ? `/uploads/images/${req.file.filename}` : payment.proof_image_url;
    if (!proofUrl) {
      await tx.rollback();
      return res.status(400).json({ success: false, message: 'Silakan unggah gambar bukti pembayaran.' });
    }

    await payment.update(
      {
        proof_image_url: proofUrl,
        payer_notes: req.body.payer_notes || null,
        status: 'WAITING_VERIFICATION',
      },
      { transaction: tx }
    );

    await BatchRegistration.update(
      { status: 'WAITING_VERIFICATION' },
      { where: { id: payment.registration_id }, transaction: tx }
    );

    await logAudit({
      userId: req.user.id,
      action: 'PAYMENT_PROOF_UPLOADED',
      entityType: 'Payment',
      entityId: payment.id,
      details: { transaction_code: payment.transaction_code },
      ipAddress: req.ip,
      transaction: tx,
    });

    await tx.commit();

    const io = req.app.get('io');
    if (io) {
      io.to('admin').emit('payment:new_proof', {
        paymentId: payment.id,
        transaction_code: payment.transaction_code,
        total_amount: payment.total_amount,
      });
    }

    return res.json({
      success: true,
      message: 'Bukti pembayaran berhasil diunggah. Menunggu verifikasi admin.',
      data: payment,
    });
  } catch (err) {
    if (!tx.finished) await tx.rollback();
    console.error('uploadProof error:', err);
    return res.status(500).json({ success: false, message: 'Gagal mengunggah bukti pembayaran.' });
  }
}

module.exports = {
  getQrisInfo,
  getMyPayments,
  getPaymentDetail,
  uploadProof,
};
