const path = require('path');
const fs = require('fs');
const { Op } = require('sequelize');
const { Payment, PaymentVerification, BatchRegistration, ExamBatch, SystemSetting, User, sequelize } = require('../models');
const { logAudit } = require('../utils/auditLogger');
const { sendAdminPaymentNotificationEmail } = require('../utils/mailer');
const gatewayService = require('../services/paymentGatewayService');
const { computeBatchOccupancy } = require('../services/dummyBatchService');
const env = require('../config/env');

const QRIS_SETTING_KEYS = [
  'qris_merchant_name',
  'qris_image_url',
  'qris_bank_info',
  'qris_instructions',
  'tryout_price',
  'payment_gateway_enabled',
  'payment_gateway_provider',
  'admin_whatsapp',
  'smtp_user',
];

async function fetchQrisInfo() {
  const rows = await SystemSetting.findAll({ where: { setting_key: QRIS_SETTING_KEYS } });
  const info = {};
  rows.forEach((r) => {
    info[r.setting_key] = r.setting_value;
  });
  const supportEmail =
    String(info.smtp_user || env.smtp?.user || 'support@bintangcasn.com').trim() ||
    'support@bintangcasn.com';
  delete info.smtp_user;
  info.support_email = supportEmail;
  return info;
}

async function getQrisInfo(req, res) {
  try {
    const info = await fetchQrisInfo();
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
        {
          model: PaymentVerification,
          as: 'verifications',
          separate: true,
          order: [['created_at', 'DESC']],
          limit: 3,
        },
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
        {
          model: PaymentVerification,
          as: 'verifications',
          order: [['created_at', 'DESC']],
        },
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

    const proofUrl = req.file ? `/private/proofs/${req.file.filename}` : payment.proof_image_url;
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

    Promise.all([
      User.findByPk(payment.user_id, { attributes: ['id', 'full_name', 'email', 'whatsapp'] }),
      ExamBatch.findByPk(payment.batch_id, { attributes: ['id', 'name', 'exam_date'] }),
      BatchRegistration.findByPk(payment.registration_id, { attributes: ['id', 'package_plan', 'registration_code'] }),
    ])
      .then(([payerUser, batchInfo, regInfo]) =>
        sendAdminPaymentNotificationEmail({
          user: payerUser,
          payment,
          batch: batchInfo,
          registration: regInfo,
          source: 'PROOF_UPLOAD',
        })
      )
      .catch((mailErr) => {
        console.error('Admin payment notification email failed:', mailErr.message);
      });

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

async function cancelPayment(req, res) {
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

    if (payment.status !== 'PENDING') {
      await tx.rollback();
      return res.status(400).json({
        success: false,
        message: 'Hanya transaksi berstatus PENDING yang dapat dibatalkan.',
      });
    }

    await payment.update({ status: 'EXPIRED' }, { transaction: tx });
    await BatchRegistration.update(
      { status: 'CANCELLED' },
      { where: { id: payment.registration_id }, transaction: tx }
    );

    const batch = await ExamBatch.findByPk(payment.batch_id, {
      transaction: tx,
      lock: tx.LOCK.UPDATE,
    });

    let batchPayload = null;
    if (batch) {
      const activeCount = await BatchRegistration.count({
        where: {
          batch_id: batch.id,
          status: { [Op.in]: ['RESERVED', 'WAITING_VERIFICATION', 'APPROVED'] },
        },
        transaction: tx,
      });
      const occ = computeBatchOccupancy(batch, activeCount);
      const newStatus = occ.isFull ? 'FULL' : 'OPEN';
      await batch.update(
        { registered_count: occ.totalOccupied, registration_status: newStatus },
        { transaction: tx }
      );
      batchPayload = {
        batchId: batch.id,
        registered_count: occ.totalOccupied,
        max_participants: batch.max_participants,
        registration_status: newStatus,
      };
    }

    await logAudit({
      userId: req.user.id,
      action: 'PAYMENT_CANCELLED_BY_USER',
      entityType: 'Payment',
      entityId: payment.id,
      details: { transaction_code: payment.transaction_code },
      ipAddress: req.ip,
      transaction: tx,
    });

    await tx.commit();

    const io = req.app.get('io');
    if (io && batchPayload) {
      io.emit('batch:updated', batchPayload);
    }

    return res.json({ success: true, message: 'Reservasi berhasil dibatalkan dan slot telah dilepas.' });
  } catch (err) {
    if (!tx.finished) await tx.rollback();
    return res.status(500).json({ success: false, message: 'Gagal membatalkan reservasi.' });
  }
}

async function startGatewayCheckout(req, res) {
  try {
    const payment = await Payment.findOne({
      where: { id: req.params.id, user_id: req.user.id },
      include: [
        { model: User, as: 'user' },
        { model: ExamBatch, as: 'batch' },
      ],
    });
    if (!payment) return res.status(404).json({ success: false, message: 'Transaksi tidak ditemukan.' });
    if (!['PENDING', 'REJECTED'].includes(payment.status)) {
      return res.status(400).json({ success: false, message: `Transaksi berstatus ${payment.status} tidak dapat diproses.` });
    }
    if (payment.status === 'PENDING' && new Date(payment.expires_at) < new Date()) {
      return res.status(400).json({ success: false, message: 'Batas waktu reservasi telah berakhir.' });
    }

    const cfg = await gatewayService.getGatewayConfig();
    if (!cfg.enabled || (cfg.provider === 'SANDBOX_SIMULATOR' && process.env.NODE_ENV === 'production')) {
      return res.status(403).json({
        success: false,
        message: 'Pembayaran otomatis tidak aktif. Silakan bayar via QRIS dan unggah bukti transfer.',
      });
    }

    const checkout = await gatewayService.createGatewayCheckout({
      payment,
      user: payment.user,
      batch: payment.batch,
      method: req.body?.method || 'GATEWAY_QRIS',
    });
    return res.json({ success: true, message: 'Invoice Payment Gateway siap.', data: checkout });
  } catch (err) {
    return res.status(err.statusCode || 500).json({ success: false, message: err.message || 'Gagal membuat checkout.' });
  }
}

async function handleGatewayWebhook(req, res) {
  try {
    const provider = req.params.provider || 'SANDBOX_SIMULATOR';
    if (String(provider).toUpperCase() === 'SANDBOX_SIMULATOR' && process.env.NODE_ENV === 'production') {
      return res.status(403).json({ success: false, message: 'Sandbox webhook dinonaktifkan di production.' });
    }
    const cfg = await gatewayService.getGatewayConfig();
    const isValidSig = gatewayService.verifyWebhookSignature(provider, req, cfg);
    if (!isValidSig) {
      return res.status(401).json({ success: false, message: 'Invalid webhook signature.' });
    }

    const body = req.body || {};
    const txCode = body.transaction_code || body.order_id || body.merchant_ref || body.external_id;
    let mappedStatus = body.status || body.transaction_status || 'PAID';
    if (['settlement', 'capture'].includes(String(mappedStatus).toLowerCase())) mappedStatus = 'PAID';

    const result = await gatewayService.settleGatewayPayment({
      transactionCode: txCode,
      status: mappedStatus,
      rawPayload: body,
      io: req.app.get('io'),
      ipAddress: req.ip,
    });

    return res.json({ success: true, data: result });
  } catch (err) {
    return res.status(err.statusCode || 500).json({ success: false, message: err.message || 'Webhook error.' });
  }
}

async function simulateGatewaySettlement(req, res) {
  try {
    const cfg = await gatewayService.getGatewayConfig();
    if (process.env.NODE_ENV === 'production' || cfg.provider !== 'SANDBOX_SIMULATOR') {
      return res.status(403).json({ success: false, message: 'Simulasi pembayaran dinonaktifkan di lingkungan production.' });
    }
    const payment = await Payment.findOne({ where: { id: req.params.id, user_id: req.user.id } });
    if (!payment) return res.status(404).json({ success: false, message: 'Transaksi tidak ditemukan.' });

    const result = await gatewayService.settleGatewayPayment({
      transactionCode: payment.transaction_code,
      status: 'PAID',
      rawPayload: { simulated: true, at: new Date().toISOString() },
      io: req.app.get('io'),
      ipAddress: req.ip,
    });

    return res.json({ success: true, message: 'Simulasi pembayaran gateway berhasil dikonfirmasi!', data: result });
  } catch (err) {
    return res.status(err.statusCode || 500).json({ success: false, message: err.message || 'Gagal simulasi webhook.' });
  }
}

async function getPaymentProof(req, res) {
  try {
    const payment = await Payment.findByPk(req.params.id);
    if (!payment || !payment.proof_image_url) {
      return res.status(404).json({ success: false, message: 'Bukti pembayaran tidak ditemukan.' });
    }
    const isAdminVerifier =
      req.user.roles?.includes('SUPER_ADMIN') || req.user.permissions?.includes('VERIFY_PAYMENTS');
    if (payment.user_id !== req.user.id && !isAdminVerifier) {
      return res.status(403).json({ success: false, message: 'Akses ditolak.' });
    }

    const safeFile = path.basename(payment.proof_image_url);
    const uploadsRoot = path.join(__dirname, '../../uploads');
    const privatePath = path.join(uploadsRoot, 'private', 'proofs', safeFile);
    const legacyPath = path.join(uploadsRoot, 'images', safeFile);
    const resolved = fs.existsSync(privatePath) ? privatePath : fs.existsSync(legacyPath) ? legacyPath : null;
    if (!resolved) {
      return res.status(404).json({ success: false, message: 'File bukti pembayaran tidak ditemukan.' });
    }
    return res.sendFile(resolved);
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Gagal memuat bukti pembayaran.' });
  }
}

module.exports = {
  fetchQrisInfo,
  getQrisInfo,
  getMyPayments,
  getPaymentDetail,
  getPaymentProof,
  uploadProof,
  cancelPayment,
  startGatewayCheckout,
  handleGatewayWebhook,
  simulateGatewaySettlement,
};
