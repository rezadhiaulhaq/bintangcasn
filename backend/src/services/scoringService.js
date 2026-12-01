const {
  sequelize,
  BatchRegistration,
  ExamAttempt,
  ExamAnswer,
  ExamPackageQuestion,
  Question,
  QuestionCategory,
  QuestionOption,
  ExamBatch,
  ExamPeriod,
  ExamResult,
  ExamResultCategory,
} = require('../models');
const { evaluatePassingGrade } = require('../utils/formationTracks');
const { createNotification } = require('./notificationService');

const WEIGHTED_CATEGORY_CODES = new Set(['TKP', 'MANAJERIAL', 'SOSIOKULTURAL', 'WAWANCARA']);

async function finalizeAndScoreAttempt({ attemptId, autoSubmitted = false, io = null, tx: externalTx = null }) {
  const tx = externalTx || (await sequelize.transaction());
  const manageTx = !externalTx;

  try {
    const attempt = await ExamAttempt.findByPk(attemptId, {
      transaction: tx,
      lock: tx.LOCK.UPDATE,
    });

    if (!attempt) {
      if (manageTx) await tx.rollback();
      throw new Error('ExamAttempt tidak ditemukan.');
    }

    // If already scored, return existing result idempotently
    const existingResult = await ExamResult.findOne({ where: { attempt_id: attempt.id }, transaction: tx });
    if (existingResult) {
      if (manageTx) await tx.commit();
      return existingResult;
    }

    const batch = await ExamBatch.findByPk(attempt.batch_id, {
      include: [{ model: ExamPeriod, as: 'period' }],
      transaction: tx,
    });
    const period = batch.period;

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
      transaction: tx,
    });

    const answers = await ExamAnswer.findAll({
      where: { attempt_id: attempt.id },
      transaction: tx,
    });
    const answerByQuestionId = Object.fromEntries(answers.map((a) => [a.question_id, a]));

    let twkScore = 0;
    let tiuScore = 0;
    let tkpScore = 0;
    let totalScore = 0;
    let correctCount = 0;
    let wrongCount = 0;
    let unansweredCount = 0;
    const answerUpdates = [];
    const catScoresMap = new Map();

    for (const pq of pkgQuestions) {
      const q = pq.question;
      const catCode = q.category.code;
      const catName = q.category.name || catCode;
      const isWeighted = WEIGHTED_CATEGORY_CODES.has(catCode);
      const ans = answerByQuestionId[q.id];

      if (!catScoresMap.has(catCode)) {
        catScoresMap.set(catCode, {
          category_code: catCode,
          category_name: catName,
          question_count: 0,
          score: 0,
          max_score: 0,
        });
      }
      const catStat = catScoresMap.get(catCode);
      catStat.question_count += 1;
      const qMaxWeight = isWeighted
        ? Math.max(4, ...q.options.map((o) => Number(o.weight || 0)))
        : 5;
      catStat.max_score += qMaxWeight;

      if (!ans || !ans.selected_option) {
        unansweredCount++;
        continue;
      }

      const selectedOptObj = q.options.find((o) => o.option_label === ans.selected_option);
      let awarded = 0;

      if (isWeighted) {
        awarded = selectedOptObj ? Number(selectedOptObj.weight || 0) : 0;
        if (catCode === 'TKP') tkpScore += awarded;
        if (awarded === qMaxWeight) correctCount++;
        else wrongCount++;
      } else {
        const isCorrect = selectedOptObj ? Boolean(selectedOptObj.is_correct) : false;
        awarded = isCorrect ? 5 : 0;
        if (catCode === 'TWK') twkScore += awarded;
        if (catCode === 'TIU') tiuScore += awarded;
        if (isCorrect) correctCount++;
        else wrongCount++;
      }

      catStat.score += awarded;
      totalScore += awarded;

      answerUpdates.push({
        id: ans.id,
        attempt_id: ans.attempt_id,
        question_id: ans.question_id,
        score_awarded: awarded,
      });
    }

    if (answerUpdates.length > 0) {
      await ExamAnswer.bulkCreate(answerUpdates, {
        updateOnDuplicate: ['score_awarded'],
        transaction: tx,
      });
    }

    const submittedAt = new Date();
    const completionSeconds = Math.max(
      1,
      Math.floor((submittedAt.getTime() - new Date(attempt.started_at).getTime()) / 1000)
    );

    const registration = await BatchRegistration.findByPk(attempt.registration_id, {
      attributes: ['id', 'formation_track'],
      transaction: tx,
    });

    let passedTwk = false;
    let passedTiu = false;
    let passedTkp = false;
    let passedAll = false;
    let pgThresholds = {};

    if (!period || period.exam_type === 'CPNS_SKD') {
      const pgEval = evaluatePassingGrade({
        twkScore,
        tiuScore,
        tkpScore,
        period,
        formationTrack: registration?.formation_track || 'UMUM',
      });
      passedTwk = pgEval.passedTwk;
      passedTiu = pgEval.passedTiu;
      passedTkp = pgEval.passedTkp;
      passedAll = pgEval.passedAll;
      pgThresholds = {
        TWK: pgEval.thresholds.twk,
        TIU: pgEval.thresholds.tiu,
        TKP: pgEval.thresholds.tkp,
      };
    } else {
      const cfgs = Array.isArray(period.category_configs_json) ? period.category_configs_json : [];
      cfgs.forEach((c) => {
        if (c?.code) pgThresholds[c.code] = Number(c.passing_grade || 0);
      });
      passedAll = Array.from(catScoresMap.values()).every(
        (c) => c.score >= (pgThresholds[c.category_code] ?? 0)
      );
    }

    const newStatus = attempt.is_flagged
      ? 'FLAGGED'
      : autoSubmitted
        ? 'AUTO_SUBMITTED'
        : 'SUBMITTED';

    await attempt.update(
      {
        status: newStatus,
        submitted_at: submittedAt,
        connection_status: 'ONLINE',
      },
      { transaction: tx }
    );

    const result = await ExamResult.create(
      {
        attempt_id: attempt.id,
        user_id: attempt.user_id,
        batch_id: attempt.batch_id,
        period_id: batch.period_id,
        twk_score: twkScore,
        tiu_score: tiuScore,
        tkp_score: tkpScore,
        total_score: totalScore,
        correct_count: correctCount,
        wrong_count: wrongCount,
        unanswered_count: unansweredCount,
        completion_seconds: completionSeconds,
        passed_twk: passedTwk,
        passed_tiu: passedTiu,
        passed_tkp: passedTkp,
        passed_all: passedAll,
      },
      { transaction: tx }
    );

    const categoryRows = Array.from(catScoresMap.values()).map((c) => {
      const pg = pgThresholds[c.category_code] ?? 0;
      return {
        result_id: result.id,
        category_code: c.category_code,
        category_name: c.category_name,
        question_count: c.question_count,
        score: c.score,
        max_score: c.max_score,
        passing_grade: pg,
        passed: c.score >= pg,
      };
    });
    if (categoryRows.length > 0) {
      await ExamResultCategory.bulkCreate(categoryRows, { transaction: tx });
    }

    if (manageTx) await tx.commit();

    createNotification({
      userId: attempt.user_id,
      title: 'Hasil Ujian CAT Tersedia',
      message: `${batch.name}: Total skor Anda ${totalScore}.`,
      type: passedAll ? 'SUCCESS' : 'INFO',
      linkUrl: `/exam/result/${attempt.id}`,
      io,
    }).catch(() => {});

    if (io) {
      io.to(`batch:${attempt.batch_id}`).emit('ranking:updated', {
        batchId: attempt.batch_id,
        periodId: batch.period_id,
      });
      io.to('admin').emit('exam:submitted', {
        attemptId: attempt.id,
        userId: attempt.user_id,
        batchId: attempt.batch_id,
        totalScore,
      });
    }

    return result;
  } catch (err) {
    if (manageTx && !tx.finished) await tx.rollback();
    throw err;
  }
}

module.exports = { finalizeAndScoreAttempt };
