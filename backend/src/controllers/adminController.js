const { Op } = require('sequelize');
const {
  sequelize,
  User,
  Role,
  UserRole,
  ExamPeriod,
  ExamBatch,
  BatchRegistration,
  Payment,
  PaymentVerification,
  Question,
  ExamAttempt,
  ExamViolation,
  ExamResult,
  SystemSetting,
  AuditLog,
} = require('../models');
const { sendPaymentConfirmedEmail } = require('../utils/mailer');
const { logAudit } = require('../utils/auditLogger');

async function getDashboardStats(req, res) {
  try {
    const todayStart = new Date();
    todayStart.setHours(0, 0, 0, 0);

    const [
      totalUsers,
      usersToday,
      totalTransactions,
      waitingVerification,
      paidPayments,
      totalBatches,
      totalQuestions,
      activeExams,
      revenueSum,
    ] = await Promise.all([
      User.count(),
      User.count({ where: { created_at: { [Op.gte]: todayStart } } }),
      Payment.count(),
      Payment.count({ where: { status: 'WAITING_VERIFICATION' } }),
      Payment.count({ where: { status: 'PAID' } }),
      ExamBatch.count(),
      Question.count({ where: { is_active: true } }),
      ExamAttempt.count({ where: { status: 'IN_PROGRESS' } }),
      Payment.sum('total_amount', { where: { status: 'PAID' } }),
    ]);

    // Recent 7 days registration trend
    const batches = await ExamBatch.findAll({
      attributes: ['id', 'name', 'exam_date', 'registered_count', 'max_participants'],
      order: [['exam_date', 'ASC'], ['batch_number', 'ASC']],
      limit: 14,
    });

    return res.json({
      success: true,
      data: {
        totalUsers,
        usersToday,
        totalTransactions,
        waitingVerification,
        paidPayments,
        totalBatches,
        totalQuestions,
        activeExams,
        totalRevenue: revenueSum || 0,
        batchOccupancy: batches,
      },
    });
  } catch (err) {
    console.error('getDashboardStats error:', err);
    return res.status(500).json({ success: false, message: 'Gagal memuat statistik dashboard.' });
  }
}

async function listUsers(req, res) {
  try {
    const { search, group, page = 1, limit = 20 } = req.query;
    const where = {};
    if (search) {
      where[Op.or] = [
        { full_name: { [Op.like]: `%${search}%` } },
        { email: { [Op.like]: `%${search}%` } },
      ];
    }
    const roleWhere = group === 'PARTICIPANT'
      ? { name: 'PARTICIPANT' }
      : group === 'ADMIN'
        ? { name: { [Op.in]: ['SUPER_ADMIN', 'ADMIN_VERIFIER', 'ADMIN_CONTENT'] } }
        : undefined;

    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const limitNum = Math.max(1, Math.min(100, parseInt(limit, 10) || 20));
    const offset = (pageNum - 1) * limitNum;
    const { rows, count } = await User.findAndCountAll({
      where,
      attributes: { exclude: ['password_hash', 'refresh_token_hash'] },
      include: [{ model: Role, as: 'roles', attributes: ['id', 'name'], where: roleWhere, required: !!roleWhere }],
      distinct: true,
      limit: limitNum,
      offset,
      order: [['created_at', 'DESC']],
    });
    return res.json({
      success: true,
      data: {
        items: rows,
        total: count,
        page: pageNum,
        totalPages: Math.max(1, Math.ceil(count / limitNum)),
      },
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Gagal memuat daftar pengguna.' });
  }
}

async function createUser(req, res) {
  const tx = await sequelize.transaction();
  try {
    const bcrypt = require('bcryptjs');
    const { full_name, email, whatsapp, password, role_name = 'PARTICIPANT' } = req.body;
    const normalizedEmail = (email || '').trim().toLowerCase();
    if (!full_name || !normalizedEmail || !password) {
      await tx.rollback();
      return res.status(400).json({ success: false, message: 'Nama, email, dan password wajib diisi.' });
    }
    const existing = await User.findOne({ where: { email: normalizedEmail }, transaction: tx });
    if (existing) {
      await tx.rollback();
      return res.status(409).json({ success: false, message: 'Email sudah terdaftar.' });
    }
    const password_hash = await bcrypt.hash(password, 10);
    const user = await User.create(
      {
        full_name: full_name.trim(),
        email: normalizedEmail,
        whatsapp: (whatsapp || '-').trim(),
        password_hash,
        email_verified_at: new Date(),
        is_active: true,
      },
      { transaction: tx }
    );
    const role = await Role.findOne({ where: { name: role_name }, transaction: tx });
    if (role) {
      await UserRole.create({ user_id: user.id, role_id: role.id }, { transaction: tx });
    }
    await logAudit({
      userId: req.user.id,
      action: 'USER_CREATED_BY_ADMIN',
      entityType: 'User',
      entityId: user.id,
      details: { role_name },
      ipAddress: req.ip,
      transaction: tx,
    });
    await tx.commit();
    return res.status(201).json({ success: true, message: 'Pengguna berhasil ditambahkan.', data: user });
  } catch (err) {
    if (!tx.finished) await tx.rollback();
    return res.status(500).json({ success: false, message: 'Gagal menambahkan pengguna.' });
  }
}

async function deleteUser(req, res) {
  try {
    if (req.params.id === req.user.id) {
      return res.status(400).json({ success: false, message: 'Tidak dapat menghapus akun Anda sendiri.' });
    }
    const user = await User.findByPk(req.params.id);
    if (!user) return res.status(404).json({ success: false, message: 'Pengguna tidak ditemukan.' });
    await user.destroy();
    await logAudit({
      userId: req.user.id,
      action: 'USER_DELETED_BY_ADMIN',
      entityType: 'User',
      entityId: req.params.id,
      ipAddress: req.ip,
    });
    return res.json({ success: true, message: 'Pengguna berhasil dihapus.' });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Gagal menghapus pengguna.' });
  }
}

async function createBatch(req, res) {
  try {
    const { period_id, name, batch_number, exam_date, start_time, end_time, duration_minutes = 100, max_participants = 100, price } = req.body;
    const countOnDate = await ExamBatch.count({ where: { exam_date } });
    if (countOnDate >= 7) {
      return res.status(400).json({ success: false, message: `Maksimal 7 batch per hari untuk tanggal ${exam_date}.` });
    }
    const batch = await ExamBatch.create({
      period_id,
      name: name || `Batch ${batch_number || countOnDate + 1}`,
      batch_number: Number(batch_number || countOnDate + 1),
      exam_date,
      start_time,
      end_time,
      duration_minutes: Number(duration_minutes),
      max_participants: Math.min(100, Number(max_participants || 100)),
      price: price ? Number(price) : null,
      registration_status: 'OPEN',
      exam_status: 'SCHEDULED',
    });
    return res.status(201).json({ success: true, message: 'Batch berhasil dibuat.', data: batch });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message || 'Gagal membuat batch.' });
  }
}

async function deleteBatch(req, res) {
  try {
    const batch = await ExamBatch.findByPk(req.params.id);
    if (!batch) return res.status(404).json({ success: false, message: 'Batch tidak ditemukan.' });
    await batch.destroy();
    await logAudit({
      userId: req.user.id,
      action: 'BATCH_DELETED',
      entityType: 'ExamBatch',
      entityId: req.params.id,
      ipAddress: req.ip,
    });
    return res.json({ success: true, message: 'Batch berhasil dihapus.' });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Gagal menghapus batch.' });
  }
}

async function updateUserRole(req, res) {
  const tx = await sequelize.transaction();
  try {
    const { role_name, is_active } = req.body;
    const user = await User.findByPk(req.params.id, { transaction: tx });
    if (!user) {
      await tx.rollback();
      return res.status(404).json({ success: false, message: 'Pengguna tidak ditemukan.' });
    }
    if (is_active !== undefined) {
      await user.update({ is_active: Boolean(is_active) }, { transaction: tx });
    }
    if (role_name) {
      const role = await Role.findOne({ where: { name: role_name }, transaction: tx });
      if (!role) {
        await tx.rollback();
        return res.status(400).json({ success: false, message: 'Role tidak valid.' });
      }
      await UserRole.destroy({ where: { user_id: user.id }, transaction: tx });
      await UserRole.create({ user_id: user.id, role_id: role.id }, { transaction: tx });
    }
    await logAudit({
      userId: req.user.id,
      action: 'USER_UPDATED_BY_ADMIN',
      entityType: 'User',
      entityId: user.id,
      details: { role_name, is_active },
      ipAddress: req.ip,
      transaction: tx,
    });
    await tx.commit();
    return res.json({ success: true, message: 'Data pengguna berhasil diperbarui.' });
  } catch (err) {
    if (!tx.finished) await tx.rollback();
    return res.status(500).json({ success: false, message: 'Gagal memperbarui pengguna.' });
  }
}

async function createPeriod(req, res) {
  try {
    const period = await ExamPeriod.create(req.body);
    return res.status(201).json({ success: true, message: 'Periode tryout dibuat.', data: period });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Gagal membuat periode.' });
  }
}

async function updatePeriod(req, res) {
  try {
    const period = await ExamPeriod.findByPk(req.params.id);
    if (!period) return res.status(404).json({ success: false, message: 'Periode tidak ditemukan.' });
    await period.update(req.body);
    return res.json({ success: true, message: 'Periode diperbarui.', data: period });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Gagal memperbarui periode.' });
  }
}

async function generateDailyBatches(req, res) {
  const tx = await sequelize.transaction();
  try {
    const { period_id, exam_date, count = 7, max_participants = 100, duration_minutes = 100 } = req.body;
    const cappedCount = Math.min(7, Math.max(1, parseInt(count, 10)));
    const cappedMax = Math.min(100, Math.max(1, parseInt(max_participants, 10)));

    const existingCount = await ExamBatch.count({ where: { exam_date }, transaction: tx });
    if (existingCount + cappedCount > 7) {
      await tx.rollback();
      return res.status(400).json({
        success: false,
        message: `Maksimal 7 batch per hari. Tanggal ${exam_date} sudah memiliki ${existingCount} batch.`,
      });
    }

    const defaultSlots = [
      ['07:00:00', '08:40:00'],
      ['09:00:00', '10:40:00'],
      ['11:00:00', '12:40:00'],
      ['13:00:00', '14:40:00'],
      ['15:00:00', '16:40:00'],
      ['17:00:00', '18:40:00'],
      ['19:00:00', '20:40:00'],
    ];

    const created = [];
    for (let i = 0; i < cappedCount; i++) {
      const batchNum = existingCount + i + 1;
      const [start, end] = defaultSlots[batchNum - 1] || ['07:00:00', '08:40:00'];
      const b = await ExamBatch.create(
        {
          period_id,
          name: `Batch ${batchNum}`,
          batch_number: batchNum,
          exam_date,
          start_time: start,
          end_time: end,
          duration_minutes,
          max_participants: cappedMax,
          registered_count: 0,
          registration_status: 'OPEN',
          exam_status: 'SCHEDULED',
        },
        { transaction: tx }
      );
      created.push(b);
    }

    await tx.commit();
    return res.status(201).json({ success: true, message: `${created.length} batch berhasil dibuat.`, data: created });
  } catch (err) {
    if (!tx.finished) await tx.rollback();
    return res.status(500).json({ success: false, message: 'Gagal membuat batch harian.' });
  }
}

async function updateBatch(req, res) {
  try {
    const batch = await ExamBatch.findByPk(req.params.id);
    if (!batch) return res.status(404).json({ success: false, message: 'Batch tidak ditemukan.' });
    const payload = { ...req.body };
    if (payload.max_participants && payload.max_participants > 100) {
      payload.max_participants = 100;
    }
    await batch.update(payload);
    const io = req.app.get('io');

    // If admin manually closes/completes the batch, auto-submit any remaining IN_PROGRESS attempts
    if (payload.exam_status === 'COMPLETED') {
      const { finalizeAndScoreAttempt } = require('../services/scoringService');
      const openAttempts = await ExamAttempt.findAll({
        where: { batch_id: batch.id, status: 'IN_PROGRESS' },
      });
      for (const att of openAttempts) {
        await finalizeAndScoreAttempt({ attemptId: att.id, autoSubmitted: true, io });
      }
    }

    if (io) {
      io.emit('batch:updated', {
        batchId: batch.id,
        registered_count: batch.registered_count,
        max_participants: batch.max_participants,
        registration_status: batch.registration_status,
        exam_status: batch.exam_status,
      });
    }
    return res.json({ success: true, message: 'Batch diperbarui.', data: batch });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Gagal memperbarui batch.' });
  }
}

async function listPayments(req, res) {
  try {
    const { status, search, page = 1, limit = 20 } = req.query;
    const where = {};
    if (status) where.status = status;
    if (search) where.transaction_code = { [Op.like]: `%${search}%` };

    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const limitNum = Math.max(1, Math.min(100, parseInt(limit, 10) || 20));
    const offset = (pageNum - 1) * limitNum;

    const { rows, count } = await Payment.findAndCountAll({
      where,
      include: [
        { model: User, as: 'user', attributes: ['id', 'full_name', 'email', 'whatsapp'] },
        { model: ExamBatch, as: 'batch', attributes: ['id', 'name', 'exam_date', 'start_time'] },
        {
          model: PaymentVerification,
          as: 'verifications',
          include: [{ model: User, as: 'admin', attributes: ['full_name'] }],
        },
      ],
      distinct: true,
      limit: limitNum,
      offset,
      order: [['created_at', 'DESC']],
    });
    return res.json({
      success: true,
      data: {
        items: rows,
        total: count,
        page: pageNum,
        totalPages: Math.max(1, Math.ceil(count / limitNum)),
      },
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Gagal memuat daftar pembayaran.' });
  }
}

async function verifyPayment(req, res) {
  const tx = await sequelize.transaction();
  try {
    const { decision, notes } = req.body; // APPROVED | REJECTED
    if (!['APPROVED', 'REJECTED'].includes(decision)) {
      await tx.rollback();
      return res.status(400).json({ success: false, message: 'Keputusan harus APPROVED atau REJECTED.' });
    }

    const payment = await Payment.findByPk(req.params.id, {
      include: [
        { model: User, as: 'user' },
        { model: ExamBatch, as: 'batch' },
      ],
      transaction: tx,
      lock: tx.LOCK.UPDATE,
    });

    if (!payment) {
      await tx.rollback();
      return res.status(404).json({ success: false, message: 'Pembayaran tidak ditemukan.' });
    }

    if (payment.status === 'PAID') {
      await tx.rollback();
      return res.status(400).json({ success: false, message: 'Pembayaran ini sudah disetujui sebelumnya.' });
    }

    const newPaymentStatus = decision === 'APPROVED' ? 'PAID' : 'REJECTED';
    const newRegStatus = decision === 'APPROVED' ? 'APPROVED' : 'REJECTED';

    await payment.update(
      {
        status: newPaymentStatus,
        paid_at: decision === 'APPROVED' ? new Date() : null,
      },
      { transaction: tx }
    );

    await BatchRegistration.update(
      { status: newRegStatus },
      { where: { id: payment.registration_id }, transaction: tx }
    );

    await PaymentVerification.create(
      {
        payment_id: payment.id,
        admin_id: req.user.id,
        decision,
        notes: notes || null,
      },
      { transaction: tx }
    );

    // If rejected, release the slot on ExamBatch
    if (decision === 'REJECTED') {
      const batch = await ExamBatch.findByPk(payment.batch_id, { transaction: tx, lock: tx.LOCK.UPDATE });
      if (batch) {
        const activeCount = await BatchRegistration.count({
          where: {
            batch_id: batch.id,
            status: { [Op.in]: ['RESERVED', 'WAITING_VERIFICATION', 'APPROVED'] },
          },
          transaction: tx,
        });
        await batch.update(
          {
            registered_count: activeCount,
            registration_status: activeCount >= batch.max_participants ? 'FULL' : 'OPEN',
          },
          { transaction: tx }
        );
      }
    }

    await logAudit({
      userId: req.user.id,
      action: `PAYMENT_${decision}`,
      entityType: 'Payment',
      entityId: payment.id,
      details: { transaction_code: payment.transaction_code, notes },
      ipAddress: req.ip,
      transaction: tx,
    });

    await tx.commit();

    if (decision === 'APPROVED' && payment.user && payment.batch) {
      sendPaymentConfirmedEmail(payment.user, payment, payment.batch).catch((e) =>
        console.error('Confirmation email error:', e.message)
      );
    }

    const io = req.app.get('io');
    if (io) {
      io.to(`user:${payment.user_id}`).emit('payment:status_changed', {
        paymentId: payment.id,
        status: newPaymentStatus,
      });
    }

    return res.json({
      success: true,
      message: `Pembayaran berhasil ${decision === 'APPROVED' ? 'disetujui' : 'ditolak'}.`,
    });
  } catch (err) {
    if (!tx.finished) await tx.rollback();
    console.error('verifyPayment error:', err);
    return res.status(500).json({ success: false, message: 'Gagal memproses verifikasi pembayaran.' });
  }
}

async function getMonitoring(req, res) {
  try {
    const { batch_id, status, page = 1, limit = 20 } = req.query;
    const attemptWhere = {};
    const violationWhere = {};
    if (batch_id) {
      attemptWhere.batch_id = batch_id;
      violationWhere.batch_id = batch_id;
    }
    if (status) {
      attemptWhere.status = status;
    }

    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const limitNum = Math.max(1, Math.min(100, parseInt(limit, 10) || 20));
    const offset = (pageNum - 1) * limitNum;

    const { rows: attempts, count } = await ExamAttempt.findAndCountAll({
      where: attemptWhere,
      include: [
        { model: User, as: 'user', attributes: ['id', 'full_name', 'email'] },
        { model: ExamBatch, as: 'batch', attributes: ['id', 'name', 'exam_date', 'start_time'] },
        { model: ExamResult, as: 'result', attributes: ['total_score', 'passed_all'] },
      ],
      distinct: true,
      order: [['updated_at', 'DESC']],
      limit: limitNum,
      offset,
    });

    const violations = await ExamViolation.findAll({
      where: violationWhere,
      include: [{ model: User, as: 'user', attributes: ['full_name', 'email'] }],
      order: [['created_at', 'DESC']],
      limit: 50,
    });

    return res.json({
      success: true,
      data: {
        attempts,
        totalAttempts: count,
        page: pageNum,
        totalPages: Math.max(1, Math.ceil(count / limitNum)),
        violations,
      },
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Gagal memuat data monitoring.' });
  }
}

async function getSettings(req, res) {
  try {
    const settings = await SystemSetting.findAll({ order: [['setting_key', 'ASC']] });
    const map = {};
    settings.forEach((s) => {
      map[s.setting_key] = s.setting_value;
    });
    return res.json({ success: true, data: map });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Gagal memuat pengaturan.' });
  }
}

async function updateSettings(req, res) {
  try {
    const updates = req.body;
    for (const [key, val] of Object.entries(updates)) {
      const [row, created] = await SystemSetting.findOrCreate({
        where: { setting_key: key },
        defaults: { setting_key: key, setting_value: String(val) },
      });
      if (!created) await row.update({ setting_value: String(val) });
    }
    await logAudit({
      userId: req.user.id,
      action: 'SETTINGS_UPDATED',
      entityType: 'SystemSetting',
      details: updates,
      ipAddress: req.ip,
    });
    return res.json({ success: true, message: 'Pengaturan sistem berhasil disimpan.' });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Gagal menyimpan pengaturan.' });
  }
}

async function uploadQrisImage(req, res) {
  try {
    if (!req.file) return res.status(400).json({ success: false, message: 'File gambar QRIS wajib diunggah.' });
    const imageUrl = `/uploads/images/${req.file.filename}`;
    const [row, created] = await SystemSetting.findOrCreate({
      where: { setting_key: 'qris_image_url' },
      defaults: { setting_key: 'qris_image_url', setting_value: imageUrl },
    });
    if (!created) await row.update({ setting_value: imageUrl });
    return res.json({ success: true, message: 'Gambar QRIS diperbarui.', data: { qris_image_url: imageUrl } });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Gagal mengunggah gambar QRIS.' });
  }
}

async function getAuditLogs(req, res) {
  try {
    const logs = await AuditLog.findAll({
      include: [{ model: User, as: 'user', attributes: ['full_name', 'email'] }],
      order: [['created_at', 'DESC']],
      limit: 100,
    });
    return res.json({ success: true, data: logs });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Gagal memuat audit log.' });
  }
}

async function reviewFlaggedAttempt(req, res) {
  try {
    const { decision } = req.body; // APPROVE_TO_RANKING | KEEP_FLAGGED
    const attempt = await ExamAttempt.findByPk(req.params.attemptId);
    if (!attempt) return res.status(404).json({ success: false, message: 'Sesi ujian tidak ditemukan.' });

    if (decision === 'APPROVE_TO_RANKING') {
      await attempt.update({ status: 'SUBMITTED', is_flagged: false });
    } else {
      await attempt.update({ status: 'FLAGGED', is_flagged: true });
    }

    await logAudit({
      userId: req.user.id,
      action: 'ATTEMPT_FLAG_REVIEWED',
      entityType: 'ExamAttempt',
      entityId: attempt.id,
      details: { decision },
      ipAddress: req.ip,
    });

    return res.json({ success: true, message: 'Status ujian diperbarui.' });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Gagal mereview status ujian.' });
  }
}

module.exports = {
  getDashboardStats,
  listUsers,
  createUser,
  updateUserRole,
  deleteUser,
  createPeriod,
  updatePeriod,
  createBatch,
  generateDailyBatches,
  updateBatch,
  deleteBatch,
  listPayments,
  verifyPayment,
  getMonitoring,
  reviewFlaggedAttempt,
  getSettings,
  updateSettings,
  uploadQrisImage,
  getAuditLogs,
};
