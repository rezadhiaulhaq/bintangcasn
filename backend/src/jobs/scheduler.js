const { Op } = require('sequelize');
const { ExamAttempt, ExamBatch } = require('../models');
const { releaseExpiredReservations } = require('../services/batchService');
const { finalizeAndScoreAttempt } = require('../services/scoringService');

function getBatchTimes(batch) {
  const startDt = new Date(`${batch.exam_date}T${batch.start_time}+07:00`);
  const endByDuration = new Date(startDt.getTime() + batch.duration_minutes * 60 * 1000);
  const endByClock = new Date(`${batch.exam_date}T${batch.end_time}+07:00`);
  const endDt = endByClock > startDt ? endByClock : endByDuration;
  return { startDt, endDt };
}

function startBackgroundJobs(io) {
  const interval = setInterval(async () => {
    try {
      await releaseExpiredReservations(io);

      const now = new Date();

      // 1. Auto-transition SCHEDULED -> ONGOING and ONGOING/SCHEDULED -> COMPLETED when batch window ends
      const activeBatches = await ExamBatch.findAll({
        where: { exam_status: { [Op.in]: ['SCHEDULED', 'ONGOING'] } },
      });

      const endedBatchIds = [];
      for (const batch of activeBatches) {
        const { startDt, endDt } = getBatchTimes(batch);
        if (now >= endDt) {
          await batch.update({ exam_status: 'COMPLETED', registration_status: 'CLOSED' });
          endedBatchIds.push(batch.id);
          if (io) {
            io.emit('batch:updated', {
              batchId: batch.id,
              exam_status: 'COMPLETED',
              registration_status: 'CLOSED',
            });
          }
        } else if (batch.exam_status === 'SCHEDULED' && now >= startDt && now < endDt) {
          await batch.update({ exam_status: 'ONGOING' });
          if (io) {
            io.emit('batch:updated', {
              batchId: batch.id,
              exam_status: 'ONGOING',
            });
          }
        }
      }

      // 2. Auto-submit any IN_PROGRESS attempts whose server_end_at passed OR whose batch has ended
      const attemptWhere = {
        status: 'IN_PROGRESS',
        [Op.or]: [
          { server_end_at: { [Op.lt]: now } },
          ...(endedBatchIds.length > 0 ? [{ batch_id: { [Op.in]: endedBatchIds } }] : []),
        ],
      };

      const expiredAttempts = await ExamAttempt.findAll({
        where: attemptWhere,
        limit: 100,
      });

      for (const attempt of expiredAttempts) {
        await finalizeAndScoreAttempt({ attemptId: attempt.id, autoSubmitted: true, io });
        if (io) {
          io.to(`user:${attempt.user_id}`).emit('exam:auto_submitted', { attemptId: attempt.id });
        }
      }
    } catch (err) {
      console.error('Background job error:', err.message);
    }
  }, 15 * 1000);

  return interval;
}

module.exports = { startBackgroundJobs };
