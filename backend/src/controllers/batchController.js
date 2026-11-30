const { Op } = require('sequelize');
const { ExamPeriod, ExamBatch, BatchRegistration, Payment, ExamAttempt, ExamResult } = require('../models');
const batchService = require('../services/batchService');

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
    await batchService.releaseExpiredReservations(req.app.get('io'));

    const { date, period_id } = req.query;
    const where = {};
    if (date) where.exam_date = date;
    if (period_id) where.period_id = period_id;

    const batches = await ExamBatch.findAll({
      where,
      include: [{ model: ExamPeriod, as: 'period', attributes: ['id', 'name', 'year', 'duration_minutes', 'price'] }],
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
      include: [{ model: ExamPeriod, as: 'period' }],
    });
    if (!batch) return res.status(404).json({ success: false, message: 'Batch tidak ditemukan.' });
    return res.json({ success: true, data: batch });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Gagal mengambil detail batch.' });
  }
}

async function registerBatch(req, res) {
  try {
    const io = req.app.get('io');
    const result = await batchService.registerForBatch({
      userId: req.user.id,
      batchId: req.params.id,
      io,
      ipAddress: req.ip,
    });

    return res.status(201).json({
      success: true,
      message: 'Slot batch berhasil direservasi. Silakan selesaikan pembayaran QRIS sebelum batas waktu berakhir.',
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
    await batchService.releaseExpiredReservations(req.app.get('io'));

    const regs = await BatchRegistration.findAll({
      where: { user_id: req.user.id },
      include: [
        { model: ExamBatch, as: 'batch', include: [{ model: ExamPeriod, as: 'period' }] },
        { model: Payment, as: 'payment' },
        { model: ExamAttempt, as: 'attempt', include: [{ model: ExamResult, as: 'result' }] },
      ],
      order: [['created_at', 'DESC']],
    });
    return res.json({ success: true, data: regs });
  } catch (err) {
    console.error('myRegistrations error:', err);
    return res.status(500).json({ success: false, message: 'Gagal mengambil data pendaftaran Anda.' });
  }
}

module.exports = {
  getPeriods,
  getBatches,
  getBatchDetail,
  registerBatch,
  myRegistrations,
};
