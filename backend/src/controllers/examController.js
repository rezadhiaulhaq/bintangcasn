const crypto = require('crypto');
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
  ExamResult,
  ExamViolation,
  ExamActivityLog,
  SystemSetting,
} = require('../models');
const { generateOrGetPackageForBatch } = require('../services/questionPackageService');
const { finalizeAndScoreAttempt } = require('../services/scoringService');
const { logAudit } = require('../utils/auditLogger');

function computeBatchWindow(batch) {
  const startDt = new Date(`${batch.exam_date}T${batch.start_time}+07:00`);
  const endDt = new Date(startDt.getTime() + batch.duration_minutes * 60 * 1000);
  return { startDt, endDt };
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
      if (attempt.status !== 'IN_PROGRESS') {
        await tx.commit();
        return res.json({
          success: true,
          message: 'Ujian sudah selesai.',
          data: { attempt, alreadyFinished: true },
        });
      }
      if (now > new Date(attempt.server_end_at)) {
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
      await attempt.update({ last_heartbeat_at: now, connection_status: 'ONLINE' }, { transaction: tx });
      await tx.commit();
      return res.json({
        success: true,
        message: 'Melanjutkan ujian.',
        data: { attempt, serverNow: now.toISOString() },
      });
    }

    // Starting a new attempt: validate schedule unless batch is explicitly ONGOING
    if (batch.exam_status === 'CANCELLED' || batch.exam_status === 'COMPLETED') {
      await tx.rollback();
      return res.status(403).json({ success: false, message: 'Ujian untuk batch ini sudah ditutup.' });
    }

    if (batch.exam_status !== 'ONGOING') {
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
      if (now > endDt) {
        await tx.rollback();
        return res.status(403).json({
          success: false,
          message: 'Waktu ujian untuk batch ini telah berakhir.',
        });
      }
    }

    const pkg = await generateOrGetPackageForBatch(batch.id, batch.period, tx);
    const isAdminOngoingOverride = batch.exam_status === 'ONGOING' && (now < startDt || now > endDt);
    const serverEndAt = isAdminOngoingOverride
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
        started_at: isAdminOngoingOverride ? now : startDt,
        server_end_at: serverEndAt,
        last_heartbeat_at: now,
        connection_status: 'ONLINE',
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
      include: [{ model: ExamBatch, as: 'batch' }],
    });

    if (!attempt) return res.status(404).json({ success: false, message: 'Sesi ujian tidak ditemukan.' });
    if (attempt.status !== 'IN_PROGRESS') {
      return res.status(403).json({ success: false, message: 'Ujian telah selesai.' });
    }

    const pkgQuestions = await ExamPackageQuestion.findAll({
      where: { package_id: attempt.package_id },
      include: [
        {
          model: Question,
          as: 'question',
          attributes: ['id', 'question_text', 'difficulty'],
          include: [
            { model: QuestionCategory, as: 'category', attributes: ['code', 'name'] },
            { model: QuestionSubcategory, as: 'subcategory', attributes: ['name'] },
            {
              model: QuestionOption,
              as: 'options',
              // CRITICAL SECURITY: NEVER send is_correct or weight during an active exam!
              attributes: ['id', 'option_label', 'option_text'],
            },
          ],
        },
      ],
      order: [['question_order', 'ASC']],
    });

    const savedAnswers = await ExamAnswer.findAll({
      where: { attempt_id: attempt.id },
      attributes: ['question_id', 'selected_option', 'is_doubtful'],
    });
    const answerMap = Object.fromEntries(savedAnswers.map((a) => [a.question_id, a]));

    const formattedQuestions = pkgQuestions.map((pq) => {
      const q = pq.question;
      const optionOrder = Array.isArray(pq.option_order_json) ? pq.option_order_json : ['A', 'B', 'C', 'D', 'E'];
      const sortedOptions = [...q.options].sort(
        (a, b) => optionOrder.indexOf(a.option_label) - optionOrder.indexOf(b.option_label)
      );

      return {
        number: pq.question_order,
        question_id: q.id,
        category: q.category?.code,
        category_name: q.category?.name,
        subcategory: q.subcategory?.name,
        question_text: q.question_text,
        options: sortedOptions.map((o, idx) => ({
          display_label: ['A', 'B', 'C', 'D', 'E'][idx],
          option_label: o.option_label, // Original label sent back when saving answer
          option_text: o.option_text,
        })),
        selected_option: answerMap[q.id]?.selected_option || null,
        is_doubtful: answerMap[q.id]?.is_doubtful || false,
      };
    });

    return res.json({
      success: true,
      data: {
        attempt: {
          id: attempt.id,
          status: attempt.status,
          started_at: attempt.started_at,
          server_end_at: attempt.server_end_at,
          violation_count: attempt.violation_count,
          batch_name: attempt.batch?.name,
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
    const { question_id, selected_option, is_doubtful = false } = req.body;
    const attempt = await ExamAttempt.findOne({
      where: { id: req.params.attemptId, user_id: req.user.id },
    });

    if (!attempt) return res.status(404).json({ success: false, message: 'Sesi ujian tidak ditemukan.' });
    if (attempt.status !== 'IN_PROGRESS') {
      return res.status(403).json({ success: false, message: 'Ujian sudah ditutup, jawaban tidak dapat diubah.' });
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
        answered_at: now,
      },
    });

    if (!created) {
      await answer.update({
        selected_option: selected_option !== undefined ? selected_option : answer.selected_option,
        is_doubtful: Boolean(is_doubtful),
        answered_at: now,
      });
    }

    await attempt.update({ last_heartbeat_at: now, connection_status: 'ONLINE' });

    return res.json({ success: true, data: { question_id, selected_option: answer.selected_option, is_doubtful: answer.is_doubtful } });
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

    const now = new Date();
    if (now > new Date(attempt.server_end_at)) {
      await finalizeAndScoreAttempt({ attemptId: attempt.id, autoSubmitted: true, io: req.app.get('io') });
      return res.status(403).json({ success: false, code: 'TIME_EXPIRED', message: 'Waktu ujian telah habis.' });
    }

    for (const item of answers) {
      const [ans, created] = await ExamAnswer.findOrCreate({
        where: { attempt_id: attempt.id, question_id: item.question_id },
        defaults: {
          attempt_id: attempt.id,
          question_id: item.question_id,
          selected_option: item.selected_option || null,
          is_doubtful: Boolean(item.is_doubtful),
          answered_at: now,
        },
      });
      if (!created) {
        await ans.update({
          selected_option: item.selected_option || null,
          is_doubtful: Boolean(item.is_doubtful),
          answered_at: now,
        });
      }
    }

    return res.json({ success: true, message: `${answers.length} jawaban disinkronkan.` });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Gagal sinkronisasi jawaban.' });
  }
}

async function logViolation(req, res) {
  try {
    const { violation_type, details } = req.body;
    const attempt = await ExamAttempt.findOne({
      where: { id: req.params.attemptId, user_id: req.user.id },
    });
    if (!attempt || attempt.status !== 'IN_PROGRESS') {
      return res.status(400).json({ success: false, message: 'Sesi ujian tidak aktif.' });
    }

    const limitRow = await SystemSetting.findOne({ where: { setting_key: 'anti_cheat_warning_limit' } });
    const autoSubmitRow = await SystemSetting.findOne({ where: { setting_key: 'anti_cheat_auto_submit' } });
    const warningLimit = parseInt(limitRow?.setting_value || '3', 10);
    const autoSubmitEnabled = (autoSubmitRow?.setting_value || 'true') === 'true';

    const newCount = attempt.violation_count + 1;
    const shouldAutoSubmit = autoSubmitEnabled && newCount >= warningLimit;
    const systemAction = shouldAutoSubmit ? 'AUTO_SUBMIT_AND_FLAG' : `WARNING_${newCount}`;

    await ExamViolation.create({
      attempt_id: attempt.id,
      user_id: req.user.id,
      batch_id: attempt.batch_id,
      violation_type,
      details: details || null,
      violation_number: newCount,
      severity: shouldAutoSubmit ? 'CRITICAL' : newCount >= 2 ? 'HIGH' : 'MEDIUM',
      system_action: systemAction,
    });

    await attempt.update({
      violation_count: newCount,
      is_flagged: newCount >= warningLimit,
    });

    const io = req.app.get('io');
    if (io) {
      io.to('admin').emit('exam:violation', {
        attemptId: attempt.id,
        userId: req.user.id,
        fullName: req.user.full_name,
        batchId: attempt.batch_id,
        violation_type,
        violation_count: newCount,
        system_action: systemAction,
      });
    }

    let result = null;
    if (shouldAutoSubmit) {
      result = await finalizeAndScoreAttempt({ attemptId: attempt.id, autoSubmitted: true, io });
    }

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
        { model: ExamResult, as: 'result' },
        { model: ExamBatch, as: 'batch', include: [{ model: ExamPeriod, as: 'period' }] },
      ],
    });
    if (!attempt || !attempt.result) {
      return res.status(404).json({ success: false, message: 'Hasil ujian belum tersedia.' });
    }

    const showExpRow = await SystemSetting.findOne({ where: { setting_key: 'show_explanation_after_exam' } });
    const showExplanation = (showExpRow?.setting_value || 'true') === 'true';

    let reviewQuestions = [];
    if (showExplanation) {
      const pkgQuestions = await ExamPackageQuestion.findAll({
        where: { package_id: attempt.package_id },
        include: [
          {
            model: Question,
            as: 'question',
            include: [
              { model: QuestionCategory, as: 'category' },
              { model: QuestionOption, as: 'options' },
            ],
          },
        ],
        order: [['question_order', 'ASC']],
      });
      const answers = await ExamAnswer.findAll({ where: { attempt_id: attempt.id } });
      const ansMap = Object.fromEntries(answers.map((a) => [a.question_id, a]));

      reviewQuestions = pkgQuestions.map((pq) => {
        const q = pq.question;
        const ans = ansMap[q.id];
        return {
          number: pq.question_order,
          category: q.category?.code,
          question_text: q.question_text,
          explanation: q.explanation,
          reference_source: q.reference_source,
          selected_option: ans?.selected_option || null,
          score_awarded: ans?.score_awarded ?? 0,
          options: q.options.map((o) => ({
            option_label: o.option_label,
            option_text: o.option_text,
            is_correct: o.is_correct,
            weight: o.weight,
          })),
        };
      });
    }

    return res.json({
      success: true,
      data: {
        attempt,
        result: attempt.result,
        batch: attempt.batch,
        showExplanation,
        reviewQuestions,
      },
    });
  } catch (err) {
    console.error('getExamResult error:', err);
    return res.status(500).json({ success: false, message: 'Gagal memuat hasil ujian.' });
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

module.exports = {
  startOrResumeExam,
  getExamQuestions,
  saveAnswer,
  syncAnswers,
  logViolation,
  submitExam,
  getExamResult,
  getMyHistory,
};
