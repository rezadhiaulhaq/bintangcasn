const crypto = require('crypto');
const { Op } = require('sequelize');
const {
  sequelize,
  BatchRegistration,
  ExamBatch,
  ExamPeriod,
  ExamAttempt,
  ExamAnswer,
  ExamPackageQuestion,
  Question,
  QuestionCategory,
  QuestionSubcategory,
  QuestionOption,
  QuestionReport,
  ExamResult,
  ExamResultCategory,
  ExamViolation,
  ExamActivityLog,
  SystemSetting,
  User,
  Role,
} = require('../models');
const env = require('../config/env');
const { generateOrGetPackageForBatch, shuffleArray } = require('../services/questionPackageService');
const { finalizeAndScoreAttempt } = require('../services/scoringService');
const { createNotificationsBulk } = require('../services/notificationService');
const { generateCertificateBuffer } = require('../services/certificateService');
const { getFormationTrackConfigs } = require('../utils/formationTracks');
const { logAudit } = require('../utils/auditLogger');
const { DEFAULT_BATCH_RULES } = require('../utils/batchDefaults');

function computeBatchWindow(batch) {
  const startDt = new Date(`${batch.exam_date}T${batch.start_time}+07:00`);
  const endDt = new Date(startDt.getTime() + batch.duration_minutes * 60 * 1000);
  return { startDt, endDt };
}

function verifyExamToken(attempt, req) {
  const headerToken = req.headers['x-exam-token'];
  if (headerToken && attempt.exam_token && headerToken !== attempt.exam_token) {
    return false;
  }
  return true;
}

async function buildAttemptSnapshot(packageId, tx) {
  const pkgQuestions = await ExamPackageQuestion.findAll({
    where: { package_id: packageId },
    include: [
      {
        model: Question,
        as: 'question',
        attributes: ['id'],
        include: [{ model: QuestionCategory, as: 'category', attributes: ['code'] }],
      },
    ],
    order: [['question_order', 'ASC']],
    transaction: tx,
  });

  const catBuckets = new Map();
  for (const pq of pkgQuestions) {
    const code = pq.question?.category?.code || 'OTHER';
    if (!catBuckets.has(code)) catBuckets.set(code, []);
    catBuckets.get(code).push(pq);
  }

  // Standard CAT BKN keeps TWK -> TIU -> TKP sequence; dynamic CASN (PPPK/SKB) preserves configured category groups
  const ordered = [];
  for (const code of ['TWK', 'TIU', 'TKP']) {
    if (catBuckets.has(code)) {
      ordered.push(...shuffleArray(catBuckets.get(code)));
      catBuckets.delete(code);
    }
  }
  for (const [, list] of catBuckets.entries()) {
    ordered.push(...shuffleArray(list));
  }

  return ordered.map((pq) => ({
    question_id: pq.question_id,
    option_order: shuffleArray(['A', 'B', 'C', 'D', 'E']),
  }));
}

function normalizeSnapshot(snapshot, pkgQuestions) {
  if (!Array.isArray(snapshot) || snapshot.length === 0) {
    return pkgQuestions.map((pq) => ({
      question_id: pq.question_id,
      option_order: Array.isArray(pq.option_order_json) ? pq.option_order_json : ['A', 'B', 'C', 'D', 'E'],
    }));
  }
  if (typeof snapshot[0] === 'string') {
    const byQid = Object.fromEntries(pkgQuestions.map((pq) => [pq.question_id, pq]));
    return snapshot
      .filter((qid) => byQid[qid])
      .map((qid) => ({
        question_id: qid,
        option_order: Array.isArray(byQid[qid].option_order_json)
          ? byQid[qid].option_order_json
          : ['A', 'B', 'C', 'D', 'E'],
      }));
  }
  return snapshot;
}

async function startOrResumeExam(req, res) {
  const tx = await sequelize.transaction();
  try {
    const registration = await BatchRegistration.findOne({
      where: { id: req.params.registrationId, user_id: req.user.id },
      include: [
        {
          model: ExamBatch,
          as: 'batch',
          include: [{ model: ExamPeriod, as: 'period' }],
        },
      ],
      transaction: tx,
      lock: tx.LOCK.UPDATE,
    });

    if (!registration) {
      await tx.rollback();
      return res.status(404).json({ success: false, message: 'Pendaftaran batch tidak ditemukan.' });
    }

    if (registration.status !== 'APPROVED') {
      await tx.rollback();
      return res.status(403).json({
        success: false,
        message: 'Akses ujian ditolak. Pembayaran Anda belum disetujui admin.',
      });
    }

    const batch = registration.batch;
    const now = new Date();
    const { startDt, endDt } = computeBatchWindow(batch);

    // Check existing attempt first
    let attempt = await ExamAttempt.findOne({
      where: { registration_id: registration.id },
      transaction: tx,
      lock: tx.LOCK.UPDATE,
    });

    if (attempt) {
      const isTestingBypass =
        batch.schedule_mode === 'FLEXIBLE' &&
        String(batch.name || '').toLowerCase().includes('testing') &&
        now <= new Date(`${batch.exam_date}T23:59:59+07:00`);

      if (attempt.status !== 'IN_PROGRESS') {
        if (isTestingBypass) {
          await ExamResult.destroy({ where: { attempt_id: attempt.id }, transaction: tx });
          await ExamAnswer.destroy({ where: { attempt_id: attempt.id }, transaction: tx });
          await ExamViolation.destroy({ where: { attempt_id: attempt.id }, transaction: tx });
          await ExamActivityLog.destroy({ where: { attempt_id: attempt.id }, transaction: tx });
          await attempt.destroy({ transaction: tx });
          attempt = null;
        } else {
          await tx.commit();
          return res.json({
            success: true,
            message: 'Ujian sudah selesai.',
            data: { attempt, alreadyFinished: true },
          });
        }
      } else if (now > new Date(attempt.server_end_at)) {
        const result = await finalizeAndScoreAttempt({
          attemptId: attempt.id,
          autoSubmitted: true,
          io: req.app.get('io'),
          tx,
        });
        await tx.commit();
        return res.json({
          success: true,
          message: 'Waktu ujian telah habis dan otomatis disubmit.',
          data: { attempt, result, alreadyFinished: true },
        });
      }
      // Rotate exam_token on resume so older tabs/devices are invalidated
      if (attempt) {
        const startedMs = new Date(attempt.started_at).getTime();
        const isFlexOrOverride =
          batch.schedule_mode === 'FLEXIBLE' ||
          (batch.exam_status === 'ONGOING' && (startedMs < startDt.getTime() || startedMs > endDt.getTime()));
        const expectedEndAt = isFlexOrOverride
          ? new Date(startedMs + batch.duration_minutes * 60 * 1000)
          : endDt;
        const nextServerEndAt =
          new Date(attempt.server_end_at).getTime() > expectedEndAt.getTime() + 60000
            ? expectedEndAt
            : attempt.server_end_at;

        const rotatedToken = crypto.randomBytes(32).toString('hex');
        await attempt.update(
          {
            exam_token: rotatedToken,
            last_heartbeat_at: now,
            connection_status: 'ONLINE',
            server_end_at: nextServerEndAt,
          },
          { transaction: tx }
        );
        await tx.commit();
        return res.json({
          success: true,
          message: 'Melanjutkan ujian.',
          data: { attempt, serverNow: now.toISOString() },
        });
      }
    }

    // Starting a new attempt: validate schedule unless batch is explicitly ONGOING
    if (batch.exam_status === 'CANCELLED' || batch.exam_status === 'COMPLETED') {
      await tx.rollback();
      return res.status(403).json({ success: false, message: 'Ujian untuk batch ini sudah ditutup.' });
    }

    // Validate Token Peserta (unique per participant & schedule) and Kode Akses Batch (shared per batch)
    const inputToken = String(req.body?.participant_token || '').trim().toUpperCase();
    const inputAccessCode = String(req.body?.access_code || '').trim().toUpperCase();
    const expectedToken = String(registration.participant_token || '').trim().toUpperCase();
    const expectedAccessCode = String(batch.access_code || '').trim().toUpperCase();

    if (!inputToken || !inputAccessCode) {
      await tx.rollback();
      return res.status(403).json({
        success: false,
        code: 'EXAM_CREDENTIALS_REQUIRED',
        message: 'Masukkan Token Peserta dan Kode Akses Batch untuk masuk ruang ujian.',
      });
    }
    if (!expectedToken || inputToken !== expectedToken) {
      await tx.rollback();
      return res.status(403).json({
        success: false,
        code: 'INVALID_PARTICIPANT_TOKEN',
        message: 'Token Peserta tidak sesuai untuk jadwal ujian ini.',
      });
    }
    if (inputAccessCode === inputToken) {
      await tx.rollback();
      return res.status(403).json({
        success: false,
        code: 'INVALID_ACCESS_CODE',
        message: 'Kode Akses Batch tidak boleh sama dengan Token Peserta.',
      });
    }
    if (!expectedAccessCode || inputAccessCode !== expectedAccessCode) {
      await tx.rollback();
      return res.status(403).json({
        success: false,
        code: 'INVALID_ACCESS_CODE',
        message: 'Kode Akses Batch tidak sesuai untuk sesi ini.',
      });
    }

    const isTestingBatch = String(batch.name || '').toLowerCase().includes('testing');
    if (batch.schedule_mode !== 'FLEXIBLE' && !isTestingBatch) {
      if (now < startDt) {
        await tx.rollback();
        return res.status(403).json({
          success: false,
          code: 'EXAM_NOT_STARTED',
          message: 'Ujian belum dimulai. Harap menunggu sesuai jadwal server.',
          startsAt: startDt.toISOString(),
          serverNow: now.toISOString(),
        });
      }
      if (batch.exam_status !== 'ONGOING' && now > endDt) {
        await tx.rollback();
        return res.status(403).json({
          success: false,
          message: 'Waktu ujian untuk batch ini telah berakhir.',
        });
      }
    } else if (batch.schedule_mode === 'FLEXIBLE' && !isTestingBatch) {
      const flexStartDt = new Date(`${batch.exam_date}T00:00:00+07:00`);
      if (now < flexStartDt) {
        await tx.rollback();
        return res.status(403).json({
          success: false,
          code: 'EXAM_NOT_STARTED',
          message: 'Ujian belum dimulai. Harap menunggu sesuai tanggal jadwal ujian.',
          startsAt: flexStartDt.toISOString(),
          serverNow: now.toISOString(),
        });
      }
    }

    const pkg = await generateOrGetPackageForBatch(batch.id, batch.period, tx);
    const snapshot = await buildAttemptSnapshot(pkg.id, tx);
    const isFlexibleOrOverride =
      batch.schedule_mode === 'FLEXIBLE' ||
      (batch.exam_status === 'ONGOING' && (now < startDt || now > endDt));
    const serverEndAt = isFlexibleOrOverride
      ? new Date(now.getTime() + batch.duration_minutes * 60 * 1000)
      : endDt;

    const examToken = crypto.randomBytes(32).toString('hex');
    attempt = await ExamAttempt.create(
      {
        registration_id: registration.id,
        user_id: req.user.id,
        batch_id: batch.id,
        package_id: pkg.id,
        exam_token: examToken,
        status: 'IN_PROGRESS',
        started_at: isFlexibleOrOverride ? now : startDt,
        server_end_at: serverEndAt,
        last_heartbeat_at: now,
        connection_status: 'ONLINE',
        question_order_snapshot: snapshot,
      },
      { transaction: tx }
    );

    await ExamActivityLog.create(
      {
        attempt_id: attempt.id,
        user_id: req.user.id,
        action: 'EXAM_STARTED',
        metadata: { ip: req.ip },
      },
      { transaction: tx }
    );

    await logAudit({
      userId: req.user.id,
      action: 'EXAM_STARTED',
      entityType: 'ExamAttempt',
      entityId: attempt.id,
      ipAddress: req.ip,
      transaction: tx,
    });

    await tx.commit();

    const io = req.app.get('io');
    if (io) {
      io.to('admin').emit('exam:participant_started', {
        attemptId: attempt.id,
        userId: req.user.id,
        fullName: req.user.full_name,
        batchId: batch.id,
      });
    }

    return res.status(201).json({
      success: true,
      message: 'Ujian CAT dimulai.',
      data: { attempt, serverNow: now.toISOString() },
    });
  } catch (err) {
    if (!tx.finished) await tx.rollback();
    console.error('startOrResumeExam error:', err);
    return res.status(500).json({ success: false, message: err.message || 'Gagal memulai ujian.' });
  }
}

async function getExamQuestions(req, res) {
  try {
    const attempt = await ExamAttempt.findOne({
      where: { id: req.params.attemptId, user_id: req.user.id },
      include: [
        { model: ExamBatch, as: 'batch' },
        { model: BatchRegistration, as: 'registration', attributes: ['id', 'registration_code', 'formation_track'] },
      ],
    });

    if (!attempt) return res.status(404).json({ success: false, message: 'Sesi ujian tidak ditemukan.' });
    if (attempt.status !== 'IN_PROGRESS') {
      return res.status(403).json({ success: false, message: 'Ujian telah selesai.' });
    }
    if (!verifyExamToken(attempt, req)) {
      return res.status(409).json({
        success: false,
        code: 'SESSION_TAKEN_OVER',
        message: 'Sesi ujian dibuka di tab atau perangkat lain.',
      });
    }

    const pkgQuestions = await ExamPackageQuestion.findAll({
      where: { package_id: attempt.package_id },
      include: [
        {
          model: Question,
          as: 'question',
          attributes: ['id', 'question_text', 'image_url', 'difficulty'],
          include: [
            { model: QuestionCategory, as: 'category', attributes: ['code', 'name'] },
            { model: QuestionSubcategory, as: 'subcategory', attributes: ['name'] },
            {
              model: QuestionOption,
              as: 'options',
              // CRITICAL SECURITY: NEVER send is_correct or weight during an active exam!
              attributes: ['id', 'option_label', 'option_text', 'image_url'],
            },
          ],
        },
      ],
      order: [['question_order', 'ASC']],
    });

    const savedAnswers = await ExamAnswer.findAll({
      where: { attempt_id: attempt.id },
      attributes: ['question_id', 'selected_option', 'is_doubtful', 'time_spent_seconds'],
    });
    const answerMap = Object.fromEntries(savedAnswers.map((a) => [a.question_id, a]));

    const pkgByQid = Object.fromEntries(pkgQuestions.map((pq) => [pq.question_id, pq]));
    const orderedEntries = normalizeSnapshot(attempt.question_order_snapshot, pkgQuestions);

    const formattedQuestions = orderedEntries
      .map((entry, idx) => {
        const pq = pkgByQid[entry.question_id];
        if (!pq || !pq.question) return null;
        const q = pq.question;
        const optionOrder = Array.isArray(entry.option_order) ? entry.option_order : ['A', 'B', 'C', 'D', 'E'];
        const sortedOptions = [...q.options].sort(
          (a, b) => optionOrder.indexOf(a.option_label) - optionOrder.indexOf(b.option_label)
        );

        return {
          number: idx + 1,
          question_id: q.id,
          category: q.category?.code,
          category_name: q.category?.name,
          subcategory: q.subcategory?.name,
          question_text: q.question_text,
          image_url: q.image_url || null,
          options: sortedOptions.map((o, optIdx) => ({
            display_label: ['A', 'B', 'C', 'D', 'E'][optIdx],
            option_label: o.option_label, // Original label sent back when saving answer
            option_text: o.option_text,
            image_url: o.image_url || null,
          })),
          selected_option: answerMap[q.id]?.selected_option || null,
          is_doubtful: answerMap[q.id]?.is_doubtful || false,
          time_spent_seconds: answerMap[q.id]?.time_spent_seconds || 0,
        };
      })
      .filter(Boolean);

    return res.json({
      success: true,
      data: {
        attempt: {
          id: attempt.id,
          exam_token: attempt.exam_token,
          status: attempt.status,
          started_at: attempt.started_at,
          server_end_at: attempt.server_end_at,
          violation_count: attempt.violation_count,
          batch_name: attempt.batch?.name,
          exam_date: attempt.batch?.exam_date,
          start_time: attempt.batch?.start_time,
          end_time: attempt.batch?.end_time,
          access_code: attempt.batch?.access_code || null,
          registration_code: attempt.registration?.registration_code || null,
          rules:
            Array.isArray(attempt.batch?.rules_json) && attempt.batch.rules_json.length > 0
              ? attempt.batch.rules_json
              : DEFAULT_BATCH_RULES,
        },
        serverNow: new Date().toISOString(),
        questions: formattedQuestions,
      },
    });
  } catch (err) {
    console.error('getExamQuestions error:', err);
    return res.status(500).json({ success: false, message: 'Gagal memuat soal ujian.' });
  }
}

async function saveAnswer(req, res) {
  try {
    const { question_id, selected_option, is_doubtful = false, time_spent_seconds } = req.body;
    const spentSec = Math.max(0, parseInt(time_spent_seconds, 10) || 0);
    const attempt = await ExamAttempt.findOne({
      where: { id: req.params.attemptId, user_id: req.user.id },
    });

    if (!attempt) return res.status(404).json({ success: false, message: 'Sesi ujian tidak ditemukan.' });
    if (attempt.status !== 'IN_PROGRESS') {
      return res.status(403).json({ success: false, message: 'Ujian sudah ditutup, jawaban tidak dapat diubah.' });
    }
    if (!verifyExamToken(attempt, req)) {
      return res.status(409).json({
        success: false,
        code: 'SESSION_TAKEN_OVER',
        message: 'Sesi ujian dibuka di tab atau perangkat lain.',
      });
    }

    const now = new Date();
    if (now > new Date(attempt.server_end_at)) {
      await finalizeAndScoreAttempt({ attemptId: attempt.id, autoSubmitted: true, io: req.app.get('io') });
      return res.status(403).json({ success: false, code: 'TIME_EXPIRED', message: 'Waktu ujian telah habis.' });
    }

    const [answer, created] = await ExamAnswer.findOrCreate({
      where: { attempt_id: attempt.id, question_id },
      defaults: {
        attempt_id: attempt.id,
        question_id,
        selected_option: selected_option || null,
        is_doubtful: Boolean(is_doubtful),
        time_spent_seconds: spentSec,
        answered_at: now,
      },
    });

    if (!created) {
      await answer.update({
        selected_option: selected_option !== undefined ? selected_option : answer.selected_option,
        is_doubtful: Boolean(is_doubtful),
        time_spent_seconds: Math.max(answer.time_spent_seconds || 0, spentSec),
        answered_at: now,
      });
    }

    await attempt.update({ last_heartbeat_at: now, connection_status: 'ONLINE' });

    return res.json({
      success: true,
      data: {
        question_id,
        selected_option: answer.selected_option,
        is_doubtful: answer.is_doubtful,
        time_spent_seconds: answer.time_spent_seconds,
      },
    });
  } catch (err) {
    console.error('saveAnswer error:', err);
    return res.status(500).json({ success: false, message: 'Gagal menyimpan jawaban.' });
  }
}

async function syncAnswers(req, res) {
  try {
    const { answers = [] } = req.body;
    const attempt = await ExamAttempt.findOne({
      where: { id: req.params.attemptId, user_id: req.user.id },
    });
    if (!attempt || attempt.status !== 'IN_PROGRESS') {
      return res.status(403).json({ success: false, message: 'Sesi ujian tidak aktif.' });
    }
    if (!verifyExamToken(attempt, req)) {
      return res.status(409).json({
        success: false,
        code: 'SESSION_TAKEN_OVER',
        message: 'Sesi ujian dibuka di tab atau perangkat lain.',
      });
    }

    const now = new Date();
    if (now > new Date(attempt.server_end_at)) {
      await finalizeAndScoreAttempt({ attemptId: attempt.id, autoSubmitted: true, io: req.app.get('io') });
      return res.status(403).json({ success: false, code: 'TIME_EXPIRED', message: 'Waktu ujian telah habis.' });
    }

    const dedupMap = new Map();
    for (const item of answers) {
      if (!item?.question_id) continue;
      dedupMap.set(item.question_id, {
        attempt_id: attempt.id,
        question_id: item.question_id,
        selected_option: item.selected_option !== undefined ? item.selected_option : null,
        is_doubtful: Boolean(item.is_doubtful),
        time_spent_seconds: Math.max(0, parseInt(item.time_spent_seconds, 10) || 0),
        answered_at: now,
      });
    }

    const rows = Array.from(dedupMap.values());
    if (rows.length > 0) {
      await ExamAnswer.bulkCreate(rows, {
        updateOnDuplicate: ['selected_option', 'is_doubtful', 'time_spent_seconds', 'answered_at'],
      });
    }

    await attempt.update({ last_heartbeat_at: now, connection_status: 'ONLINE' });

    return res.json({ success: true, message: `${rows.length} jawaban disinkronkan.` });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Gagal sinkronisasi jawaban.' });
  }
}

async function logViolation(req, res) {
  const tx = await sequelize.transaction();
  try {
    const { violation_type, details } = req.body;
    const attempt = await ExamAttempt.findOne({
      where: { id: req.params.attemptId, user_id: req.user.id },
      transaction: tx,
      lock: tx.LOCK.UPDATE,
    });
    if (!attempt || attempt.status !== 'IN_PROGRESS') {
      await tx.rollback();
      return res.status(400).json({ success: false, message: 'Sesi ujian tidak aktif.' });
    }
    if (!verifyExamToken(attempt, req)) {
      await tx.rollback();
      return res.status(409).json({
        success: false,
        code: 'SESSION_TAKEN_OVER',
        message: 'Sesi ujian dibuka di tab atau perangkat lain.',
      });
    }

    const limitRow = await SystemSetting.findOne({ where: { setting_key: 'anti_cheat_warning_limit' }, transaction: tx });
    const autoSubmitRow = await SystemSetting.findOne({ where: { setting_key: 'anti_cheat_auto_submit' }, transaction: tx });
    const warningLimit = parseInt(limitRow?.setting_value || '3', 10);
    const autoSubmitEnabled = (autoSubmitRow?.setting_value || 'true') === 'true';

    const newCount = attempt.violation_count + 1;
    const shouldAutoSubmit = autoSubmitEnabled && newCount >= warningLimit;
    const systemAction = shouldAutoSubmit ? 'AUTO_SUBMIT_AND_FLAG' : `WARNING_${newCount}`;

    await ExamViolation.create(
      {
        attempt_id: attempt.id,
        user_id: req.user.id,
        batch_id: attempt.batch_id,
        violation_type,
        details: details || null,
        violation_number: newCount,
        severity: shouldAutoSubmit ? 'CRITICAL' : newCount >= 2 ? 'HIGH' : 'MEDIUM',
        system_action: systemAction,
      },
      { transaction: tx }
    );

    await attempt.update(
      {
        violation_count: newCount,
        is_flagged: newCount >= warningLimit,
      },
      { transaction: tx }
    );

    const io = req.app.get('io');
    let result = null;
    if (shouldAutoSubmit) {
      result = await finalizeAndScoreAttempt({ attemptId: attempt.id, autoSubmitted: true, io, tx });
    }

    await tx.commit();

    if (io) {
      io.to('admin').emit('exam:violation', {
        attemptId: attempt.id,
        userId: req.user.id,
        fullName: req.user.full_name,
        batchId: attempt.batch_id,
        violation_type,
        details: details || null,
        violation_count: newCount,
        warning_limit: warningLimit,
        auto_submitted: shouldAutoSubmit,
        system_action: systemAction,
        createdAt: new Date().toISOString(),
      });
    }

    User.findAll({
      where: { is_active: true },
      attributes: ['id'],
      include: [
        {
          model: Role,
          as: 'roles',
          attributes: [],
          where: { name: { [Op.in]: ['SUPER_ADMIN', 'ADMIN_VERIFIER', 'ADMIN_CONTENT'] } },
        },
      ],
    })
      .then((admins) => {
        if (!admins || admins.length === 0) return null;
        return createNotificationsBulk(
          admins.map((adm) => ({
            userId: adm.id,
            title: `Pelanggaran Ujian: ${req.user.full_name}`,
            message: `${req.user.full_name} terdeteksi ${violation_type} (${newCount}/${warningLimit})${details ? `: ${details}` : ''}`,
            type: 'ERROR',
            linkUrl: `/admin/monitoring?batch=${attempt.batch_id}`,
          })),
          { io }
        );
      })
      .catch(() => {});

    return res.json({
      success: true,
      data: {
        violation_count: newCount,
        warning_limit: warningLimit,
        auto_submitted: shouldAutoSubmit,
        result,
      },
    });
  } catch (err) {
    if (!tx.finished) await tx.rollback();
    console.error('logViolation error:', err);
    return res.status(500).json({ success: false, message: 'Gagal mencatat pelanggaran.' });
  }
}

async function submitExam(req, res) {
  try {
    const attempt = await ExamAttempt.findOne({
      where: { id: req.params.attemptId, user_id: req.user.id },
    });
    if (!attempt) return res.status(404).json({ success: false, message: 'Sesi ujian tidak ditemukan.' });
    if (!verifyExamToken(attempt, req)) {
      return res.status(409).json({
        success: false,
        code: 'SESSION_TAKEN_OVER',
        message: 'Sesi ujian dibuka di tab atau perangkat lain.',
      });
    }

    const result = await finalizeAndScoreAttempt({
      attemptId: attempt.id,
      autoSubmitted: Boolean(req.body?.auto),
      io: req.app.get('io'),
    });

    await logAudit({
      userId: req.user.id,
      action: 'EXAM_SUBMITTED',
      entityType: 'ExamAttempt',
      entityId: attempt.id,
      details: { total_score: result.total_score },
      ipAddress: req.ip,
    });

    return res.json({ success: true, message: 'Ujian berhasil disubmit dan dinilai.', data: result });
  } catch (err) {
    console.error('submitExam error:', err);
    return res.status(500).json({ success: false, message: 'Gagal mensubmit ujian.' });
  }
}

async function getExamResult(req, res) {
  try {
    const attempt = await ExamAttempt.findOne({
      where: { id: req.params.attemptId, user_id: req.user.id },
      include: [
        {
          model: ExamResult,
          as: 'result',
          include: [{ model: ExamResultCategory, as: 'categoryScores' }],
        },
        { model: BatchRegistration, as: 'registration', attributes: ['id', 'formation_track'] },
        { model: ExamBatch, as: 'batch', include: [{ model: ExamPeriod, as: 'period' }] },
      ],
    });
    if (!attempt || !attempt.result) {
      return res.status(404).json({ success: false, message: 'Hasil ujian belum tersedia.' });
    }

    const showExpRow = await SystemSetting.findOne({ where: { setting_key: 'show_explanation_after_exam' } });
    const showExplanation = (showExpRow?.setting_value || 'true') === 'true';

    const pkgQuestions = await ExamPackageQuestion.findAll({
      where: { package_id: attempt.package_id },
      include: [
        {
          model: Question,
          as: 'question',
          include: [
            { model: QuestionCategory, as: 'category' },
            { model: QuestionSubcategory, as: 'subcategory' },
            { model: QuestionOption, as: 'options' },
          ],
        },
      ],
      order: [['question_order', 'ASC']],
    });
    const answers = await ExamAnswer.findAll({ where: { attempt_id: attempt.id } });
    const ansMap = Object.fromEntries(answers.map((a) => [a.question_id, a]));
    const pkgByQid = Object.fromEntries(pkgQuestions.map((pq) => [pq.question_id, pq]));
    const orderedEntries = normalizeSnapshot(attempt.question_order_snapshot, pkgQuestions);

    // Aggregate subcategory mastery & time spent analytics per category
    const subMap = new Map();
    const catTimeMap = {};

    for (const entry of orderedEntries) {
      const pq = pkgByQid[entry.question_id];
      if (!pq || !pq.question) continue;
      const q = pq.question;
      const catCode = q.category?.code || 'LAIN';
      const subName = q.subcategory?.name || `Umum ${catCode}`;
      const subKey = `${catCode}:${subName}`;
      const ans = ansMap[q.id];
      const awarded = ans?.score_awarded ?? 0;
      const timeSec = ans?.time_spent_seconds ?? 0;

      if (!catTimeMap[catCode]) {
        catTimeMap[catCode] = { category: catCode, total_questions: 0, total_time_seconds: 0 };
      }
      catTimeMap[catCode].total_questions += 1;
      catTimeMap[catCode].total_time_seconds += timeSec;

      if (!subMap.has(subKey)) {
        subMap.set(subKey, {
          category_code: catCode,
          subcategory_name: subName,
          total_questions: 0,
          full_score_count: 0,
          earned_points: 0,
          max_points: 0,
          total_time_seconds: 0,
        });
      }
      const stat = subMap.get(subKey);
      stat.total_questions += 1;
      stat.max_points += 5;
      stat.earned_points += awarded;
      if (awarded === 5) stat.full_score_count += 1;
      stat.total_time_seconds += timeSec;
    }

    const subcategoryAnalytics = Array.from(subMap.values())
      .map((s) => ({
        ...s,
        accuracy_pct: s.max_points > 0 ? Math.round((s.earned_points / s.max_points) * 100) : 0,
        avg_time_seconds: s.total_questions > 0 ? Math.round(s.total_time_seconds / s.total_questions) : 0,
      }))
      .sort((a, b) => a.accuracy_pct - b.accuracy_pct);

    const categoryTimeStats = Object.values(catTimeMap).map((c) => ({
      ...c,
      avg_time_seconds: c.total_questions > 0 ? Math.round(c.total_time_seconds / c.total_questions) : 0,
    }));

    let reviewQuestions = [];
    if (showExplanation) {
      reviewQuestions = orderedEntries
        .map((entry, idx) => {
          const pq = pkgByQid[entry.question_id];
          if (!pq || !pq.question) return null;
          const q = pq.question;
          const ans = ansMap[q.id];
          return {
            number: idx + 1,
            question_id: q.id,
            category: q.category?.code,
            subcategory: q.subcategory?.name || null,
            question_text: q.question_text,
            image_url: q.image_url || null,
            video_url: q.video_url || null,
            explanation: q.explanation,
            reference_source: q.reference_source,
            selected_option: ans?.selected_option || null,
            score_awarded: ans?.score_awarded ?? 0,
            time_spent_seconds: ans?.time_spent_seconds ?? 0,
            options: q.options.map((o) => ({
              option_label: o.option_label,
              option_text: o.option_text,
              image_url: o.image_url || null,
              is_correct: o.is_correct,
              weight: o.weight,
            })),
          };
        })
        .filter(Boolean);
    }

    const formationTrack = attempt.registration?.formation_track || 'UMUM';
    const trackConfigs = getFormationTrackConfigs(attempt.batch?.period);
    const thresholds = trackConfigs[formationTrack] || trackConfigs.UMUM;

    return res.json({
      success: true,
      data: {
        attempt,
        result: attempt.result,
        categoryBreakdown: attempt.result.categoryScores || [],
        batch: attempt.batch,
        formationTrack,
        thresholds,
        subcategoryAnalytics,
        categoryTimeStats,
        showExplanation,
        reviewQuestions,
      },
    });
  } catch (err) {
    console.error('getExamResult error:', err);
    return res.status(500).json({ success: false, message: 'Gagal memuat hasil ujian.' });
  }
}

async function reportQuestion(req, res) {
  try {
    const { questionId } = req.params;
    const { attempt_id, reason = 'KUNCI_SALAH', description } = req.body;
    const allowedReasons = ['KUNCI_SALAH', 'TYPO_SOAL', 'GAMBAR_RUSAK', 'PEMBAHASAN_KURANG', 'LAINNYA'];
    if (!allowedReasons.includes(reason)) {
      return res.status(400).json({ success: false, message: 'Alasan laporan tidak valid.' });
    }
    if (!description || description.trim().length < 5) {
      return res.status(400).json({ success: false, message: 'Deskripsi laporan minimal 5 karakter.' });
    }

    const q = await Question.findByPk(questionId);
    if (!q) return res.status(404).json({ success: false, message: 'Soal tidak ditemukan.' });

    const report = await QuestionReport.create({
      question_id: q.id,
      attempt_id: attempt_id || null,
      user_id: req.user.id,
      reason,
      description: description.trim(),
      status: 'OPEN',
    });

    return res.status(201).json({
      success: true,
      message: 'Laporan soal berhasil dikirim untuk ditinjau tim konten.',
      data: report,
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Gagal mengirim laporan soal.' });
  }
}

async function getMyHistory(req, res) {
  try {
    const results = await ExamResult.findAll({
      where: { user_id: req.user.id },
      include: [
        { model: ExamBatch, as: 'batch' },
        { model: ExamPeriod, as: 'period' },
        { model: ExamAttempt, as: 'attempt', attributes: ['id', 'status', 'started_at', 'submitted_at', 'violation_count'] },
      ],
      order: [['created_at', 'DESC']],
    });
    return res.json({ success: true, data: results });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Gagal memuat riwayat ujian.' });
  }
}

function buildVerificationCode(attemptId, totalScore) {
  return `CERT-${attemptId.replace(/-/g, '').slice(0, 8).toUpperCase()}-${totalScore}`;
}

async function downloadCertificatePdf(req, res) {
  try {
    const isAdmin = req.user?.roles?.some((r) => r !== 'PARTICIPANT');
    const where = isAdmin ? { id: req.params.attemptId } : { id: req.params.attemptId, user_id: req.user.id };
    const attempt = await ExamAttempt.findOne({
      where,
      include: [
        { model: User, as: 'user', attributes: ['id', 'full_name', 'email'] },
        {
          model: ExamResult,
          as: 'result',
          include: [{ model: ExamResultCategory, as: 'categoryScores' }],
        },
        { model: ExamBatch, as: 'batch', include: [{ model: ExamPeriod, as: 'period' }] },
      ],
    });
    if (!attempt || !attempt.result) {
      return res.status(404).json({ success: false, message: 'Sertifikat belum tersedia.' });
    }

    const verificationCode = buildVerificationCode(attempt.id, attempt.result.total_score);
    const verificationUrl = `${env.appUrl}/verify-certificate/${attempt.id}?code=${verificationCode}`;
    const pdfBuf = await generateCertificateBuffer({
      attempt,
      result: attempt.result,
      batch: attempt.batch,
      user: attempt.user,
      categoryBreakdown: attempt.result.categoryScores || [],
      verificationCode,
      verificationUrl,
    });

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename=sertifikat_cat_${attempt.id.slice(0, 8)}.pdf`);
    return res.send(pdfBuf);
  } catch (err) {
    console.error('downloadCertificatePdf error:', err);
    return res.status(500).json({ success: false, message: 'Gagal membuat sertifikat PDF.' });
  }
}

async function verifyCertificatePublic(req, res) {
  try {
    const attempt = await ExamAttempt.findByPk(req.params.attemptId, {
      include: [
        { model: User, as: 'user', attributes: ['full_name'] },
        {
          model: ExamResult,
          as: 'result',
          include: [{ model: ExamResultCategory, as: 'categoryScores' }],
        },
        { model: ExamBatch, as: 'batch', include: [{ model: ExamPeriod, as: 'period' }] },
      ],
    });
    if (!attempt || !attempt.result) {
      return res.status(404).json({ success: false, message: 'Sertifikat tidak ditemukan.' });
    }
    const expectedCode = buildVerificationCode(attempt.id, attempt.result.total_score);
    if (req.query.code && req.query.code !== expectedCode) {
      return res.status(400).json({ success: false, message: 'Kode verifikasi sertifikat tidak cocok.' });
    }

    return res.json({
      success: true,
      data: {
        verified: true,
        verification_code: expectedCode,
        participant_name: attempt.user?.full_name,
        batch_name: attempt.batch?.name,
        exam_date: attempt.batch?.exam_date,
        period_name: attempt.batch?.period?.name,
        exam_type: attempt.batch?.period?.exam_type || 'CPNS_SKD',
        total_score: attempt.result.total_score,
        twk_score: attempt.result.twk_score,
        tiu_score: attempt.result.tiu_score,
        tkp_score: attempt.result.tkp_score,
        passed_all: attempt.result.passed_all,
        category_breakdown: attempt.result.categoryScores || [],
        issued_at: attempt.result.created_at,
      },
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Gagal memverifikasi sertifikat.' });
  }
}

module.exports = {
  startOrResumeExam,
  getExamQuestions,
  saveAnswer,
  syncAnswers,
  logViolation,
  submitExam,
  getExamResult,
  getMyHistory,
  reportQuestion,
  downloadCertificatePdf,
  verifyCertificatePublic,
};
