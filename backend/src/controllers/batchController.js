const { Op } = require('sequelize');
const { ExamPeriod, ExamBatch, BatchRegistration, Payment, ExamAttempt, ExamResult } = require('../models');
const batchService = require('../services/batchService');
const {
  getBundleModuleConfig,
  getLandingPackagesConfig,
  isSafeHttpsUrl,
  normalizePackagePlan,
} = require('../utils/bundleModuleConfig');

async function getPeriods(req, res) {
  try {
    const periods = await ExamPeriod.findAll({
      where: { is_active: true },
      order: [['start_date', 'DESC']],
    });
    return res.json({ success: true, data: periods });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Gagal mengambil periode tryout.' });
  }
}

async function getBatches(req, res) {
  try {
    const { date, period_id } = req.query;
    const where = {};
    if (date) where.exam_date = date;
    if (period_id) where.period_id = period_id;

    const batches = await ExamBatch.findAll({
      where,
      attributes: { exclude: ['dummy_seats'] },
      include: [
        {
          model: ExamPeriod,
          as: 'period',
          attributes: ['id', 'name', 'year', 'duration_minutes', 'price', 'is_free', 'exam_type', 'formation_tracks_json'],
        },
      ],
      order: [
        ['exam_date', 'ASC'],
        ['batch_number', 'ASC'],
      ],
    });

    return res.json({ success: true, data: batches });
  } catch (err) {
    console.error('getBatches error:', err);
    return res.status(500).json({ success: false, message: 'Gagal mengambil jadwal batch.' });
  }
}

async function getBatchDetail(req, res) {
  try {
    const batch = await ExamBatch.findByPk(req.params.id, {
      attributes: { exclude: ['dummy_seats'] },
      include: [{ model: ExamPeriod, as: 'period' }],
    });
    if (!batch) return res.status(404).json({ success: false, message: 'Batch tidak ditemukan.' });
    return res.json({ success: true, data: batch });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Gagal mengambil detail batch.' });
  }
}

async function validateVoucher(req, res) {
  try {
    const batch = await ExamBatch.findByPk(req.params.id, {
      attributes: { exclude: ['dummy_seats'] },
      include: [{ model: ExamPeriod, as: 'period' }],
    });
    if (!batch) return res.status(404).json({ success: false, message: 'Batch tidak ditemukan.' });
    if (batch.is_free || batch.period?.is_free) {
      return res.json({
        success: true,
        data: { base_amount: 0, discount_amount: 0, final_amount: 0, code: null, is_free: true },
      });
    }
    const baseAmount = await batchService.resolvePlanBaseAmount(
      batch,
      batch.period,
      req.body?.package_plan || 'REGULER',
      25000
    );
    const result = await batchService.evaluateVoucher(req.body.code, baseAmount);
    return res.json({
      success: true,
      data: {
        code: result.voucher.code,
        description: result.voucher.description,
        discount_type: result.voucher.discount_type,
        discount_value: result.voucher.discount_value,
        base_amount: baseAmount,
        discount_amount: result.discountAmount,
        final_amount: result.finalBaseAmount,
      },
    });
  } catch (err) {
    return res.status(err.statusCode || 400).json({
      success: false,
      message: err.message || 'Voucher tidak valid.',
    });
  }
}

async function registerBatch(req, res) {
  try {
    const io = req.app.get('io');
    const result = await batchService.registerForBatch({
      userId: req.user.id,
      batchId: req.params.id,
      formationTrack: req.body?.formation_track || 'UMUM',
      packagePlan: normalizePackagePlan(req.body?.package_plan),
      voucherCode: req.body?.voucher_code || null,
      referralCode: req.body?.referral_code || req.user?.referred_by_code || null,
      io,
      ipAddress: req.ip,
    });

    return res.status(201).json({
      success: true,
      message: result.autoApproved
        ? 'Pendaftaran berhasil dan langsung aktif! Anda dapat masuk ruang ujian sesuai jadwal.'
        : 'Slot batch berhasil direservasi. Silakan selesaikan pembayaran QRIS sebelum batas waktu berakhir.',
      data: result,
    });
  } catch (err) {
    return res.status(err.statusCode || 500).json({
      success: false,
      message: err.message || 'Gagal mendaftar batch.',
      suggestedBatch: err.suggestedBatch || null,
    });
  }
}

async function myRegistrations(req, res) {
  try {
    const regs = await BatchRegistration.findAll({
      where: { user_id: req.user.id },
      include: [
        { model: ExamBatch, as: 'batch', include: [{ model: ExamPeriod, as: 'period' }] },
        { model: Payment, as: 'payment' },
        { model: ExamAttempt, as: 'attempt', include: [{ model: ExamResult, as: 'result' }] },
      ],
      order: [['created_at', 'DESC']],
    });
    const bundleConfig = await getBundleModuleConfig();
    const hasBundleLink = Boolean(bundleConfig?.is_active && isSafeHttpsUrl(bundleConfig?.gdrive_url));
    const sanitized = regs.map((r) => {
      const obj = r.toJSON();
      if (obj.status !== 'APPROVED') {
        obj.participant_token = null;
        if (obj.batch) obj.batch.access_code = null;
      }
      const isBundleApproved =
        obj.status === 'APPROVED' &&
        (obj.package_plan === 'MODUL_SERTIFIKAT' || obj.payment?.package_plan === 'MODUL_SERTIFIKAT');
      obj.module_access = isBundleApproved && hasBundleLink ? bundleConfig : null;
      return obj;
    });
    return res.json({ success: true, data: sanitized });
  } catch (err) {
    console.error('myRegistrations error:', err);
    return res.status(500).json({ success: false, message: 'Gagal mengambil data pendaftaran Anda.' });
  }
}

async function getLandingPackages(req, res) {
  try {
    const packages = await getLandingPackagesConfig();
    return res.json({ success: true, data: packages });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Gagal memuat paket tryout.' });
  }
}

async function sendMyExamTokenEmail(req, res) {
  try {
    const crypto = require('crypto');
    const { sendExamTokenEmail } = require('../utils/mailer');
    const { generateBatchAccessCode } = require('../utils/batchDefaults');

    const reg = await BatchRegistration.findOne({
      where: { id: req.params.registrationId, user_id: req.user.id },
      include: [{ model: ExamBatch, as: 'batch' }],
    });
    if (!reg) {
      return res.status(404).json({ success: false, message: 'Pendaftaran batch tidak ditemukan.' });
    }
    if (reg.status !== 'APPROVED') {
      return res.status(403).json({
        success: false,
        message: 'Token ujian hanya tersedia setelah pembayaran disetujui.',
      });
    }
    if (!reg.participant_token) {
      await reg.update({ participant_token: `TK-${crypto.randomBytes(3).toString('hex').toUpperCase()}` });
    }
    if (reg.batch && !reg.batch.access_code) {
      await reg.batch.update({ access_code: generateBatchAccessCode() });
    }

    await sendExamTokenEmail(req.user, reg.batch, reg);
    return res.json({
      success: true,
      message: `Token Peserta dan Kode Akses Batch telah dikirim ke ${req.user.email}.`,
      data: {
        participant_token: reg.participant_token,
        access_code: reg.batch?.access_code || null,
      },
    });
  } catch (err) {
    console.error('sendMyExamTokenEmail error:', err);
    return res.status(500).json({ success: false, message: 'Gagal mengirim token ke email.' });
  }
}

module.exports = {
  getPeriods,
  getBatches,
  getBatchDetail,
  validateVoucher,
  registerBatch,
  myRegistrations,
  getLandingPackages,
  sendMyExamTokenEmail,
};
