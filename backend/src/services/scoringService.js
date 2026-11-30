const {
  sequelize,
  ExamAttempt,
  ExamAnswer,
  ExamPackageQuestion,
  Question,
  QuestionCategory,
  QuestionOption,
  ExamBatch,
  ExamPeriod,
  ExamResult,
} = require('../models');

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
    let correctCount = 0;
    let wrongCount = 0;
    let unansweredCount = 0;

    for (const pq of pkgQuestions) {
      const q = pq.question;
      const catCode = q.category.code;
      const ans = answerByQuestionId[q.id];

      if (!ans || !ans.selected_option) {
        unansweredCount++;
        continue;
      }

      const selectedOptObj = q.options.find((o) => o.option_label === ans.selected_option);
      let awarded = 0;

      if (catCode === 'TKP') {
        awarded = selectedOptObj ? Number(selectedOptObj.weight || 0) : 0;
        tkpScore += awarded;
        if (awarded === 5) correctCount++;
        else wrongCount++;
      } else {
        const isCorrect = selectedOptObj ? Boolean(selectedOptObj.is_correct) : false;
        awarded = isCorrect ? 5 : 0;
        if (catCode === 'TWK') twkScore += awarded;
        if (catCode === 'TIU') tiuScore += awarded;
        if (isCorrect) correctCount++;
        else wrongCount++;
      }

      await ans.update({ score_awarded: awarded }, { transaction: tx });
    }

    const totalScore = twkScore + tiuScore + tkpScore;
    const submittedAt = new Date();
    const completionSeconds = Math.max(
      1,
      Math.floor((submittedAt.getTime() - new Date(attempt.started_at).getTime()) / 1000)
    );

    const passedTwk = twkScore >= (period?.passing_grade_twk ?? 65);
    const passedTiu = tiuScore >= (period?.passing_grade_tiu ?? 80);
    const passedTkp = tkpScore >= (period?.passing_grade_tkp ?? 166);
    const passedAll = passedTwk && passedTiu && passedTkp;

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

    if (manageTx) await tx.commit();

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
