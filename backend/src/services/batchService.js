const { Op } = require('sequelize');
const crypto = require('crypto');
const {
  sequelize,
  ExamBatch,
  ExamPeriod,
  BatchRegistration,
  Payment,
  SystemSetting,
} = require('../models');
const env = require('../config/env');
const { logAudit } = require('../utils/auditLogger');

async function getSettingValue(key, fallback) {
  const row = await SystemSetting.findOne({ where: { setting_key: key } });
  return row ? row.setting_value : fallback;
}

async function generateUniquePaymentCode(baseAmount, tx) {
  const activePayments = await Payment.findAll({
    where: {
      status: { [Op.in]: ['PENDING', 'WAITING_VERIFICATION'] },
      base_amount: baseAmount,
    },
    attributes: ['unique_code'],
    transaction: tx,
  });

  const usedCodes = new Set(activePayments.map((p) => p.unique_code));
  const candidates = [];
  for (let i = 101; i <= 999; i++) {
    if (!usedCodes.has(i)) candidates.push(i);
  }
  if (candidates.length === 0) {
    for (let i = 1; i <= 100; i++) {
      if (!usedCodes.has(i)) candidates.push(i);
    }
  }
  if (candidates.length === 0) {
    throw new Error('Kode unik transaksi sedang penuh, silakan coba beberapa saat lagi.');
  }
  const idx = crypto.randomInt(0, candidates.length);
  return candidates[idx];
}

async function releaseExpiredReservations(io = null) {
  const tx = await sequelize.transaction();
  try {
    const now = new Date();
    const expiredRegs = await BatchRegistration.findAll({
      where: {
        status: 'RESERVED',
        reserved_until: { [Op.lt]: now },
      },
      transaction: tx,
      lock: tx.LOCK.UPDATE,
    });

    if (expiredRegs.length === 0) {
      await tx.commit();
      return 0;
    }

    const batchIdsToUpdate = new Set();
    for (const reg of expiredRegs) {
      await reg.update({ status: 'EXPIRED' }, { transaction: tx });
      await Payment.update(
        { status: 'EXPIRED' },
        { where: { registration_id: reg.id, status: 'PENDING' }, transaction: tx }
      );
      batchIdsToUpdate.add(reg.batch_id);
    }

    for (const batchId of batchIdsToUpdate) {
      const batch = await ExamBatch.findByPk(batchId, { transaction: tx, lock: tx.LOCK.UPDATE });
      if (batch) {
        const activeCount = await BatchRegistration.count({
          where: {
            batch_id: batchId,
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
        if (io) {
          io.emit('batch:updated', {
            batchId: batch.id,
            registered_count: activeCount,
            max_participants: batch.max_participants,
            registration_status: activeCount >= batch.max_participants ? 'FULL' : 'OPEN',
          });
        }
      }
    }

    await tx.commit();
    return expiredRegs.length;
  } catch (err) {
    await tx.rollback();
    console.error('releaseExpiredReservations error:', err);
    return 0;
  }
}

async function findSuggestedBatch(currentBatch) {
  const nextSameDay = await ExamBatch.findOne({
    where: {
      exam_date: currentBatch.exam_date,
      batch_number: { [Op.gt]: currentBatch.batch_number },
      registration_status: 'OPEN',
    },
    order: [['batch_number', 'ASC']],
  });
  if (nextSameDay) return nextSameDay;

  return ExamBatch.findOne({
    where: {
      exam_date: { [Op.gt]: currentBatch.exam_date },
      registration_status: 'OPEN',
    },
    order: [
      ['exam_date', 'ASC'],
      ['batch_number', 'ASC'],
    ],
  });
}

async function registerForBatch({ userId, batchId, io = null, ipAddress = null }) {
  // Pre-fetch settings outside the row lock to minimize lock hold duration
  const expiryMinutes = parseInt(await getSettingValue('reservation_expiry_minutes', String(env.reservationExpiryMinutes)), 10) || 30;
  const defaultPrice = parseInt(await getSettingValue('tryout_price', String(env.defaultTryoutPrice)), 10) || 25000;

  const tx = await sequelize.transaction();
  try {
    const batch = await ExamBatch.findByPk(batchId, {
      transaction: tx,
      lock: tx.LOCK.UPDATE,
    });

    if (!batch) {
      await tx.rollback();
      const err = new Error('Batch tidak ditemukan.');
      err.statusCode = 404;
      throw err;
    }

    if (batch.exam_status === 'CANCELLED' || batch.exam_status === 'COMPLETED') {
      await tx.rollback();
      const err = new Error('Batch ini sudah tidak menerima pendaftaran.');
      err.statusCode = 400;
      throw err;
    }

    // Check existing active registration for same user & batch
    const existingReg = await BatchRegistration.findOne({
      where: {
        user_id: userId,
        batch_id: batchId,
        status: { [Op.in]: ['RESERVED', 'WAITING_VERIFICATION', 'APPROVED'] },
      },
      transaction: tx,
    });

    if (existingReg) {
      await tx.rollback();
      const err = new Error('Anda sudah terdaftar pada batch ini.');
      err.statusCode = 409;
      throw err;
    }

    // Recompute active count under row lock to prevent double booking
    const activeCount = await BatchRegistration.count({
      where: {
        batch_id: batchId,
        status: { [Op.in]: ['RESERVED', 'WAITING_VERIFICATION', 'APPROVED'] },
      },
      transaction: tx,
    });

    if (activeCount >= batch.max_participants || batch.registration_status === 'CLOSED') {
      await batch.update(
        { registered_count: activeCount, registration_status: activeCount >= batch.max_participants ? 'FULL' : batch.registration_status },
        { transaction: tx }
      );
      await tx.commit();

      const suggested = await findSuggestedBatch(batch);
      const err = new Error('Maaf, kuota batch ini sudah penuh (100/100 peserta).');
      err.statusCode = 409;
      err.suggestedBatch = suggested;
      throw err;
    }

    const period = await ExamPeriod.findByPk(batch.period_id, { transaction: tx });
    const baseAmount = batch.price || period?.price || defaultPrice;

    const reservedUntil = new Date(Date.now() + expiryMinutes * 60 * 1000);
    const regCode = `REG-${Date.now().toString(36).toUpperCase()}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;

    const registration = await BatchRegistration.create(
      {
        user_id: userId,
        batch_id: batchId,
        registration_code: regCode,
        status: 'RESERVED',
        reserved_until: reservedUntil,
      },
      { transaction: tx }
    );

    const uniqueCode = await generateUniquePaymentCode(baseAmount, tx);
    const totalAmount = baseAmount + uniqueCode;
    const txCode = `TRX-${new Date().toISOString().slice(0, 10).replace(/-/g, '')}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;

    const payment = await Payment.create(
      {
        registration_id: registration.id,
        user_id: userId,
        batch_id: batchId,
        transaction_code: txCode,
        base_amount: baseAmount,
        unique_code: uniqueCode,
        total_amount: totalAmount,
        status: 'PENDING',
        expires_at: reservedUntil,
      },
      { transaction: tx }
    );

    const newCount = activeCount + 1;
    const newStatus = newCount >= batch.max_participants ? 'FULL' : 'OPEN';
    await batch.update({ registered_count: newCount, registration_status: newStatus }, { transaction: tx });

    await tx.commit();

    // Non-blocking audit log after releasing row lock
    logAudit({
      userId,
      action: 'BATCH_REGISTER',
      entityType: 'BatchRegistration',
      entityId: registration.id,
      details: { batchId, transactionCode: txCode, totalAmount },
      ipAddress,
    }).catch(() => {});

    if (io) {
      io.emit('batch:updated', {
        batchId: batch.id,
        registered_count: newCount,
        max_participants: batch.max_participants,
        registration_status: newStatus,
      });
    }

    return { registration, payment, batch };
  } catch (err) {
    if (!tx.finished) await tx.rollback();
    throw err;
  }
}

module.exports = {
  releaseExpiredReservations,
  registerForBatch,
  findSuggestedBatch,
};
