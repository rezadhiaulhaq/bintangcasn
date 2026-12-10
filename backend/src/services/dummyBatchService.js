const crypto = require('crypto');
const { Op } = require('sequelize');
const {
  ExamBatch,
  ExamPeriod,
  BatchRegistration,
  ExamResult,
  DummyParticipant,
  BatchDummyEntry,
} = require('../models');
const { ensureMasterDummyParticipants } = require('../utils/dummyParticipants');
const { computeBatchWindow } = require('../utils/batchSchedule');

function computeBatchOccupancy(batch, realActiveCount) {
  const maxP = Math.max(1, Math.min(100, Number(batch?.max_participants || 100)));
  const realCnt = Math.max(0, Number(realActiveCount || 0));
  const dummySeats = Math.max(0, Math.min(maxP - realCnt, Number(batch?.dummy_seats || 0)));
  const totalOccupied = Math.min(maxP, realCnt + dummySeats);
  const isFull = totalOccupied >= maxP;
  return {
    maxParticipants: maxP,
    realActiveCount: realCnt,
    dummySeats,
    totalOccupied,
    isFull,
    registrationStatus:
      batch?.registration_status === 'CLOSED'
        ? 'CLOSED'
        : isFull
          ? 'FULL'
          : 'OPEN',
  };
}

async function countRealActiveRegistrations(batchId, tx = null) {
  return BatchRegistration.count({
    where: {
      batch_id: batchId,
      status: { [Op.in]: ['RESERVED', 'WAITING_VERIFICATION', 'APPROVED'] },
    },
    transaction: tx || undefined,
  });
}

async function syncBatchOccupancy(batch, tx = null) {
  if (!batch) return null;
  const realCount = await countRealActiveRegistrations(batch.id, tx);
  const occ = computeBatchOccupancy(batch, realCount);
  const updates = {
    registered_count: occ.totalOccupied,
  };
  if (occ.dummySeats !== Number(batch.dummy_seats || 0)) {
    updates.dummy_seats = occ.dummySeats;
  }
  if (batch.registration_status !== 'CLOSED' && batch.exam_status !== 'COMPLETED') {
    updates.registration_status = occ.isFull ? 'FULL' : 'OPEN';
  }
  await batch.update(updates, { transaction: tx || undefined });
  return occ;
}

function shuffleWithCrypto(items) {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = crypto.randomInt(0, i + 1);
    const tmp = arr[i];
    arr[i] = arr[j];
    arr[j] = tmp;
  }
  return arr;
}

function randomIntInclusive(min, max) {
  const lo = Math.ceil(min);
  const hi = Math.floor(max);
  if (hi <= lo) return lo;
  return crypto.randomInt(lo, hi + 1);
}

function generateVariedDummyScores({ period, maxDurationMinutes = 100, elapsedSeconds = null }) {
  const twkCount = Math.max(1, Number(period?.twk_count || 30));
  const tiuCount = Math.max(1, Number(period?.tiu_count || 35));
  const tkpCount = Math.max(1, Number(period?.tkp_count || 45));

  const pgTwk = Number(period?.passing_grade_twk ?? 65);
  const pgTiu = Number(period?.passing_grade_tiu ?? 80);
  const pgTkp = Number(period?.passing_grade_tkp ?? 166);

  const maxTwk = twkCount * 5;
  const maxTiu = tiuCount * 5;
  const minTkp = tkpCount;
  const maxTkp = tkpCount * 5;

  // 4 realistic score tiers so each batch ranking looks authentic and varied
  const roll = crypto.randomInt(0, 100);
  let twk;
  let tiu;
  let tkp;

  if (roll < 22) {
    // Upper passing tier (~22%)
    twk = Math.min(maxTwk, randomIntInclusive(Math.ceil(pgTwk / 5), Math.min(twkCount, Math.ceil((pgTwk + 55) / 5))) * 5);
    tiu = Math.min(maxTiu, randomIntInclusive(Math.ceil(pgTiu / 5), Math.min(tiuCount, Math.ceil((pgTiu + 65) / 5))) * 5);
    tkp = Math.min(maxTkp, randomIntInclusive(Math.max(minTkp, pgTkp), Math.min(maxTkp, pgTkp + 38)));
  } else if (roll < 58) {
    // Mid-high near threshold tier (~36%)
    twk = Math.min(maxTwk, randomIntInclusive(Math.max(5, Math.floor((pgTwk - 15) / 5)), Math.min(twkCount, Math.ceil((pgTwk + 30) / 5))) * 5);
    tiu = Math.min(maxTiu, randomIntInclusive(Math.max(5, Math.floor((pgTiu - 20) / 5)), Math.min(tiuCount, Math.ceil((pgTiu + 35) / 5))) * 5);
    tkp = Math.min(maxTkp, randomIntInclusive(Math.max(minTkp, pgTkp - 18), Math.min(maxTkp, pgTkp + 24)));
  } else if (roll < 86) {
    // Mid tier (~28%)
    twk = Math.min(maxTwk, randomIntInclusive(Math.max(4, Math.floor(twkCount * 0.25)), Math.max(8, Math.floor(twkCount * 0.65))) * 5);
    tiu = Math.min(maxTiu, randomIntInclusive(Math.max(4, Math.floor(tiuCount * 0.25)), Math.max(8, Math.floor(tiuCount * 0.65))) * 5);
    tkp = Math.min(maxTkp, randomIntInclusive(Math.max(minTkp, Math.floor(maxTkp * 0.58)), Math.min(maxTkp, Math.floor(maxTkp * 0.78))));
  } else {
    // Lower tier (~14%)
    twk = Math.min(maxTwk, randomIntInclusive(Math.max(2, Math.floor(twkCount * 0.15)), Math.max(5, Math.floor(twkCount * 0.45))) * 5);
    tiu = Math.min(maxTiu, randomIntInclusive(Math.max(2, Math.floor(tiuCount * 0.15)), Math.max(5, Math.floor(tiuCount * 0.45))) * 5);
    tkp = Math.min(maxTkp, randomIntInclusive(Math.max(minTkp, Math.floor(maxTkp * 0.45)), Math.min(maxTkp, Math.floor(maxTkp * 0.66))));
  }

  const total = twk + tiu + tkp;
  const passedAll = twk >= pgTwk && tiu >= pgTiu && tkp >= pgTkp;

  const maxSec = Math.max(120, Number(maxDurationMinutes || 100) * 60);
  const ceilingSec = elapsedSeconds !== null ? Math.min(maxSec, Math.max(60, Math.floor(elapsedSeconds))) : maxSec;
  const floorSec = Math.min(ceilingSec, Math.max(45, Math.floor(ceilingSec * 0.52)));
  const completionSeconds = randomIntInclusive(floorSec, ceilingSec);

  return {
    twk_score: twk,
    tiu_score: tiu,
    tkp_score: tkp,
    total_score: total,
    passed_all: passedAll,
    completion_seconds: completionSeconds,
  };
}

/**
 * Ensures the batch has a shuffled pool of references into the static 100-row dummy_participants table
 * and progressively marks entries as SUBMITTED during ONGOING (reaching full max_participants on COMPLETED).
 */
async function syncDummyProgressForBatch(batch, io = null) {
  if (!batch || Number(batch.dummy_seats || 0) <= 0) return { seededNow: 0, totalSubmitted: 0 };
  if (!['ONGOING', 'COMPLETED'].includes(batch.exam_status)) {
    return { seededNow: 0, totalSubmitted: 0 };
  }

  await ensureMasterDummyParticipants(DummyParticipant);

  let realCount = 0;
  if (batch.exam_status === 'COMPLETED') {
    realCount = await ExamResult.count({ where: { batch_id: batch.id } });
  } else {
    realCount = await BatchRegistration.count({
      where: {
        batch_id: batch.id,
        status: 'APPROVED',
      },
    });
  }

  const maxP = Math.max(1, Math.min(100, Number(batch.max_participants || 100)));
  const masterProfiles = await DummyParticipant.findAll({
    where: { is_active: true },
    order: [['slot_index', 'ASC']],
    limit: 100,
  });

  const targetDummyTotal = Math.max(
    0,
    Math.min(masterProfiles.length, maxP - realCount)
  );
  if (targetDummyTotal === 0) return { seededNow: 0, totalSubmitted: 0 };

  let existingEntries = await BatchDummyEntry.findAll({
    where: { batch_id: batch.id },
    order: [['display_order', 'ASC']],
  });

  // Create shuffled pool from existing static 100 dummy profiles if missing
  if (existingEntries.length < targetDummyTotal) {
    const usedParticipantIds = new Set(existingEntries.map((e) => e.dummy_participant_id));
    const availableProfiles = shuffleWithCrypto(
      masterProfiles.filter((p) => !usedParticipantIds.has(p.id))
    );
    const needed = targetDummyTotal - existingEntries.length;
    const toInsert = availableProfiles.slice(0, needed).map((profile, idx) => ({
      batch_id: batch.id,
      dummy_participant_id: profile.id,
      display_order: existingEntries.length + idx + 1,
      status: batch.exam_status === 'ONGOING' ? 'IN_PROGRESS' : 'WAITING',
    }));
    if (toInsert.length > 0) {
      await BatchDummyEntry.bulkCreate(toInsert, { ignoreDuplicates: true });
      existingEntries = await BatchDummyEntry.findAll({
        where: { batch_id: batch.id },
        order: [['display_order', 'ASC']],
      });
    }
  } else if (existingEntries.length > targetDummyTotal) {
    // If extra real participants were approved, trim unsubmitted dummy entries first
    const unsubmitted = existingEntries
      .filter((e) => e.status !== 'SUBMITTED')
      .slice(0, existingEntries.length - targetDummyTotal);
    if (unsubmitted.length > 0) {
      await BatchDummyEntry.destroy({
        where: { id: { [Op.in]: unsubmitted.map((u) => u.id) } },
      });
      existingEntries = await BatchDummyEntry.findAll({
        where: { batch_id: batch.id },
        order: [['display_order', 'ASC']],
      });
    }
  }

  const now = new Date();
  let desiredSubmittedCount = targetDummyTotal;
  let elapsedSeconds = Math.max(60, Number(batch.duration_minutes || 100) * 60);

  if (batch.exam_status === 'ONGOING' && batch.schedule_mode !== 'FLEXIBLE') {
    const { startDt, endDt, effectiveDurationMinutes } = computeBatchWindow(batch);
    const totalMs = Math.max(60 * 1000, endDt.getTime() - startDt.getTime());
    const elapsedMs = Math.max(0, now.getTime() - startDt.getTime());
    elapsedSeconds = Math.max(45, Math.floor(elapsedMs / 1000));
    const progress = Math.min(1, elapsedMs / totalMs);

    if (progress >= 0.94) {
      desiredSubmittedCount = targetDummyTotal;
    } else if (progress <= 0.03) {
      desiredSubmittedCount = Math.min(targetDummyTotal, Math.max(2, Math.floor(targetDummyTotal * 0.05)));
    } else {
      desiredSubmittedCount = Math.min(
        targetDummyTotal,
        Math.max(2, Math.floor(targetDummyTotal * Math.pow(progress / 0.94, 0.95)))
      );
    }

    // Move remaining waiting dummies to IN_PROGRESS while exam is ongoing
    const waitingIds = existingEntries.filter((e) => e.status === 'WAITING').map((e) => e.id);
    if (waitingIds.length > 0) {
      await BatchDummyEntry.update(
        { status: 'IN_PROGRESS' },
        { where: { id: { [Op.in]: waitingIds } } }
      );
    }
    elapsedSeconds = Math.min(elapsedSeconds, effectiveDurationMinutes * 60);
  }

  const alreadySubmitted = existingEntries.filter((e) => e.status === 'SUBMITTED');
  const pendingToSeed = existingEntries
    .filter((e) => e.status !== 'SUBMITTED')
    .slice(0, Math.max(0, desiredSubmittedCount - alreadySubmitted.length));

  if (pendingToSeed.length === 0) {
    return { seededNow: 0, totalSubmitted: alreadySubmitted.length };
  }

  const period = await ExamPeriod.findByPk(batch.period_id);
  for (const entry of pendingToSeed) {
    const scores = generateVariedDummyScores({
      period,
      maxDurationMinutes: batch.duration_minutes,
      elapsedSeconds: batch.exam_status === 'COMPLETED' ? null : elapsedSeconds,
    });
    await entry.update({
      ...scores,
      status: 'SUBMITTED',
      seeded_at: now,
    });
  }

  if (io) {
    io.to(`batch:${batch.id}`).emit('ranking:updated', {
      batchId: batch.id,
      seededCount: pendingToSeed.length,
    });
  }

  return {
    seededNow: pendingToSeed.length,
    totalSubmitted: alreadySubmitted.length + pendingToSeed.length,
  };
}

module.exports = {
  computeBatchOccupancy,
  countRealActiveRegistrations,
  syncBatchOccupancy,
  generateVariedDummyScores,
  syncDummyProgressForBatch,
};
