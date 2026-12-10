const { Op } = require('sequelize');
const { ExamAttempt, ExamBatch, BatchRegistration, User } = require('../models');
const { releaseExpiredReservations } = require('../services/batchService');
const { finalizeAndScoreAttempt } = require('../services/scoringService');
const { createNotificationsBulk } = require('../services/notificationService');
const { sendWhatsApp } = require('../services/whatsappService');
const { sendExamTokenEmail } = require('../utils/mailer');
const { checkNewInboxMail } = require('../services/mailService');
const { computeBatchWindow } = require('../utils/batchSchedule');
const { syncDummyProgressForBatch } = require('../services/dummyBatchService');

function startBackgroundJobs(io) {
  let isRunning = false;
  let lastMailPollAt = 0;

  const interval = setInterval(async () => {
    if (isRunning) return;
    isRunning = true;
    try {
      await releaseExpiredReservations(io);

      const now = new Date();

      // 1. Auto-transition SCHEDULED -> ONGOING and ONGOING/SCHEDULED -> COMPLETED when batch window ends
      const activeBatches = await ExamBatch.findAll({
        where: { exam_status: { [Op.in]: ['SCHEDULED', 'ONGOING'] } },
      });

      const endedBatchIds = [];
      for (const batch of activeBatches) {
        if (batch.schedule_mode === 'FLEXIBLE') {
          if (batch.exam_status === 'ONGOING' && Number(batch.dummy_seats || 0) > 0) {
            await syncDummyProgressForBatch(batch, io);
          }
          continue;
        }
        const { startDt, endDt } = computeBatchWindow(batch);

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
          await batch.update({ exam_status: 'ONGOING', registration_status: 'CLOSED' });
          if (Number(batch.dummy_seats || 0) > 0) {
            await syncDummyProgressForBatch(batch, io);
          }
          if (io) {
            io.emit('batch:updated', {
              batchId: batch.id,
              exam_status: 'ONGOING',
              registration_status: 'CLOSED',
            });
          }
        } else if (batch.exam_status === 'ONGOING') {
          if (Number(batch.dummy_seats || 0) > 0) {
            await syncDummyProgressForBatch(batch, io);
          }
        } else if (
          batch.exam_status === 'SCHEDULED' &&
          !batch.reminder_sent &&
          startDt.getTime() - now.getTime() > 0 &&
          startDt.getTime() - now.getTime() <= 15 * 60 * 1000
        ) {
          await batch.update({ reminder_sent: true });
          const approvedRegs = await BatchRegistration.findAll({
            where: { batch_id: batch.id, status: 'APPROVED' },
            attributes: ['user_id', 'registration_code', 'participant_token'],
            include: [{ model: User, as: 'user', attributes: ['full_name', 'email', 'whatsapp'] }],
          });
          if (approvedRegs.length > 0) {
            const minsLeft = Math.max(1, Math.ceil((startDt.getTime() - now.getTime()) / 60000));
            await createNotificationsBulk(
              approvedRegs.map((r) => ({
                userId: r.user_id,
                title: `Pengingat Ujian: ${batch.name}`,
                message: `Sesi tryout Anda akan dimulai dalam ${minsLeft} menit (${batch.start_time.slice(0, 5)} WIB). Pastikan koneksi stabil.`,
                type: 'WARNING',
                linkUrl: '/dashboard',
              })),
              { io }
            );
            approvedRegs.forEach((r) => {
              if (r.user?.email) {
                sendExamTokenEmail(r.user, batch, r).catch(() => {});
              }
              if (r.user?.whatsapp) {
                sendWhatsApp({
                  to: r.user.whatsapp,
                  message: `Pengingat Tryout CASN: Halo ${r.user.full_name}, ${batch.name} dimulai dalam ${minsLeft} menit (${batch.start_time.slice(0, 5)} WIB). Token Peserta: ${r.participant_token || '-'} | Kode Akses: ${batch.access_code || '-'}.`,
                }).catch(() => {});
              }
            });
          }
        }
      }

      // 2. Mark stale IN_PROGRESS participants as OFFLINE when heartbeat > 45s old
      const staleThreshold = new Date(now.getTime() - 45 * 1000);
      await ExamAttempt.update(
        { connection_status: 'OFFLINE' },
        {
          where: {
            status: 'IN_PROGRESS',
            connection_status: 'ONLINE',
            last_heartbeat_at: { [Op.lt]: staleThreshold },
          },
        }
      );

      // 3. Auto-submit any IN_PROGRESS attempts whose server_end_at passed OR whose batch has ended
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

      if (endedBatchIds.length > 0) {
        const completedDummyBatches = await ExamBatch.findAll({
          where: { id: { [Op.in]: endedBatchIds }, dummy_seats: { [Op.gt]: 0 } },
        });
        for (const cb of completedDummyBatches) {
          await syncDummyProgressForBatch(cb, io);
        }
      }

      if (io && Date.now() - lastMailPollAt >= 60 * 1000) {
        lastMailPollAt = Date.now();
        checkNewInboxMail(io).catch(() => {});
      }
    } catch (err) {
      console.error('Background job error:', err.message);
    } finally {
      isRunning = false;
    }
  }, 15 * 1000);

  return interval;
}

module.exports = { startBackgroundJobs };
