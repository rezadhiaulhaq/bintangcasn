const crypto = require('crypto');
const { Op, fn, col, literal } = require('sequelize');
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
  QuestionCategory,
  QuestionSubcategory,
  ExamPackage,
  ExamPackageQuestion,
  ExamAttempt,
  ExamAnswer,
  ExamViolation,
  ExamResult,
  SystemSetting,
  AuditLog,
  Voucher,
  Referral,
  DummyParticipant,
  BatchDummyEntry,
} = require('../models');
const { sendPaymentConfirmedEmail, sendMail, verifySmtpConnection, getEffectiveSmtpConfig, resetTransporter } = require('../utils/mailer');
const { DEFAULT_BATCH_RULES, generateBatchAccessCode, normalizeRulesInput } = require('../utils/batchDefaults');
const { computeBatchWindow, resolveBatchDurationAndTimes } = require('../utils/batchSchedule');
const { parseLandingPackages } = require('../utils/landingPackagesDefaults');
const {
  BUNDLE_MODULE_SETTING_KEY,
  LANDING_PACKAGES_SETTING_KEY,
  getBundleModuleConfig,
  getLandingPackagesConfig,
  isSafeHttpsUrl,
} = require('../utils/bundleModuleConfig');
const env = require('../config/env');
const { logAudit } = require('../utils/auditLogger');
const { createNotification, createNotificationsBulk } = require('../services/notificationService');
const { sendWhatsApp } = require('../services/whatsappService');
const { delCache } = require('../services/cacheService');
const { generateOrGetPackageForBatch } = require('../services/questionPackageService');
const { finalizeAndScoreAttempt } = require('../services/scoringService');
const {
  computeBatchOccupancy,
  countRealActiveRegistrations,
  syncDummyProgressForBatch,
} = require('../services/dummyBatchService');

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
    return res.status(201).json({
      success: true,
      message: 'Pengguna berhasil ditambahkan.',
      data: {
        id: user.id,
        full_name: user.full_name,
        email: user.email,
        whatsapp: user.whatsapp,
        is_active: user.is_active,
        email_verified_at: user.email_verified_at,
      },
    });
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

async function listBatches(req, res) {
  try {
    const { date, period_id } = req.query;
    const where = {};
    if (date) where.exam_date = date;
    if (period_id) where.period_id = period_id;

    const batches = await ExamBatch.findAll({
      where,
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

    const batchIds = batches.map((b) => b.id);
    let realMap = {};
    let dummySeededMap = {};
    if (batchIds.length > 0) {
      const [realRows, dummyRows] = await Promise.all([
        BatchRegistration.findAll({
          where: {
            batch_id: { [Op.in]: batchIds },
            status: { [Op.in]: ['RESERVED', 'WAITING_VERIFICATION', 'APPROVED'] },
          },
          attributes: ['batch_id', [fn('COUNT', col('id')), 'cnt']],
          group: ['batch_id'],
          raw: true,
        }),
        BatchDummyEntry.findAll({
          where: { batch_id: { [Op.in]: batchIds }, status: 'SUBMITTED' },
          attributes: ['batch_id', [fn('COUNT', col('id')), 'cnt']],
          group: ['batch_id'],
          raw: true,
        }),
      ]);
      realMap = Object.fromEntries(realRows.map((r) => [r.batch_id, Number(r.cnt || 0)]));
      dummySeededMap = Object.fromEntries(dummyRows.map((r) => [r.batch_id, Number(r.cnt || 0)]));
    }

    const enriched = batches.map((b) => {
      const plain = b.toJSON();
      return {
        ...plain,
        real_registered_count: realMap[plain.id] || 0,
        dummy_seeded_count: dummySeededMap[plain.id] || 0,
      };
    });

    return res.json({ success: true, data: enriched });
  } catch (err) {
    console.error('listBatches error:', err);
    return res.status(500).json({ success: false, message: 'Gagal mengambil daftar batch.' });
  }
}

async function createBatch(req, res) {
  try {
    const {
      period_id,
      name,
      batch_number,
      exam_date,
      start_time,
      end_time,
      duration_minutes = 100,
      max_participants = 100,
      dummy_seats = 0,
      price,
      is_free = false,
      schedule_mode = 'FIXED',
      access_code,
      rules_json,
      rules_mode = 'AUTO',
    } = req.body;
    const countOnDate = await ExamBatch.count({ where: { exam_date } });
    if (countOnDate >= 7) {
      return res.status(400).json({ success: false, message: `Maksimal 7 batch per hari untuk tanggal ${exam_date}.` });
    }
    const batchNum = Number(batch_number || countOnDate + 1);
    const existing = await ExamBatch.findOne({ where: { exam_date, batch_number: batchNum }, paranoid: false });
    if (existing) {
      if (existing.deleted_at) {
        await existing.destroy({ force: true });
      } else {
        return res.status(400).json({
          success: false,
          message: `Batch ke-${batchNum} pada tanggal ${exam_date} sudah ada. Pilih nomor batch lain (1-7).`,
        });
      }
    }
    const normalizedSchedule = resolveBatchDurationAndTimes({
      startTime: start_time,
      endTime: end_time,
      durationMinutes: duration_minutes,
      scheduleMode: schedule_mode || 'FIXED',
      endTimeProvided: end_time !== undefined && end_time !== null && String(end_time).trim() !== '',
    });
    const cappedMax = Math.min(100, Math.max(1, Number(max_participants || 100)));
    const cappedDummy = Math.max(0, Math.min(cappedMax, Number(dummy_seats || 0)));
    const batch = await ExamBatch.create({
      period_id,
      name: name || `Batch ${batchNum}`,
      batch_number: batchNum,
      exam_date,
      start_time: normalizedSchedule.start_time,
      end_time: normalizedSchedule.end_time,
      duration_minutes: normalizedSchedule.duration_minutes,
      max_participants: cappedMax,
      dummy_seats: cappedDummy,
      registered_count: cappedDummy,
      price: price ? Number(price) : null,
      is_free: Boolean(is_free),
      schedule_mode: schedule_mode || 'FIXED',
      access_code: (access_code && String(access_code).trim()) || generateBatchAccessCode(),
      rules_json: normalizeRulesInput(rules_json, rules_mode),
      registration_status: cappedDummy >= cappedMax ? 'FULL' : 'OPEN',
      exam_status: 'SCHEDULED',
    });
    const io = req.app.get('io');
    if (io) {
      io.emit('batch:created', { batch });
    }
    return res.status(201).json({ success: true, message: 'Batch berhasil dibuat.', data: batch });
  } catch (err) {
    if (err.statusCode === 400) {
      return res.status(400).json({ success: false, message: err.message });
    }
    if (err.name === 'SequelizeUniqueConstraintError') {
      return res.status(400).json({ success: false, message: 'Nomor batch pada tanggal tersebut sudah digunakan.' });
    }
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
    const bcrypt = require('bcryptjs');
    const { role_name, is_active, new_password, full_name, whatsapp } = req.body;
    const user = await User.findByPk(req.params.id, { transaction: tx });
    if (!user) {
      await tx.rollback();
      return res.status(404).json({ success: false, message: 'Pengguna tidak ditemukan.' });
    }

    const userUpdates = {};
    if (is_active !== undefined) userUpdates.is_active = Boolean(is_active);
    if (full_name && String(full_name).trim().length >= 3) userUpdates.full_name = String(full_name).trim();
    if (whatsapp && String(whatsapp).trim().length >= 6) userUpdates.whatsapp = String(whatsapp).trim();
    if (new_password && String(new_password).trim().length > 0) {
      if (String(new_password).length < 8) {
        await tx.rollback();
        return res.status(400).json({ success: false, message: 'Password baru minimal 8 karakter.' });
      }
      userUpdates.password_hash = await bcrypt.hash(String(new_password), 10);
      userUpdates.refresh_token_hash = null;
    }

    if (Object.keys(userUpdates).length > 0) {
      await user.update(userUpdates, { transaction: tx });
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
      details: { role_name, is_active, passwordChanged: Boolean(userUpdates.password_hash) },
      ipAddress: req.ip,
      transaction: tx,
    });
    await tx.commit();
    await delCache(`auth:user:${user.id}`);
    return res.json({ success: true, message: 'Data pengguna berhasil diperbarui.' });
  } catch (err) {
    if (!tx.finished) await tx.rollback();
    return res.status(500).json({ success: false, message: 'Gagal memperbarui pengguna.' });
  }
}

async function listPeriods(req, res) {
  try {
    const periods = await ExamPeriod.findAll({
      order: [['start_date', 'DESC'], ['created_at', 'DESC']],
    });
    return res.json({ success: true, data: periods });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Gagal memuat daftar periode.' });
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
    const prevDur = period.duration_minutes;
    await period.update(req.body);

    if (req.body.duration_minutes !== undefined && Number(req.body.duration_minutes) !== prevDur) {
      const nextDur = Math.max(1, Number(req.body.duration_minutes));
      const io = req.app.get('io');
      const activeBatches = await ExamBatch.findAll({
        where: { period_id: period.id, exam_status: { [Op.in]: ['SCHEDULED', 'ONGOING'] } },
      });
      for (const b of activeBatches) {
        const startDt = new Date(`${b.exam_date}T${b.start_time}+07:00`);
        const nextEndDt = new Date(startDt.getTime() + nextDur * 60 * 1000);
        const [hh, mm] = String(b.start_time).split(':').map(Number);
        const totalM = (hh * 60 + mm + nextDur) % (24 * 60);
        const nextEndTime = `${String(Math.floor(totalM / 60)).padStart(2, '0')}:${String(totalM % 60).padStart(2, '0')}:00`;
        await b.update({ duration_minutes: nextDur, end_time: nextEndTime });

        const openAttempts = await ExamAttempt.findAll({
          where: { batch_id: b.id, status: 'IN_PROGRESS' },
        });
        for (const att of openAttempts) {
          const startedMs = new Date(att.started_at).getTime();
          const isFlexOrOverride =
            b.schedule_mode === 'FLEXIBLE' ||
            (b.exam_status === 'ONGOING' && (startedMs < startDt.getTime() || startedMs > nextEndDt.getTime()));
          const attEnd = isFlexOrOverride ? new Date(startedMs + nextDur * 60 * 1000) : nextEndDt;
          await att.update({ server_end_at: attEnd });
          if (io) {
            io.emit('exam:time_updated', {
              attemptId: att.id,
              batchId: b.id,
              serverEndAt: attEnd.toISOString(),
              durationMinutes: nextDur,
            });
          }
        }
        if (io) {
          io.emit('batch:updated', {
            batchId: b.id,
            name: b.name,
            exam_date: b.exam_date,
            start_time: b.start_time,
            end_time: nextEndTime,
            duration_minutes: nextDur,
            schedule_mode: b.schedule_mode,
            is_free: b.is_free,
            price: b.price,
            registered_count: b.registered_count,
            max_participants: b.max_participants,
            registration_status: b.registration_status,
            exam_status: b.exam_status,
          });
        }
      }
    }

    return res.json({ success: true, message: 'Periode diperbarui.', data: period });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Gagal memperbarui periode.' });
  }
}

async function deletePeriod(req, res) {
  try {
    const period = await ExamPeriod.findByPk(req.params.id);
    if (!period) return res.status(404).json({ success: false, message: 'Periode tidak ditemukan.' });
    const batchCount = await ExamBatch.count({ where: { period_id: period.id } });
    if (batchCount > 0) {
      return res.status(400).json({
        success: false,
        message: 'Periode masih memiliki batch terdaftar. Nonaktifkan periode sebagai gantinya.',
      });
    }
    await period.destroy();
    return res.json({ success: true, message: 'Periode dihapus.' });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Gagal menghapus periode.' });
  }
}

async function generateDailyBatches(req, res) {
  const tx = await sequelize.transaction();
  try {
    const { period_id, exam_date, count = 7, max_participants = 100, duration_minutes = 100, randomize_dummy = false, dummy_seats = 0 } = req.body;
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
      const batchDummySeats = randomize_dummy
        ? Math.min(cappedMax - 5, crypto.randomInt(Math.min(30, cappedMax), Math.max(31, Math.min(82, cappedMax - 5))))
        : Math.max(0, Math.min(cappedMax, Number(dummy_seats || 0)));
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
          dummy_seats: batchDummySeats,
          registered_count: batchDummySeats,
          registration_status: batchDummySeats >= cappedMax ? 'FULL' : 'OPEN',
          exam_status: 'SCHEDULED',
          access_code: generateBatchAccessCode(),
          rules_json: [...DEFAULT_BATCH_RULES],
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
    const nextMax = payload.max_participants
      ? Math.min(100, Math.max(1, Number(payload.max_participants)))
      : Math.min(100, Math.max(1, Number(batch.max_participants || 100)));
    payload.max_participants = nextMax;

    const realActiveCount = await countRealActiveRegistrations(batch.id);
    if (payload.dummy_seats !== undefined) {
      const requestedDummy = Math.max(0, Math.round(Number(payload.dummy_seats) || 0));
      const maxAllowedDummy = Math.max(0, nextMax - realActiveCount);
      if (requestedDummy > maxAllowedDummy) {
        return res.status(400).json({
          success: false,
          message: `Kursi dummy maksimal ${maxAllowedDummy} karena sudah ada ${realActiveCount} peserta real terdaftar.`,
        });
      }
      payload.dummy_seats = requestedDummy;
    }
    if (payload.rules_mode || payload.rules_json !== undefined) {
      payload.rules_json = normalizeRulesInput(payload.rules_json, payload.rules_mode || 'MANUAL');
    }
    if (payload.access_code !== undefined && !String(payload.access_code).trim()) {
      payload.access_code = batch.access_code || generateBatchAccessCode();
    }
    const prevDuration = batch.duration_minutes;
    const prevStart = batch.start_time;
    const prevEnd = batch.end_time;
    const prevDate = batch.exam_date;
    const prevMode = batch.schedule_mode;

    if (
      payload.start_time !== undefined ||
      payload.end_time !== undefined ||
      payload.duration_minutes !== undefined ||
      payload.schedule_mode !== undefined
    ) {
      const normalizedSchedule = resolveBatchDurationAndTimes({
        startTime: payload.start_time ?? batch.start_time,
        endTime: payload.end_time ?? batch.end_time,
        durationMinutes: payload.duration_minutes ?? batch.duration_minutes,
        scheduleMode: payload.schedule_mode ?? batch.schedule_mode ?? 'FIXED',
        endTimeProvided: payload.end_time !== undefined,
      });
      payload.start_time = normalizedSchedule.start_time;
      payload.end_time = normalizedSchedule.end_time;
      payload.duration_minutes = normalizedSchedule.duration_minutes;
    }
    delete payload.rules_mode;
    const effectiveDummy =
      payload.dummy_seats !== undefined ? payload.dummy_seats : Number(batch.dummy_seats || 0);
    const occ = computeBatchOccupancy(
      { max_participants: nextMax, dummy_seats: effectiveDummy, registration_status: payload.registration_status ?? batch.registration_status },
      realActiveCount
    );
    payload.registered_count = occ.totalOccupied;
    if (payload.registration_status === undefined && batch.exam_status !== 'COMPLETED' && batch.registration_status !== 'CLOSED') {
      payload.registration_status = occ.isFull ? 'FULL' : 'OPEN';
    }
    await batch.update(payload);
    const io = req.app.get('io');

    // Sync server_end_at for active IN_PROGRESS attempts if schedule/duration changed
    const scheduleOrDurationChanged =
      batch.duration_minutes !== prevDuration ||
      batch.start_time !== prevStart ||
      batch.end_time !== prevEnd ||
      batch.exam_date !== prevDate ||
      batch.schedule_mode !== prevMode;

    if (scheduleOrDurationChanged && payload.exam_status !== 'COMPLETED') {
      const openAttempts = await ExamAttempt.findAll({
        where: { batch_id: batch.id, status: 'IN_PROGRESS' },
      });
      const { endDt: fixedEndDt } = computeBatchWindow(batch);
      for (const att of openAttempts) {
        const startedMs = new Date(att.started_at).getTime();
        const isFlex = batch.schedule_mode === 'FLEXIBLE';
        const nextEndAt = isFlex
          ? new Date(startedMs + batch.duration_minutes * 60 * 1000)
          : fixedEndDt;
        await att.update({ server_end_at: nextEndAt });
        if (io) {
          io.emit('exam:time_updated', {
            attemptId: att.id,
            batchId: batch.id,
            serverEndAt: nextEndAt.toISOString(),
            durationMinutes: batch.duration_minutes,
          });
        }
      }
    }

    // If admin manually closes/completes the batch, auto-submit any remaining IN_PROGRESS attempts
    if (payload.exam_status === 'COMPLETED') {
      const openAttempts = await ExamAttempt.findAll({
        where: { batch_id: batch.id, status: 'IN_PROGRESS' },
      });
      for (const att of openAttempts) {
        await finalizeAndScoreAttempt({ attemptId: att.id, autoSubmitted: true, io });
      }
    }

    if (['ONGOING', 'COMPLETED'].includes(batch.exam_status) && Number(batch.dummy_seats || 0) > 0) {
      await syncDummyProgressForBatch(batch, io);
    }

    if (io) {
      io.emit('batch:updated', {
        batchId: batch.id,
        name: batch.name,
        exam_date: batch.exam_date,
        start_time: batch.start_time,
        end_time: batch.end_time,
        duration_minutes: batch.duration_minutes,
        schedule_mode: batch.schedule_mode,
        is_free: batch.is_free,
        price: batch.price,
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
    const { status, search, batch_id, date, referral_code, page = 1, limit = 20 } = req.query;
    const where = {};
    if (status) where.status = status;
    if (batch_id) where.batch_id = batch_id;
    if (referral_code) where.referral_code = String(referral_code).trim().toUpperCase();
    if (date) {
      const startDay = new Date(`${date}T00:00:00+07:00`);
      const endDay = new Date(`${date}T23:59:59+07:00`);
      where.created_at = { [Op.between]: [startDay, endDay] };
    }
    if (search) {
      const trimmed = search.trim();
      const numeric = Number(trimmed.replace(/[^\d]/g, ''));
      where[Op.or] = [
        { transaction_code: { [Op.like]: `%${trimmed}%` } },
        { referral_code: { [Op.like]: `%${trimmed}%` } },
        { '$user.full_name$': { [Op.like]: `%${trimmed}%` } },
        { '$user.email$': { [Op.like]: `%${trimmed}%` } },
        ...(numeric > 0 ? [{ total_amount: numeric }] : []),
      ];
    }

    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const limitNum = Math.max(1, Math.min(100, parseInt(limit, 10) || 20));
    const offset = (pageNum - 1) * limitNum;

    const { rows, count } = await Payment.findAndCountAll({
      where,
      include: [
        { model: User, as: 'user', attributes: ['id', 'full_name', 'email', 'whatsapp'] },
        { model: ExamBatch, as: 'batch', attributes: ['id', 'name', 'exam_date', 'start_time'] },
        { model: Referral, as: 'referral', attributes: ['id', 'code', 'owner_name'] },
        {
          model: PaymentVerification,
          as: 'verifications',
          include: [{ model: User, as: 'admin', attributes: ['full_name'] }],
        },
      ],
      subQuery: false,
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
    const { decision, notes } = req.body; // APPROVED | REJECTED | REFUNDED | WAITING_VERIFICATION | PENDING
    const statusMap = {
      APPROVED: { payment: 'PAID', reg: 'APPROVED', label: 'disetujui (LUNAS)' },
      REJECTED: { payment: 'REJECTED', reg: 'REJECTED', label: 'ditolak' },
      REFUNDED: { payment: 'REFUNDED', reg: 'CANCELLED', label: 'di-refund' },
      WAITING_VERIFICATION: { payment: 'WAITING_VERIFICATION', reg: 'WAITING_VERIFICATION', label: 'dikembalikan ke antrean pengecekan' },
      PENDING: { payment: 'PENDING', reg: 'RESERVED', label: 'dikembalikan ke status menunggu pembayaran' },
    };

    const targetMeta = statusMap[decision];
    if (!targetMeta) {
      await tx.rollback();
      return res.status(400).json({
        success: false,
        message: 'Keputusan harus APPROVED, REJECTED, REFUNDED, WAITING_VERIFICATION, atau PENDING.',
      });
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

    const previousPaymentStatus = payment.status;
    if (previousPaymentStatus === targetMeta.payment) {
      await tx.rollback();
      return res.status(400).json({
        success: false,
        message: `Status pembayaran sudah ${targetMeta.payment}.`,
      });
    }

    const batch = await ExamBatch.findByPk(payment.batch_id, { transaction: tx, lock: tx.LOCK.UPDATE });

    const inactiveStatuses = new Set(['EXPIRED', 'REJECTED', 'REFUNDED']);
    const activeTargetDecisions = new Set(['APPROVED', 'WAITING_VERIFICATION', 'PENDING']);

    // Ensure slot is still available when re-activating a non-slot-holding transaction
    if (inactiveStatuses.has(previousPaymentStatus) && activeTargetDecisions.has(decision) && batch) {
      const currentActive = await BatchRegistration.count({
        where: {
          batch_id: batch.id,
          status: { [Op.in]: ['RESERVED', 'WAITING_VERIFICATION', 'APPROVED'] },
        },
        transaction: tx,
      });
      if (currentActive >= batch.max_participants) {
        await tx.rollback();
        return res.status(409).json({
          success: false,
          message: 'Slot batch sudah penuh, transaksi ini tidak dapat diaktifkan kembali.',
        });
      }
    }

    const newPaymentStatus = targetMeta.payment;
    const newRegStatus = targetMeta.reg;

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

    // Recompute batch occupancy accurately
    if (batch) {
      const activeCount = await BatchRegistration.count({
        where: {
          batch_id: batch.id,
          status: { [Op.in]: ['RESERVED', 'WAITING_VERIFICATION', 'APPROVED'] },
        },
        transaction: tx,
      });
      const occ = computeBatchOccupancy(batch, activeCount);
      await batch.update(
        {
          registered_count: occ.totalOccupied,
          registration_status: occ.isFull ? 'FULL' : 'OPEN',
        },
        { transaction: tx }
      );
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

    if (decision === 'APPROVED' && payment.user && (batch || payment.batch)) {
      let targetBatch = batch || payment.batch;
      if (targetBatch && !targetBatch.access_code) {
        const newAccessCode = generateBatchAccessCode();
        await targetBatch.update({ access_code: newAccessCode });
      }
      const reg = await BatchRegistration.findByPk(payment.registration_id);
      if (reg && !reg.participant_token) {
        const newToken = `TK-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
        await reg.update({ participant_token: newToken });
      }
      const isBundle = reg?.package_plan === 'MODUL_SERTIFIKAT' || payment.package_plan === 'MODUL_SERTIFIKAT';
      const moduleAccess = isBundle ? await getBundleModuleConfig() : null;
      sendPaymentConfirmedEmail(payment.user, payment, targetBatch, reg, moduleAccess).catch((e) =>
        console.error('Confirmation email error:', e.message)
      );
      sendWhatsApp({
        to: payment.user.whatsapp,
        message: `Halo ${payment.user.full_name}, pembayaran ${payment.transaction_code} (${targetBatch.name}) DISETUJUI. No. Peserta: ${reg?.registration_code || '-'} | Token Peserta: ${reg?.participant_token || '-'} | Kode Akses Batch: ${targetBatch.access_code || '-'}.`,
      }).catch(() => {});
    }

    const io = req.app.get('io');
    const notifTitle =
      decision === 'APPROVED'
        ? 'Pembayaran Disetujui'
        : decision === 'REFUNDED'
          ? 'Pembayaran Di-refund'
          : decision === 'WAITING_VERIFICATION'
            ? 'Status Pembayaran Diperbarui'
            : decision === 'PENDING'
              ? 'Menunggu Pembayaran'
              : 'Pembayaran Ditolak';
    const notifMsg =
      decision === 'APPROVED'
        ? `Pembayaran ${payment.transaction_code} untuk ${payment.batch?.name || 'Batch'} disetujui. Anda siap mengikuti ujian.`
        : decision === 'REFUNDED'
          ? `Pembayaran ${payment.transaction_code} telah diproses refund.${notes ? ` Catatan: ${notes}` : ''}`
          : decision === 'WAITING_VERIFICATION'
            ? `Status pembayaran ${payment.transaction_code} diubah ke antrean pengecekan admin.${notes ? ` Catatan: ${notes}` : ''}`
            : decision === 'PENDING'
              ? `Status pembayaran ${payment.transaction_code} dikembalikan ke menunggu pembayaran.${notes ? ` Catatan: ${notes}` : ''}`
              : `Bukti pembayaran ${payment.transaction_code} ditolak.${notes ? ` Alasan: ${notes}` : ' Silakan unggah ulang bukti transfer.'}`;
    createNotification({
      userId: payment.user_id,
      title: notifTitle,
      message: notifMsg,
      type: decision === 'APPROVED' ? 'SUCCESS' : decision === 'REJECTED' ? 'ERROR' : 'WARNING',
      linkUrl: '/dashboard',
      io,
    }).catch(() => {});

    if (io) {
      const statusPayload = {
        paymentId: payment.id,
        status: newPaymentStatus,
        registrationStatus: newRegStatus,
      };
      io.to(`user:${payment.user_id}`).emit('payment:status_changed', statusPayload);
      io.to('admin').emit('payment:status_changed', statusPayload);
      if (batch) {
        io.emit('batch:updated', {
          batchId: batch.id,
          registered_count: batch.registered_count,
          max_participants: batch.max_participants,
          registration_status: batch.registration_status,
        });
      }
    }

    return res.json({
      success: true,
      message: `Pembayaran berhasil ${targetMeta.label}.`,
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
        { model: ExamBatch, as: 'batch', attributes: ['id', 'name', 'exam_date', 'start_time', 'duration_minutes'] },
        { model: ExamPackage, as: 'package', attributes: ['id', 'total_questions'] },
        { model: ExamResult, as: 'result', attributes: ['total_score', 'passed_all'] },
      ],
      distinct: true,
      order: [['updated_at', 'DESC']],
      limit: limitNum,
      offset,
    });

    const attemptIds = attempts.map((a) => a.id);
    let answerCountMap = {};
    if (attemptIds.length > 0) {
      const counts = await ExamAnswer.findAll({
        where: {
          attempt_id: { [Op.in]: attemptIds },
          selected_option: { [Op.ne]: null },
        },
        attributes: ['attempt_id', [fn('COUNT', col('id')), 'cnt']],
        group: ['attempt_id'],
        raw: true,
      });
      answerCountMap = Object.fromEntries(counts.map((c) => [c.attempt_id, Number(c.cnt || 0)]));
    }

    const nowMs = Date.now();
    const violations = await ExamViolation.findAll({
      where: violationWhere,
      include: [{ model: User, as: 'user', attributes: ['full_name', 'email'] }],
      order: [['created_at', 'DESC']],
      limit: 80,
    });

    const violationsByAttempt = {};
    for (const v of violations) {
      const vp = v.toJSON();
      if (!violationsByAttempt[vp.attempt_id]) violationsByAttempt[vp.attempt_id] = [];
      if (violationsByAttempt[vp.attempt_id].length < 3) {
        violationsByAttempt[vp.attempt_id].push(vp);
      }
    }

    const enrichedAttempts = attempts.map((a) => {
      const plain = a.toJSON();
      const stale =
        plain.status === 'IN_PROGRESS' &&
        plain.last_heartbeat_at &&
        nowMs - new Date(plain.last_heartbeat_at).getTime() > 45000;
      const isCheating = Boolean(
        Number(plain.violation_count || 0) > 0 || plain.is_flagged || plain.status === 'FLAGGED'
      );
      return {
        ...plain,
        connection_status: stale ? 'OFFLINE' : plain.connection_status,
        answered_count: answerCountMap[plain.id] || 0,
        total_questions: plain.package?.total_questions || 110,
        is_cheating: isCheating,
        recent_violations: violationsByAttempt[plain.id] || [],
      };
    });

    // Aggregate batch-level monitoring summary
    const allBatches = await ExamBatch.findAll({
      order: [
        [literal("CASE WHEN exam_status = 'ONGOING' THEN 0 WHEN exam_status = 'SCHEDULED' THEN 1 ELSE 2 END"), 'ASC'],
        ['exam_date', 'DESC'],
        ['start_time', 'DESC'],
      ],
      limit: 40,
    });

    const summaryBatchIds = allBatches.map((b) => b.id);
    let batchStatsMap = {};
    if (summaryBatchIds.length > 0) {
      const [approvedRows, batchAttemptRows] = await Promise.all([
        BatchRegistration.findAll({
          where: { batch_id: { [Op.in]: summaryBatchIds }, status: 'APPROVED' },
          attributes: ['batch_id', [fn('COUNT', col('id')), 'cnt']],
          group: ['batch_id'],
          raw: true,
        }),
        ExamAttempt.findAll({
          where: { batch_id: { [Op.in]: summaryBatchIds } },
          attributes: ['batch_id', 'status', 'violation_count', 'is_flagged', 'connection_status', 'last_heartbeat_at'],
          raw: true,
        }),
      ]);

      const approvedMap = Object.fromEntries(approvedRows.map((r) => [r.batch_id, Number(r.cnt || 0)]));
      for (const bid of summaryBatchIds) {
        batchStatsMap[bid] = {
          approved_count: approvedMap[bid] || 0,
          in_progress_count: 0,
          online_count: 0,
          cheating_count: 0,
          submitted_count: 0,
          total_violations: 0,
        };
      }
      for (const row of batchAttemptRows) {
        const bucket = batchStatsMap[row.batch_id];
        if (!bucket) continue;
        if (row.status === 'IN_PROGRESS') {
          bucket.in_progress_count += 1;
          const stale =
            row.last_heartbeat_at && nowMs - new Date(row.last_heartbeat_at).getTime() > 45000;
          if (!stale && row.connection_status === 'ONLINE') bucket.online_count += 1;
        } else {
          bucket.submitted_count += 1;
        }
        const vCnt = Number(row.violation_count || 0);
        bucket.total_violations += vCnt;
        if (vCnt > 0 || row.is_flagged || row.status === 'FLAGGED') {
          bucket.cheating_count += 1;
        }
      }
    }

    const batchesSummary = allBatches.map((b) => {
      const plain = b.toJSON();
      return {
        ...plain,
        ...(batchStatsMap[plain.id] || {
          approved_count: 0,
          in_progress_count: 0,
          online_count: 0,
          cheating_count: 0,
          submitted_count: 0,
          total_violations: 0,
        }),
      };
    });

    let waitingParticipants = [];
    if (batch_id) {
      const startedRegs = await ExamAttempt.findAll({
        where: { batch_id },
        attributes: ['registration_id'],
        raw: true,
      });
      const startedRegIds = startedRegs.map((r) => r.registration_id).filter(Boolean);
      const regWhere = {
        batch_id,
        status: 'APPROVED',
        ...(startedRegIds.length > 0 ? { id: { [Op.notIn]: startedRegIds } } : {}),
      };
      const regs = await BatchRegistration.findAll({
        where: regWhere,
        include: [{ model: User, as: 'user', attributes: ['id', 'full_name', 'email', 'whatsapp'] }],
        order: [['created_at', 'ASC']],
      });
      waitingParticipants = regs.map((r) => r.toJSON());
    }

    let dummyMonitoringEntries = [];
    if (batch_id && (!status || ['IN_PROGRESS', 'SUBMITTED'].includes(status))) {
      const dummyWhere = {
        batch_id,
        status: status ? status : { [Op.in]: ['IN_PROGRESS', 'SUBMITTED'] },
      };
      const dummies = await BatchDummyEntry.findAll({
        where: dummyWhere,
        include: [
          { model: DummyParticipant, as: 'dummyParticipant', attributes: ['id', 'full_name', 'slot_index'] },
          { model: ExamBatch, as: 'batch', attributes: ['id', 'name', 'exam_date', 'start_time', 'duration_minutes'] },
        ],
        order: [['display_order', 'ASC']],
      });
      dummyMonitoringEntries = dummies.map((d) => ({
        id: `dummy-attempt-${d.id}`,
        batch_id: d.batch_id,
        user_id: `dummy-${d.dummy_participant_id}`,
        status: d.status,
        is_dummy: true,
        is_flagged: false,
        is_cheating: false,
        violation_count: 0,
        connection_status: d.status === 'IN_PROGRESS' ? 'ONLINE' : 'OFFLINE',
        answered_count: d.status === 'SUBMITTED' ? 110 : 0,
        total_questions: 110,
        recent_violations: [],
        user: {
          id: `dummy-${d.dummy_participant_id}`,
          full_name: d.dummyParticipant?.full_name || 'Peserta Dummy',
          email: `Peserta Dummy #${d.dummyParticipant?.slot_index || d.display_order}`,
        },
        batch: d.batch ? d.batch.toJSON() : null,
        result:
          d.status === 'SUBMITTED'
            ? { total_score: d.total_score, passed_all: d.passed_all }
            : null,
      }));
    }

    return res.json({
      success: true,
      data: {
        attempts: [
          ...enrichedAttempts.map((a) => ({ ...a, is_dummy: false })),
          ...dummyMonitoringEntries,
        ],
        totalAttempts: count + dummyMonitoringEntries.length,
        page: pageNum,
        totalPages: Math.max(1, Math.ceil(count / limitNum)),
        violations,
        batchesSummary,
        waitingParticipants,
      },
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Gagal memuat data monitoring.' });
  }
}

const SECRET_SETTING_KEYS = new Set([
  'smtp_pass',
  'imap_pass',
  'payment_gateway_server_key',
  'payment_gateway_webhook_secret',
  'wa_gateway_token',
]);

async function getSettings(req, res) {
  try {
    const settings = await SystemSetting.findAll({ order: [['setting_key', 'ASC']] });
    const map = {};
    settings.forEach((s) => {
      map[s.setting_key] = SECRET_SETTING_KEYS.has(s.setting_key) && s.setting_value ? '********' : s.setting_value;
    });
    return res.json({ success: true, data: map });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Gagal memuat pengaturan.' });
  }
}

async function updateSettings(req, res) {
  try {
    const updates = req.body || {};
    const sanitizedDetails = {};
    let smtpChanged = false;
    for (const [key, val] of Object.entries(updates)) {
      if (SECRET_SETTING_KEYS.has(key) && (val === '********' || val === undefined)) {
        continue;
      }
      if (key.startsWith('smtp_') || key.startsWith('imap_')) smtpChanged = true;
      sanitizedDetails[key] = SECRET_SETTING_KEYS.has(key) ? '[REDACTED]' : val;
      const [row, created] = await SystemSetting.findOrCreate({
        where: { setting_key: key },
        defaults: { setting_key: key, setting_value: String(val ?? '') },
      });
      if (!created) await row.update({ setting_value: String(val ?? '') });
    }
    if (smtpChanged) resetTransporter();
    await logAudit({
      userId: req.user.id,
      action: 'SETTINGS_UPDATED',
      entityType: 'SystemSetting',
      details: sanitizedDetails,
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

async function forceSubmitAttempt(req, res) {
  try {
    const attempt = await ExamAttempt.findByPk(req.params.attemptId);
    if (!attempt) return res.status(404).json({ success: false, message: 'Sesi ujian tidak ditemukan.' });
    if (attempt.status !== 'IN_PROGRESS') {
      return res.status(400).json({ success: false, message: 'Hanya sesi IN_PROGRESS yang dapat di-force submit.' });
    }
    const io = req.app.get('io');
    const result = await finalizeAndScoreAttempt({ attemptId: attempt.id, autoSubmitted: true, io });
    if (io) {
      io.to(`user:${attempt.user_id}`).emit('exam:auto_submitted', { attemptId: attempt.id });
    }
    await logAudit({
      userId: req.user.id,
      action: 'ATTEMPT_FORCE_SUBMITTED',
      entityType: 'ExamAttempt',
      entityId: attempt.id,
      ipAddress: req.ip,
    });
    return res.json({ success: true, message: 'Ujian peserta berhasil di-force submit & dinilai.', data: result });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Gagal melakukan force submit.' });
  }
}

async function extendAttemptTime(req, res) {
  try {
    const extraMinutes = Math.min(60, Math.max(1, parseInt(req.body?.extra_minutes, 10) || 10));
    const attempt = await ExamAttempt.findByPk(req.params.attemptId);
    if (!attempt) return res.status(404).json({ success: false, message: 'Sesi ujian tidak ditemukan.' });
    if (attempt.status !== 'IN_PROGRESS') {
      return res.status(400).json({ success: false, message: 'Waktu hanya dapat ditambah pada sesi IN_PROGRESS.' });
    }

    const baseEnd = Math.max(Date.now(), new Date(attempt.server_end_at).getTime());
    const newEndAt = new Date(baseEnd + extraMinutes * 60 * 1000);
    await attempt.update({ server_end_at: newEndAt });

    const io = req.app.get('io');
    if (io) {
      io.to(`user:${attempt.user_id}`).emit('exam:time_extended', {
        attemptId: attempt.id,
        extraMinutes,
        serverEndAt: newEndAt.toISOString(),
      });
    }
    createNotification({
      userId: attempt.user_id,
      title: 'Tambahan Waktu Ujian',
      message: `Pengawas menambahkan waktu ujian Anda +${extraMinutes} menit.`,
      type: 'INFO',
      linkUrl: `/exam/${attempt.id}`,
      io,
    }).catch(() => {});

    await logAudit({
      userId: req.user.id,
      action: 'ATTEMPT_TIME_EXTENDED',
      entityType: 'ExamAttempt',
      entityId: attempt.id,
      details: { extraMinutes, newEndAt },
      ipAddress: req.ip,
    });

    return res.json({
      success: true,
      message: `Waktu ujian berhasil ditambah +${extraMinutes} menit.`,
      data: { server_end_at: newEndAt },
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Gagal menambah waktu ujian.' });
  }
}

async function resetAttempt(req, res) {
  const tx = await sequelize.transaction();
  try {
    const attempt = await ExamAttempt.findByPk(req.params.attemptId, {
      transaction: tx,
      lock: tx.LOCK.UPDATE,
    });
    if (!attempt) {
      await tx.rollback();
      return res.status(404).json({ success: false, message: 'Sesi ujian tidak ditemukan.' });
    }

    const userId = attempt.user_id;
    const batchId = attempt.batch_id;
    await ExamResult.destroy({ where: { attempt_id: attempt.id }, transaction: tx });
    await ExamAnswer.destroy({ where: { attempt_id: attempt.id }, transaction: tx });
    await ExamViolation.destroy({ where: { attempt_id: attempt.id }, transaction: tx });
    await attempt.destroy({ transaction: tx });

    await logAudit({
      userId: req.user.id,
      action: 'ATTEMPT_RESET',
      entityType: 'ExamAttempt',
      entityId: attempt.id,
      details: { targetUserId: userId, batchId },
      ipAddress: req.ip,
      transaction: tx,
    });
    await tx.commit();

    const io = req.app.get('io');
    createNotification({
      userId,
      title: 'Sesi Ujian Direset Pengawas',
      message: 'Sesi ujian Anda telah direset oleh pengawas. Anda dapat memulai ulang ujian dari Dashboard.',
      type: 'WARNING',
      linkUrl: '/dashboard',
      io,
    }).catch(() => {});

    return res.json({ success: true, message: 'Sesi ujian peserta berhasil direset.' });
  } catch (err) {
    if (!tx.finished) await tx.rollback();
    return res.status(500).json({ success: false, message: 'Gagal mereset sesi ujian.' });
  }
}

async function listBatchParticipants(req, res) {
  try {
    const batch = await ExamBatch.findByPk(req.params.id);
    if (!batch) return res.status(404).json({ success: false, message: 'Batch tidak ditemukan.' });

    const [regs, dummyEntries] = await Promise.all([
      BatchRegistration.findAll({
        where: { batch_id: batch.id },
        include: [
          { model: User, as: 'user', attributes: ['id', 'full_name', 'email', 'whatsapp'] },
          { model: Payment, as: 'payment', attributes: ['id', 'transaction_code', 'status', 'total_amount', 'voucher_code'] },
          {
            model: ExamAttempt,
            as: 'attempt',
            attributes: ['id', 'status', 'violation_count'],
            include: [{ model: ExamResult, as: 'result', attributes: ['total_score', 'passed_all'] }],
          },
        ],
        order: [['created_at', 'DESC']],
      }),
      BatchDummyEntry.findAll({
        where: { batch_id: batch.id },
        include: [{ model: DummyParticipant, as: 'dummyParticipant', attributes: ['id', 'full_name', 'slot_index', 'formation_track'] }],
        order: [['display_order', 'ASC']],
      }),
    ]);

    const realParticipants = regs.map((r) => ({ ...r.toJSON(), is_dummy: false }));
    const dummyParticipants = dummyEntries.map((d) => ({
      id: `dummy-reg-${d.id}`,
      registration_code: `DUMMY-${String(d.dummyParticipant?.slot_index || d.display_order).padStart(3, '0')}`,
      status: d.status === 'SUBMITTED' ? 'APPROVED' : 'APPROVED',
      formation_track: d.dummyParticipant?.formation_track || 'UMUM',
      is_dummy: true,
      user: {
        id: `dummy-${d.dummy_participant_id}`,
        full_name: d.dummyParticipant?.full_name || 'Peserta Dummy',
        email: 'Peserta Dummy',
        whatsapp: '-',
      },
      payment: null,
      attempt: {
        id: `dummy-attempt-${d.id}`,
        status: d.status,
        violation_count: 0,
        result: d.status === 'SUBMITTED' ? { total_score: d.total_score, passed_all: d.passed_all } : null,
      },
    }));

    return res.json({ success: true, data: { batch, participants: [...realParticipants, ...dummyParticipants] } });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Gagal memuat peserta batch.' });
  }
}

async function rescheduleRegistration(req, res) {
  const tx = await sequelize.transaction();
  try {
    const { target_batch_id } = req.body;
    const reg = await BatchRegistration.findByPk(req.params.id, {
      transaction: tx,
      lock: tx.LOCK.UPDATE,
    });
    if (!reg) {
      await tx.rollback();
      return res.status(404).json({ success: false, message: 'Pendaftaran tidak ditemukan.' });
    }
    if (reg.batch_id === target_batch_id) {
      await tx.rollback();
      return res.status(400).json({ success: false, message: 'Batch tujuan sama dengan batch saat ini.' });
    }

    const existingAttempt = await ExamAttempt.findOne({ where: { registration_id: reg.id }, transaction: tx });
    if (existingAttempt) {
      await tx.rollback();
      return res.status(400).json({ success: false, message: 'Peserta sudah memulai ujian, tidak dapat dipindah batch.' });
    }

    const [sourceBatch, targetBatch] = await Promise.all([
      ExamBatch.findByPk(reg.batch_id, { transaction: tx, lock: tx.LOCK.UPDATE }),
      ExamBatch.findByPk(target_batch_id, { transaction: tx, lock: tx.LOCK.UPDATE }),
    ]);

    if (!targetBatch || ['CANCELLED', 'COMPLETED'].includes(targetBatch.exam_status)) {
      await tx.rollback();
      return res.status(400).json({ success: false, message: 'Batch tujuan tidak tersedia.' });
    }

    const targetActive = await BatchRegistration.count({
      where: {
        batch_id: targetBatch.id,
        status: { [Op.in]: ['RESERVED', 'WAITING_VERIFICATION', 'APPROVED'] },
      },
      transaction: tx,
    });
    const targetOccBefore = computeBatchOccupancy(targetBatch, targetActive);
    if (targetOccBefore.isFull) {
      await tx.rollback();
      return res.status(409).json({ success: false, message: 'Kuota batch tujuan sudah penuh.' });
    }

    await reg.update({ batch_id: targetBatch.id }, { transaction: tx });
    await Payment.update({ batch_id: targetBatch.id }, { where: { registration_id: reg.id }, transaction: tx });

    for (const b of [sourceBatch, targetBatch].filter(Boolean)) {
      const cnt = await BatchRegistration.count({
        where: { batch_id: b.id, status: { [Op.in]: ['RESERVED', 'WAITING_VERIFICATION', 'APPROVED'] } },
        transaction: tx,
      });
      const bOcc = computeBatchOccupancy(b, cnt);
      await b.update(
        { registered_count: bOcc.totalOccupied, registration_status: bOcc.isFull ? 'FULL' : 'OPEN' },
        { transaction: tx }
      );
    }

    await logAudit({
      userId: req.user.id,
      action: 'REGISTRATION_RESCHEDULED',
      entityType: 'BatchRegistration',
      entityId: reg.id,
      details: { fromBatchId: sourceBatch?.id, toBatchId: targetBatch.id },
      ipAddress: req.ip,
      transaction: tx,
    });
    await tx.commit();

    const io = req.app.get('io');
    createNotification({
      userId: reg.user_id,
      title: 'Jadwal Batch Dipindahkan',
      message: `Pendaftaran Anda dipindahkan ke ${targetBatch.name} (${targetBatch.exam_date} ${targetBatch.start_time.slice(0, 5)} WIB).`,
      type: 'INFO',
      linkUrl: '/dashboard',
      io,
    }).catch(() => {});

    if (io) {
      [sourceBatch, targetBatch].filter(Boolean).forEach((b) => {
        io.emit('batch:updated', {
          batchId: b.id,
          registered_count: b.registered_count,
          max_participants: b.max_participants,
          registration_status: b.registration_status,
        });
      });
    }

    return res.json({ success: true, message: `Peserta berhasil dipindahkan ke ${targetBatch.name}.` });
  } catch (err) {
    if (!tx.finished) await tx.rollback();
    return res.status(500).json({ success: false, message: 'Gagal memindahkan jadwal peserta.' });
  }
}

async function getBatchPackage(req, res) {
  try {
    const batch = await ExamBatch.findByPk(req.params.id, {
      include: [{ model: ExamPeriod, as: 'period' }],
    });
    if (!batch) return res.status(404).json({ success: false, message: 'Batch tidak ditemukan.' });

    const tx = await sequelize.transaction();
    let pkg;
    try {
      pkg = await generateOrGetPackageForBatch(batch.id, batch.period, tx);
      await tx.commit();
    } catch (e) {
      if (!tx.finished) await tx.rollback();
      throw e;
    }

    const pkgQuestions = await ExamPackageQuestion.findAll({
      where: { package_id: pkg.id },
      include: [
        {
          model: Question,
          as: 'question',
          attributes: ['id', 'question_text', 'difficulty', 'usage_count'],
          include: [
            { model: QuestionCategory, as: 'category', attributes: ['id', 'code', 'name'] },
            { model: QuestionSubcategory, as: 'subcategory', attributes: ['id', 'name'] },
          ],
        },
      ],
      order: [['question_order', 'ASC']],
    });

    const qIds = pkgQuestions.map((pq) => pq.question_id);
    let analyticsMap = {};
    if (qIds.length > 0) {
      const stats = await ExamAnswer.findAll({
        where: {
          question_id: { [Op.in]: qIds },
          score_awarded: { [Op.ne]: null },
        },
        attributes: [
          'question_id',
          [fn('COUNT', col('id')), 'attempts'],
          [fn('SUM', literal('CASE WHEN score_awarded = 5 THEN 1 ELSE 0 END')), 'full_count'],
        ],
        group: ['question_id'],
        raw: true,
      });
      analyticsMap = Object.fromEntries(
        stats.map((s) => {
          const att = Number(s.attempts || 0);
          const full = Number(s.full_count || 0);
          return [s.question_id, { attempts: att, correct_rate: att > 0 ? Math.round((full / att) * 100) : null }];
        })
      );
    }

    const startedAttemptsCount = await ExamAttempt.count({ where: { batch_id: batch.id } });

    return res.json({
      success: true,
      data: {
        package: pkg,
        startedAttemptsCount,
        questions: pkgQuestions.map((pq) => ({
          id: pq.id,
          question_order: pq.question_order,
          question_id: pq.question_id,
          category_code: pq.question?.category?.code,
          subcategory_name: pq.question?.subcategory?.name || '-',
          difficulty: pq.question?.difficulty,
          question_text: pq.question?.question_text,
          analytics: analyticsMap[pq.question_id] || { attempts: 0, correct_rate: null },
        })),
      },
    });
  } catch (err) {
    console.error('getBatchPackage error:', err);
    return res.status(500).json({ success: false, message: err.message || 'Gagal memuat paket soal batch.' });
  }
}

async function replacePackageQuestion(req, res) {
  const tx = await sequelize.transaction();
  try {
    const { package_question_id, new_question_id } = req.body;
    const pkg = await ExamPackage.findOne({ where: { batch_id: req.params.id }, transaction: tx });
    if (!pkg) {
      await tx.rollback();
      return res.status(404).json({ success: false, message: 'Paket soal batch belum dibuat.' });
    }

    const startedCount = await ExamAttempt.count({ where: { batch_id: req.params.id }, transaction: tx });
    if (startedCount > 0) {
      await tx.rollback();
      return res.status(400).json({
        success: false,
        message: 'Paket soal tidak dapat diubah karena sudah ada peserta yang memulai ujian.',
      });
    }

    const slot = await ExamPackageQuestion.findOne({
      where: { id: package_question_id, package_id: pkg.id },
      transaction: tx,
    });
    if (!slot) {
      await tx.rollback();
      return res.status(404).json({ success: false, message: 'Slot soal tidak ditemukan.' });
    }

    const duplicate = await ExamPackageQuestion.findOne({
      where: { package_id: pkg.id, question_id: new_question_id },
      transaction: tx,
    });
    if (duplicate) {
      await tx.rollback();
      return res.status(409).json({ success: false, message: 'Soal pengganti sudah ada di dalam paket ini.' });
    }

    const newQ = await Question.findByPk(new_question_id, { transaction: tx });
    if (!newQ || !newQ.is_active) {
      await tx.rollback();
      return res.status(400).json({ success: false, message: 'Soal pengganti tidak ditemukan atau nonaktif.' });
    }

    await slot.update({ question_id: newQ.id }, { transaction: tx });
    await logAudit({
      userId: req.user.id,
      action: 'PACKAGE_QUESTION_REPLACED',
      entityType: 'ExamPackage',
      entityId: pkg.id,
      details: { order: slot.question_order, newQuestionId: newQ.id },
      ipAddress: req.ip,
      transaction: tx,
    });
    await tx.commit();
    return res.json({ success: true, message: `Soal nomor urut ${slot.question_order} berhasil diganti.` });
  } catch (err) {
    if (!tx.finished) await tx.rollback();
    return res.status(500).json({ success: false, message: 'Gagal mengganti soal pada paket.' });
  }
}

async function listVouchers(req, res) {
  try {
    const vouchers = await Voucher.findAll({ order: [['created_at', 'DESC']] });
    return res.json({ success: true, data: vouchers });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Gagal memuat daftar voucher.' });
  }
}

async function createVoucher(req, res) {
  try {
    const payload = {
      ...req.body,
      code: String(req.body.code || '').trim().toUpperCase(),
      discount_value: Number(req.body.discount_value || 0),
      max_uses: req.body.max_uses ? Number(req.body.max_uses) : null,
      min_purchase: Number(req.body.min_purchase || 0),
      valid_from: req.body.valid_from || null,
      valid_until: req.body.valid_until || null,
    };
    if (!payload.code) return res.status(400).json({ success: false, message: 'Kode voucher wajib diisi.' });
    const voucher = await Voucher.create(payload);
    return res.status(201).json({ success: true, message: 'Voucher berhasil dibuat.', data: voucher });
  } catch (err) {
    return res.status(400).json({ success: false, message: err.message || 'Gagal membuat voucher.' });
  }
}

async function updateVoucher(req, res) {
  try {
    const voucher = await Voucher.findByPk(req.params.id);
    if (!voucher) return res.status(404).json({ success: false, message: 'Voucher tidak ditemukan.' });
    const payload = { ...req.body };
    if (payload.code) payload.code = String(payload.code).trim().toUpperCase();
    if (payload.max_uses === '') payload.max_uses = null;
    if (payload.valid_from === '') payload.valid_from = null;
    if (payload.valid_until === '') payload.valid_until = null;
    await voucher.update(payload);
    return res.json({ success: true, message: 'Voucher diperbarui.', data: voucher });
  } catch (err) {
    return res.status(400).json({ success: false, message: 'Gagal memperbarui voucher.' });
  }
}

async function deleteVoucher(req, res) {
  try {
    const voucher = await Voucher.findByPk(req.params.id);
    if (!voucher) return res.status(404).json({ success: false, message: 'Voucher tidak ditemukan.' });
    await voucher.destroy();
    return res.json({ success: true, message: 'Voucher dihapus.' });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Gagal menghapus voucher.' });
  }
}

function createEmptyStatusCounts() {
  return {
    total: 0,
    PENDING: 0,
    WAITING_VERIFICATION: 0,
    PAID: 0,
    REJECTED: 0,
    EXPIRED: 0,
    REFUNDED: 0,
  };
}

function normalizeReferralCode(raw) {
  return String(raw || '')
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9_-]/g, '');
}

function parseCommissionPercent(raw) {
  if (raw === undefined || raw === null || raw === '') return 0;
  const num = Number(raw);
  if (!Number.isFinite(num) || num < 0 || num > 100) {
    const err = new Error('Persentase komisi referal harus bernilai 0 sampai 100.');
    err.statusCode = 400;
    throw err;
  }
  return Math.round(num * 100) / 100;
}

function signReferralReportToken(referral) {
  return crypto
    .createHmac('sha256', env.jwt.secret)
    .update(`ref-report:${referral.id}:${referral.code}`)
    .digest('hex')
    .slice(0, 16);
}

function verifyReferralReportToken(referral, providedKey) {
  const expected = signReferralReportToken(referral);
  const actual = String(providedKey || '').trim();
  if (actual.length !== expected.length) return false;
  return crypto.timingSafeEqual(Buffer.from(actual), Buffer.from(expected));
}

function maskPersonName(raw) {
  const clean = String(raw || '').trim();
  if (!clean) return 'Peserta';
  return clean
    .split(/\s+/)
    .map((part, idx) => {
      if (idx === 0) {
        return part.length <= 2 ? `${part[0]}*` : `${part.slice(0, 2)}${'*'.repeat(Math.min(4, part.length - 2))}`;
      }
      return `${part[0]}.`;
    })
    .join(' ');
}

function maskEmailAddress(raw) {
  const clean = String(raw || '').trim();
  const [local, domain] = clean.split('@');
  if (!local || !domain) return '***';
  const head = local.length <= 2 ? local[0] : local.slice(0, 2);
  return `${head}***@${domain}`;
}

async function listReferrals(req, res) {
  try {
    const referrals = await Referral.findAll({ order: [['created_at', 'DESC']] });
    const statsRows = await Payment.findAll({
      where: { referral_id: { [Op.ne]: null } },
      attributes: [
        'referral_id',
        'status',
        [fn('COUNT', col('id')), 'cnt'],
        [fn('SUM', col('total_amount')), 'sum_amount'],
      ],
      group: ['referral_id', 'status'],
      raw: true,
    });

    const statsByRef = new Map();
    for (const row of statsRows) {
      if (!statsByRef.has(row.referral_id)) {
        statsByRef.set(row.referral_id, { counts: createEmptyStatusCounts(), paid_revenue: 0 });
      }
      const entry = statsByRef.get(row.referral_id);
      const countVal = Number(row.cnt || 0);
      entry.counts.total += countVal;
      if (Object.prototype.hasOwnProperty.call(entry.counts, row.status)) {
        entry.counts[row.status] += countVal;
      }
      if (row.status === 'PAID') {
        entry.paid_revenue += Number(row.sum_amount || 0);
      }
    }

    const items = referrals.map((r) => {
      const stats = statsByRef.get(r.id) || { counts: createEmptyStatusCounts(), paid_revenue: 0 };
      const pct = Number(r.commission_percent || 0);
      const estimatedCommission = Math.round(stats.paid_revenue * (pct / 100));
      return {
        ...r.toJSON(),
        commission_percent: pct,
        counts: stats.counts,
        paid_revenue: stats.paid_revenue,
        estimated_commission: estimatedCommission,
        report_token: signReferralReportToken(r),
      };
    });

    return res.json({ success: true, data: items });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Gagal memuat daftar kode referal.' });
  }
}

async function createReferral(req, res) {
  try {
    const cleanCode = normalizeReferralCode(req.body?.code);
    const ownerName = String(req.body?.owner_name || '').trim();
    const description = req.body?.description ? String(req.body.description).trim() : null;
    const commissionPercent = parseCommissionPercent(req.body?.commission_percent);
    if (!cleanCode) {
      return res.status(400).json({ success: false, message: 'Kode referal wajib diisi (huruf/angka).' });
    }
    if (!ownerName) {
      return res.status(400).json({ success: false, message: 'Nama pemilik / sumber referal wajib diisi.' });
    }
    const existing = await Referral.findOne({ where: { code: cleanCode } });
    if (existing) {
      return res.status(400).json({ success: false, message: `Kode referal ${cleanCode} sudah terdaftar.` });
    }
    const referral = await Referral.create({
      code: cleanCode,
      owner_name: ownerName,
      commission_percent: commissionPercent,
      description,
      is_active: req.body?.is_active !== false,
    });
    return res.status(201).json({
      success: true,
      message: 'Kode referal berhasil dibuat.',
      data: {
        ...referral.toJSON(),
        commission_percent: Number(referral.commission_percent || 0),
        counts: createEmptyStatusCounts(),
        paid_revenue: 0,
        estimated_commission: 0,
      },
    });
  } catch (err) {
    return res.status(400).json({ success: false, message: err.message || 'Gagal membuat kode referal.' });
  }
}

async function updateReferral(req, res) {
  try {
    const referral = await Referral.findByPk(req.params.id);
    if (!referral) {
      return res.status(404).json({ success: false, message: 'Kode referal tidak ditemukan.' });
    }
    const payload = {};
    if (req.body?.code !== undefined) {
      const cleanCode = normalizeReferralCode(req.body.code);
      if (!cleanCode) {
        return res.status(400).json({ success: false, message: 'Kode referal tidak valid.' });
      }
      if (cleanCode !== referral.code) {
        const dup = await Referral.findOne({ where: { code: cleanCode } });
        if (dup) {
          return res.status(400).json({ success: false, message: `Kode referal ${cleanCode} sudah digunakan.` });
        }
      }
      payload.code = cleanCode;
    }
    if (req.body?.owner_name !== undefined) {
      const ownerName = String(req.body.owner_name || '').trim();
      if (!ownerName) {
        return res.status(400).json({ success: false, message: 'Nama pemilik / sumber wajib diisi.' });
      }
      payload.owner_name = ownerName;
    }
    if (req.body?.description !== undefined) {
      payload.description = req.body.description ? String(req.body.description).trim() : null;
    }
    if (req.body?.commission_percent !== undefined) {
      payload.commission_percent = parseCommissionPercent(req.body.commission_percent);
    }
    if (req.body?.is_active !== undefined) {
      payload.is_active = Boolean(req.body.is_active);
    }
    await referral.update(payload);
    return res.json({ success: true, message: 'Kode referal diperbarui.', data: referral });
  } catch (err) {
    return res.status(400).json({ success: false, message: err.message || 'Gagal memperbarui kode referal.' });
  }
}

async function deleteReferral(req, res) {
  try {
    const referral = await Referral.findByPk(req.params.id);
    if (!referral) {
      return res.status(404).json({ success: false, message: 'Kode referal tidak ditemukan.' });
    }
    await Payment.update({ referral_id: null }, { where: { referral_id: referral.id } });
    await referral.destroy();
    return res.json({ success: true, message: 'Kode referal dihapus.' });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Gagal menghapus kode referal.' });
  }
}

async function getReferralPayments(req, res) {
  try {
    const referral = await Referral.findByPk(req.params.id);
    if (!referral) {
      return res.status(404).json({ success: false, message: 'Kode referal tidak ditemukan.' });
    }

    const { status, search, page = 1, limit = 20 } = req.query;
    const baseWhere = { referral_id: referral.id };

    const statusRows = await Payment.findAll({
      where: baseWhere,
      attributes: [
        'status',
        [fn('COUNT', col('id')), 'cnt'],
        [fn('SUM', col('total_amount')), 'sum_amount'],
      ],
      group: ['status'],
      raw: true,
    });
    const counts = createEmptyStatusCounts();
    let paidRevenue = 0;
    for (const row of statusRows) {
      const cnt = Number(row.cnt || 0);
      counts.total += cnt;
      if (Object.prototype.hasOwnProperty.call(counts, row.status)) {
        counts[row.status] += cnt;
      }
      if (row.status === 'PAID') {
        paidRevenue += Number(row.sum_amount || 0);
      }
    }

    const where = { ...baseWhere };
    if (status) where.status = status;
    if (search && search.trim()) {
      const trimmed = search.trim();
      where[Op.and] = [
        baseWhere,
        {
          [Op.or]: [
            { transaction_code: { [Op.like]: `%${trimmed}%` } },
            { '$user.full_name$': { [Op.like]: `%${trimmed}%` } },
            { '$user.email$': { [Op.like]: `%${trimmed}%` } },
          ],
        },
      ];
      delete where[Op.or];
    }

    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const limitNum = Math.max(1, Math.min(100, parseInt(limit, 10) || 20));
    const offset = (pageNum - 1) * limitNum;

    const { rows, count } = await Payment.findAndCountAll({
      where,
      include: [
        { model: User, as: 'user', attributes: ['id', 'full_name', 'email', 'whatsapp'] },
        { model: ExamBatch, as: 'batch', attributes: ['id', 'name', 'exam_date', 'start_time'] },
      ],
      subQuery: false,
      distinct: true,
      limit: limitNum,
      offset,
      order: [['created_at', 'DESC']],
    });

    const pct = Number(referral.commission_percent || 0);
    const estimatedCommission = Math.round(paidRevenue * (pct / 100));

    return res.json({
      success: true,
      data: {
        referral: { ...referral.toJSON(), commission_percent: pct },
        counts,
        paid_revenue: paidRevenue,
        estimated_commission: estimatedCommission,
        items: rows,
        total: count,
        page: pageNum,
        totalPages: Math.max(1, Math.ceil(count / limitNum)),
      },
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Gagal memuat detail transaksi referal.' });
  }
}

async function getPublicReferralReport(req, res) {
  try {
    const cleanCode = normalizeReferralCode(req.params.code);
    if (!cleanCode) {
      return res.status(400).json({ success: false, message: 'Kode referal tidak valid.' });
    }
    const referral = await Referral.findOne({ where: { code: cleanCode } });
    if (!referral) {
      return res.status(404).json({ success: false, message: 'Kode referal tidak ditemukan.' });
    }
    if (!verifyReferralReportToken(referral, req.query?.key)) {
      return res.status(403).json({
        success: false,
        message: 'Link laporan referal tidak valid atau tidak memiliki izin akses.',
      });
    }

    const baseWhere = { referral_id: referral.id };

    const [registeredUsersCount, statusRows, recentPayments] = await Promise.all([
      User.count({ where: { referred_by_code: referral.code } }),
      Payment.findAll({
        where: baseWhere,
        attributes: [
          'status',
          [fn('COUNT', col('id')), 'cnt'],
          [fn('SUM', col('total_amount')), 'sum_amount'],
        ],
        group: ['status'],
        raw: true,
      }),
      Payment.findAll({
        where: baseWhere,
        include: [
          { model: User, as: 'user', attributes: ['id', 'full_name', 'email'] },
          { model: ExamBatch, as: 'batch', attributes: ['id', 'name'] },
        ],
        order: [['created_at', 'DESC']],
        limit: 50,
      }),
    ]);

    const counts = createEmptyStatusCounts();
    let paidRevenue = 0;
    for (const row of statusRows) {
      const cnt = Number(row.cnt || 0);
      counts.total += cnt;
      if (Object.prototype.hasOwnProperty.call(counts, row.status)) {
        counts[row.status] += cnt;
      }
      if (row.status === 'PAID') {
        paidRevenue += Number(row.sum_amount || 0);
      }
    }

    const pct = Number(referral.commission_percent || 0);
    const estimatedCommission = Math.round(paidRevenue * (pct / 100));

    const items = recentPayments.map((p) => ({
      id: p.id,
      transaction_code: p.transaction_code,
      participant_name: maskPersonName(p.user?.full_name),
      participant_email: maskEmailAddress(p.user?.email),
      batch_name: p.batch?.name || '-',
      package_plan: p.package_plan || 'REGULER',
      status: p.status,
      total_amount: Number(p.total_amount || 0),
      created_at: p.created_at,
      paid_at: p.paid_at,
    }));

    return res.json({
      success: true,
      data: {
        referral: {
          code: referral.code,
          owner_name: referral.owner_name,
          description: referral.description,
          commission_percent: pct,
          is_active: referral.is_active,
        },
        registered_users: registeredUsersCount,
        counts,
        paid_revenue: paidRevenue,
        estimated_commission: estimatedCommission,
        items,
        generated_at: new Date().toISOString(),
      },
    });
  } catch (err) {
    console.error('Public referral report error:', err);
    return res.status(500).json({ success: false, message: 'Gagal memuat laporan referal.' });
  }
}

async function testWhatsAppGateway(req, res) {
  try {
    const to = req.body?.phone || req.user?.whatsapp;
    const result = await sendWhatsApp({
      to,
      message: `[Bintang CASN] Tes koneksi WhatsApp Gateway berhasil pada ${new Date().toLocaleString('id-ID')}.`,
      force: true,
    });
    return res.json({ success: true, message: 'Tes WhatsApp diproses.', data: result });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Gagal mengetes WhatsApp Gateway.' });
  }
}

async function broadcastAnnouncement(req, res) {
  try {
    const {
      title,
      message,
      level = 'INFO',
      link_url = null,
      show_banner = true,
      send_notification = true,
    } = req.validatedBody;
    const io = req.app.get('io');
    const cleanLink = link_url && String(link_url).trim() ? String(link_url).trim() : null;

    let announcement = null;
    if (show_banner) {
      announcement = {
        id: `ann-${Date.now()}`,
        title: title.trim(),
        message: message.trim(),
        level,
        link_url: cleanLink,
        active: true,
        published_at: new Date().toISOString(),
        published_by: req.user.full_name,
      };
      const [row, created] = await SystemSetting.findOrCreate({
        where: { setting_key: 'active_announcement' },
        defaults: {
          setting_key: 'active_announcement',
          setting_value: JSON.stringify(announcement),
          description: 'Banner pengumuman aktif untuk peserta',
        },
      });
      if (!created) await row.update({ setting_value: JSON.stringify(announcement) });
      if (io) io.emit('announcement:updated', announcement);
    }

    let notifiedCount = 0;
    if (send_notification) {
      const participants = await User.findAll({
        where: { is_active: true },
        include: [{ model: Role, as: 'roles', where: { name: 'PARTICIPANT' }, attributes: [] }],
        attributes: ['id'],
      });
      if (participants.length > 0) {
        const notifType = level === 'WARNING' ? 'WARNING' : level === 'SUCCESS' ? 'SUCCESS' : 'INFO';
        await createNotificationsBulk(
          participants.map((p) => ({
            userId: p.id,
            title: title.trim(),
            message: message.trim(),
            type: notifType,
            linkUrl: cleanLink || '/dashboard',
          })),
          { io }
        );
        notifiedCount = participants.length;
      }
    }

    await logAudit({
      userId: req.user.id,
      action: 'ANNOUNCEMENT_BROADCAST',
      entityType: 'SystemSetting',
      details: { title, level, show_banner, send_notification, notifiedCount },
      ipAddress: req.ip,
    });

    return res.json({
      success: true,
      message: `Pengumuman berhasil dikirim (${notifiedCount} peserta ternotifikasi).`,
      data: { announcement, notifiedCount },
    });
  } catch (err) {
    console.error('broadcastAnnouncement error:', err);
    return res.status(500).json({ success: false, message: 'Gagal mengirim broadcast pengumuman.' });
  }
}

async function clearActiveAnnouncement(req, res) {
  try {
    const row = await SystemSetting.findOne({ where: { setting_key: 'active_announcement' } });
    if (row) {
      await row.update({ setting_value: JSON.stringify({ active: false }) });
    }
    const io = req.app.get('io');
    if (io) io.emit('announcement:updated', null);

    await logAudit({
      userId: req.user.id,
      action: 'ANNOUNCEMENT_CLEARED',
      entityType: 'SystemSetting',
      ipAddress: req.ip,
    });
    return res.json({ success: true, message: 'Banner pengumuman dinonaktifkan.' });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Gagal menonaktifkan pengumuman.' });
  }
}

async function upsertSetting(key, value, description) {
  const [row, created] = await SystemSetting.findOrCreate({
    where: { setting_key: key },
    defaults: { setting_key: key, setting_value: value, description },
  });
  if (!created) {
    await row.update({ setting_value: value, ...(description ? { description } : {}) });
  }
  return row;
}

async function getLandingPackagesAdmin(req, res) {
  try {
    const packages = await getLandingPackagesConfig();
    return res.json({ success: true, data: packages });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Gagal memuat pengaturan paket.' });
  }
}

async function updateLandingPackagesAdmin(req, res) {
  try {
    const input = req.body?.packages;
    if (!Array.isArray(input) || input.length === 0) {
      return res.status(400).json({ success: false, message: 'Data paket harus berupa array minimal 1 paket.' });
    }
    const sanitized = input.map((p, idx) => ({
      key: String(p.key || `PLAN_${idx + 1}`).trim().toUpperCase(),
      name: String(p.name || '').trim() || `Paket ${idx + 1}`,
      badge: String(p.badge || '').trim(),
      right_label: String(p.right_label || 'QRIS + Voucher').trim(),
      price: Math.max(0, Number(p.price) || 0),
      original_price: p.original_price ? Math.max(0, Number(p.original_price) || 0) : null,
      unit: String(p.unit || '/ batch').trim(),
      description: String(p.description || '').trim(),
      features: Array.isArray(p.features)
        ? p.features.map((f) => String(f || '').trim()).filter(Boolean)
        : String(p.features || '')
            .split(/\r?\n/)
            .map((f) => f.trim())
            .filter(Boolean),
      cta_label: String(p.cta_label || 'Pilih Paket').trim(),
      is_featured: Boolean(p.is_featured),
    }));

    await upsertSetting(
      LANDING_PACKAGES_SETTING_KEY,
      JSON.stringify(sanitized),
      'Daftar paket & harga coret untuk halaman landing page'
    );

    await logAudit({
      userId: req.user.id,
      action: 'LANDING_PACKAGES_UPDATED',
      entityType: 'SystemSetting',
      details: { count: sanitized.length },
      ipAddress: req.ip,
    });

    const io = req.app.get('io');
    if (io) {
      io.emit('packages:updated', sanitized);
    }

    return res.json({
      success: true,
      message: 'Paket & harga berhasil disimpan dan langsung diperbarui.',
      data: sanitized,
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Gagal menyimpan paket & harga.' });
  }
}

async function getBundleModuleAdmin(req, res) {
  try {
    const config = await getBundleModuleConfig();
    const smtpCfg = await getEffectiveSmtpConfig();
    const recipients = await Payment.findAll({
      where: { package_plan: 'MODUL_SERTIFIKAT' },
      include: [
        { model: User, as: 'user', attributes: ['id', 'full_name', 'email', 'whatsapp'] },
        { model: ExamBatch, as: 'batch', attributes: ['id', 'name', 'exam_date'] },
        { model: BatchRegistration, as: 'registration', attributes: ['id', 'registration_code', 'status', 'package_plan'] },
      ],
      order: [['created_at', 'DESC']],
      limit: 100,
    });

    return res.json({
      success: true,
      data: {
        config,
        smtpConfigured: Boolean(smtpCfg.user && smtpCfg.pass),
        smtpFrom: smtpCfg.from,
        smtpConfig: {
          smtp_host: smtpCfg.host,
          smtp_port: String(smtpCfg.port),
          smtp_user: smtpCfg.user,
          smtp_from: smtpCfg.from,
          imap_host: smtpCfg.imapHost,
          imap_port: String(smtpCfg.imapPort),
          has_password: Boolean(smtpCfg.pass),
        },
        recipients,
      },
    });
  } catch (err) {
    console.error('getBundleModuleAdmin error:', err);
    return res.status(500).json({ success: false, message: 'Gagal memuat pengaturan modul Google Drive.' });
  }
}

async function updateBundleModuleAdmin(req, res) {
  try {
    const payload = req.validatedBody || req.body || {};
    const gdriveUrl = String(payload.gdrive_url || '').trim();
    if (gdriveUrl && !isSafeHttpsUrl(gdriveUrl)) {
      return res.status(400).json({ success: false, message: 'URL Google Drive harus menggunakan protokol https:// yang valid.' });
    }

    const sanitized = {
      gdrive_url: gdriveUrl,
      title: String(payload.title || '').trim(),
      notes: String(payload.notes || '').trim(),
      is_active: payload.is_active !== false,
    };

    await upsertSetting(
      BUNDLE_MODULE_SETTING_KEY,
      JSON.stringify(sanitized),
      'Konfigurasi tautan Google Drive modul untuk peserta paket bundle'
    );

    await logAudit({
      userId: req.user.id,
      action: 'BUNDLE_MODULE_GDRIVE_UPDATED',
      entityType: 'SystemSetting',
      details: { hasUrl: Boolean(sanitized.gdrive_url), isActive: sanitized.is_active },
      ipAddress: req.ip,
    });

    return res.json({
      success: true,
      message: 'Pengaturan Link Google Drive modul berhasil disimpan.',
      data: sanitized,
    });
  } catch (err) {
    console.error('updateBundleModuleAdmin error:', err);
    return res.status(500).json({ success: false, message: 'Gagal menyimpan link Google Drive modul.' });
  }
}

async function resendPaymentInvoice(req, res) {
  try {
    const payment = await Payment.findByPk(req.params.id, {
      include: [
        { model: User, as: 'user' },
        { model: ExamBatch, as: 'batch' },
        { model: BatchRegistration, as: 'registration' },
      ],
    });
    if (!payment || !payment.user || !payment.batch) {
      return res.status(404).json({ success: false, message: 'Transaksi pembayaran tidak ditemukan.' });
    }
    if (payment.status !== 'PAID') {
      return res.status(400).json({ success: false, message: 'Invoice & akses hanya bisa dikirim untuk transaksi berstatus PAID.' });
    }

    const isBundle =
      payment.registration?.package_plan === 'MODUL_SERTIFIKAT' ||
      payment.package_plan === 'MODUL_SERTIFIKAT';
    const moduleAccess = isBundle ? await getBundleModuleConfig() : null;

    await sendPaymentConfirmedEmail(payment.user, payment, payment.batch, payment.registration, moduleAccess);
    await logAudit({
      userId: req.user.id,
      action: 'PAYMENT_INVOICE_RESENT',
      entityType: 'Payment',
      entityId: payment.id,
      details: { transaction_code: payment.transaction_code, to: payment.user.email, isBundle },
      ipAddress: req.ip,
    });

    return res.json({
      success: true,
      message: `Email invoice & akses berhasil dikirim ulang ke ${payment.user.email}.`,
    });
  } catch (err) {
    console.error('resendPaymentInvoice error:', err);
    return res.status(500).json({ success: false, message: 'Gagal mengirim ulang email invoice.' });
  }
}

async function testEmailSmtp(req, res) {
  try {
    const recipient = String(req.body?.to || req.user?.email || '').trim();
    if (!recipient) {
      return res.status(400).json({ success: false, message: 'Alamat email tujuan wajib diisi.' });
    }
    const status = await verifySmtpConnection();
    if (!status.configured) {
      return res.status(400).json({ success: false, message: status.message });
    }
    await sendMail({
      to: recipient,
      subject: 'Uji Koneksi Email SMTP Hostinger - Bintang CASN',
      title: 'Koneksi SMTP Hostinger Berhasil',
      bodyHtml: `
        <p>Email ini membuktikan konfigurasi SMTP Hostinger untuk <strong>Bintang Tryout CASN</strong> telah aktif dan siap mengirim invoice otomatis.</p>
        <p style="font-size:13px; color:#475569;">Pengirim: <strong>${status.from}</strong><br/>Host: <code>${status.host}:${status.port}</code></p>
      `,
    });
    return res.json({
      success: true,
      message: `Email uji coba berhasil dikirim ke ${recipient} dari ${status.from}.`,
    });
  } catch (err) {
    console.error('testEmailSmtp error:', err);
    return res.status(500).json({
      success: false,
      message: `Gagal terhubung ke SMTP Hostinger: ${err.message}`,
    });
  }
}

module.exports = {
  getDashboardStats,
  listUsers,
  createUser,
  updateUserRole,
  deleteUser,
  listPeriods,
  createPeriod,
  updatePeriod,
  deletePeriod,
  listBatches,
  createBatch,
  generateDailyBatches,
  updateBatch,
  deleteBatch,
  listBatchParticipants,
  rescheduleRegistration,
  getBatchPackage,
  replacePackageQuestion,
  listPayments,
  verifyPayment,
  getMonitoring,
  reviewFlaggedAttempt,
  forceSubmitAttempt,
  extendAttemptTime,
  resetAttempt,
  getSettings,
  updateSettings,
  uploadQrisImage,
  testWhatsAppGateway,
  getAuditLogs,
  listVouchers,
  createVoucher,
  updateVoucher,
  deleteVoucher,
  listReferrals,
  createReferral,
  updateReferral,
  deleteReferral,
  getReferralPayments,
  getPublicReferralReport,
  broadcastAnnouncement,
  clearActiveAnnouncement,
  getLandingPackagesAdmin,
  updateLandingPackagesAdmin,
  getBundleModuleAdmin,
  updateBundleModuleAdmin,
  resendPaymentInvoice,
  testEmailSmtp,
};
