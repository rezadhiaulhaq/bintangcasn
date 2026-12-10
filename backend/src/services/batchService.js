const { Op } = require('sequelize');
const crypto = require('crypto');
const {
  sequelize,
  ExamBatch,
  ExamPeriod,
  BatchRegistration,
  Payment,
  SystemSetting,
  Voucher,
  Referral,
  User,
} = require('../models');
const env = require('../config/env');
const { logAudit } = require('../utils/auditLogger');
const { createNotification } = require('./notificationService');
const { sendWhatsApp } = require('./whatsappService');
const { sendPaymentConfirmedEmail } = require('../utils/mailer');
const {
  getBundleModuleConfig,
  getLandingPackagesConfig,
  normalizePackagePlan,
} = require('../utils/bundleModuleConfig');
const { computeBatchOccupancy } = require('./dummyBatchService');

function normalizeReferralCode(rawCode) {
  return String(rawCode || '')
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9_-]/g, '')
    .slice(0, 40);
}

async function resolveActiveReferral(rawCode, tx = null) {
  const cleanCode = normalizeReferralCode(rawCode);
  if (!cleanCode) return null;
  const opts = { where: { code: cleanCode, is_active: true } };
  if (tx) opts.transaction = tx;
  return Referral.findOne(opts);
}

async function evaluateVoucher(code, baseAmount, tx = null, lock = false) {
  const cleanCode = (code || '').trim().toUpperCase();
  if (!cleanCode) return null;

  const opts = { where: { code: cleanCode } };
  if (tx) opts.transaction = tx;
  if (lock && tx) opts.lock = tx.LOCK.UPDATE;

  const voucher = await Voucher.findOne(opts);
  if (!voucher || !voucher.is_active) {
    const err = new Error('Kode voucher tidak ditemukan atau tidak aktif.');
    err.statusCode = 400;
    throw err;
  }

  const today = new Date().toISOString().slice(0, 10);
  if (voucher.valid_from && today < voucher.valid_from) {
    const err = new Error('Kode voucher belum berlaku.');
    err.statusCode = 400;
    throw err;
  }
  if (voucher.valid_until && today > voucher.valid_until) {
    const err = new Error('Kode voucher sudah kedaluwarsa.');
    err.statusCode = 400;
    throw err;
  }
  if (voucher.max_uses !== null && voucher.used_count >= voucher.max_uses) {
    const err = new Error('Kuota penggunaan kode voucher telah habis.');
    err.statusCode = 400;
    throw err;
  }
  if (baseAmount < (voucher.min_purchase || 0)) {
    const err = new Error(`Minimal transaksi untuk voucher ini adalah Rp ${voucher.min_purchase}.`);
    err.statusCode = 400;
    throw err;
  }

  const rawDiscount =
    voucher.discount_type === 'PERCENT'
      ? Math.round((baseAmount * voucher.discount_value) / 100)
      : Number(voucher.discount_value || 0);
  const discountAmount = Math.min(baseAmount, Math.max(0, rawDiscount));
  const finalBaseAmount = Math.max(0, baseAmount - discountAmount);

  return { voucher, discountAmount, finalBaseAmount };
}

async function getSettingValue(key, fallback) {
  const row = await SystemSetting.findOne({ where: { setting_key: key } });
  return row ? row.setting_value : fallback;
}

const PAYMENT_AMOUNT_LOCK_NAME = 'bintangcasn_unique_payment_amount';

function queryConn(conn, sql, params = []) {
  return new Promise((resolve, reject) => {
    conn.query(sql, params, (err, rows) => {
      if (err) return reject(err);
      return resolve(rows);
    });
  });
}

async function acquirePaymentAmountLock() {
  const conn = await sequelize.connectionManager.getConnection({ type: 'write' });
  try {
    const rows = await queryConn(conn, 'SELECT GET_LOCK(?, 15) AS acquired', [PAYMENT_AMOUNT_LOCK_NAME]);
    if (!rows?.[0] || Number(rows[0].acquired) !== 1) {
      const err = new Error('Sistem pembayaran sedang sibuk, silakan coba beberapa saat lagi.');
      err.statusCode = 503;
      throw err;
    }
    return conn;
  } catch (err) {
    sequelize.connectionManager.releaseConnection(conn);
    throw err;
  }
}

async function releasePaymentAmountLock(conn) {
  if (!conn) return;
  try {
    await queryConn(conn, 'DO RELEASE_LOCK(?)', [PAYMENT_AMOUNT_LOCK_NAME]);
  } catch (_) {
    // Ignore release errors if connection already closed
  } finally {
    sequelize.connectionManager.releaseConnection(conn);
  }
}

async function generateUniquePaymentCode(netAmount, tx) {
  const activePayments = await Payment.findAll({
    where: {
      status: { [Op.in]: ['PENDING', 'WAITING_VERIFICATION'] },
      total_amount: {
        [Op.between]: [netAmount + 1, netAmount + 999],
      },
    },
    attributes: ['unique_code', 'total_amount'],
    transaction: tx,
  });

  const usedAmounts = new Set(activePayments.map((p) => Number(p.total_amount)));
  const candidates = [];
  for (let i = 101; i <= 999; i++) {
    if (!usedAmounts.has(netAmount + i)) candidates.push(i);
  }
  if (candidates.length === 0) {
    for (let i = 1; i <= 100; i++) {
      if (!usedAmounts.has(netAmount + i)) candidates.push(i);
    }
  }
  if (candidates.length === 0) {
    const err = new Error('Kode unik transaksi sedang penuh, silakan coba beberapa saat lagi.');
    err.statusCode = 503;
    throw err;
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
        const occ = computeBatchOccupancy(batch, activeCount);
        await batch.update(
          {
            registered_count: occ.totalOccupied,
            registration_status: occ.isFull ? 'FULL' : 'OPEN',
          },
          { transaction: tx }
        );
        if (io) {
          io.emit('batch:updated', {
            batchId: batch.id,
            registered_count: occ.totalOccupied,
            max_participants: batch.max_participants,
            registration_status: occ.isFull ? 'FULL' : 'OPEN',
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
      exam_status: 'SCHEDULED',
    },
    order: [['batch_number', 'ASC']],
  });
  if (nextSameDay) return nextSameDay;

  return ExamBatch.findOne({
    where: {
      exam_date: { [Op.gt]: currentBatch.exam_date },
      registration_status: 'OPEN',
      exam_status: 'SCHEDULED',
    },
    order: [
      ['exam_date', 'ASC'],
      ['batch_number', 'ASC'],
    ],
  });
}

async function resolvePlanBaseAmount(batch, period, packagePlan, defaultPrice) {
  const isFreeBatch = Boolean(batch.is_free || period?.is_free);
  if (isFreeBatch) return 0;

  const cleanPlan = normalizePackagePlan(packagePlan);
  const batchBase = batch.price ?? period?.price ?? defaultPrice;
  if (cleanPlan !== 'MODUL_SERTIFIKAT') {
    return batchBase;
  }

  const packages = await getLandingPackagesConfig();
  const bundlePkg = packages.find((p) => String(p.key || '').toUpperCase() === 'MODUL_SERTIFIKAT');
  const bundlePrice = bundlePkg && Number(bundlePkg.price) > 0 ? Number(bundlePkg.price) : Math.max(batchBase, 30000);
  return bundlePrice;
}

async function registerForBatch({
  userId,
  batchId,
  formationTrack = 'UMUM',
  packagePlan = 'REGULER',
  voucherCode = null,
  referralCode = null,
  io = null,
  ipAddress = null,
}) {
  const allowedTracks = ['UMUM', 'CUMLAUDE', 'DISABILITAS_PAPUA'];
  const cleanTrack = allowedTracks.includes(formationTrack) ? formationTrack : 'UMUM';
  const cleanPlan = normalizePackagePlan(packagePlan);

  // Pre-fetch settings outside the row lock to minimize lock hold duration
  const expiryMinutes = parseInt(await getSettingValue('reservation_expiry_minutes', String(env.reservationExpiryMinutes)), 10) || 30;
  const defaultPrice = parseInt(await getSettingValue('tryout_price', String(env.defaultTryoutPrice)), 10) || 25000;

  const tx = await sequelize.transaction();
  let paymentLockConn = null;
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

    if (batch.exam_status === 'CANCELLED' || batch.exam_status === 'COMPLETED' || batch.registration_status === 'CLOSED') {
      await tx.rollback();
      const err = new Error('Batch ini sudah tidak menerima pendaftaran.');
      err.statusCode = 400;
      throw err;
    }

    const isTestingBatch =
      batch.schedule_mode === 'FLEXIBLE' &&
      String(batch.name || '').toLowerCase().includes('testing');
    if (batch.schedule_mode !== 'FLEXIBLE' && !isTestingBatch && batch.exam_date && batch.start_time) {
      const startDt = new Date(`${batch.exam_date}T${batch.start_time}+07:00`);
      if (new Date() >= startDt) {
        await tx.rollback();
        const err = new Error('Pendaftaran ditutup karena waktu mulai ujian untuk batch ini sudah lewat.');
        err.statusCode = 400;
        throw err;
      }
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
      const msg =
        existingReg.status === 'WAITING_VERIFICATION'
          ? 'Anda sudah terdaftar pada batch ini dan sedang menunggu verifikasi pembayaran.'
          : existingReg.status === 'RESERVED'
            ? 'Anda sudah terdaftar pada batch ini dan sedang menunggu pembayaran.'
            : 'Anda sudah terdaftar pada batch ini.';
      const err = new Error(msg);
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

    const occBefore = computeBatchOccupancy(batch, activeCount);
    if (occBefore.isFull || batch.registration_status === 'CLOSED') {
      await batch.update(
        {
          registered_count: occBefore.totalOccupied,
          registration_status: occBefore.isFull ? 'FULL' : batch.registration_status,
        },
        { transaction: tx }
      );
      await tx.commit();
    await releasePaymentAmountLock(paymentLockConn);
    paymentLockConn = null;

      const suggested = await findSuggestedBatch(batch);
      const err = new Error('Maaf, kuota batch ini sudah penuh (100/100 peserta).');
      err.statusCode = 409;
      err.suggestedBatch = suggested;
      throw err;
    }

    const period = await ExamPeriod.findByPk(batch.period_id, { transaction: tx });
    const isFreeBatch = Boolean(batch.is_free || period?.is_free);
    const baseAmount = await resolvePlanBaseAmount(batch, period, cleanPlan, defaultPrice);

    let voucherResult = null;
    if (!isFreeBatch && voucherCode && voucherCode.trim()) {
      voucherResult = await evaluateVoucher(voucherCode, baseAmount, tx, true);
      await voucherResult.voucher.update(
        { used_count: voucherResult.voucher.used_count + 1 },
        { transaction: tx }
      );
    }

    let candidateReferralCode = normalizeReferralCode(referralCode);
    if (!candidateReferralCode) {
      const refUser = await User.findByPk(userId, { attributes: ['referred_by_code'], transaction: tx });
      candidateReferralCode = normalizeReferralCode(refUser?.referred_by_code);
    }
    const activeReferral = candidateReferralCode
      ? await resolveActiveReferral(candidateReferralCode, tx)
      : null;

    const discountAmount = voucherResult ? voucherResult.discountAmount : 0;
    const netAmount = Math.max(0, baseAmount - discountAmount);
    const isAutoApproved = netAmount === 0;

    const reservedUntil = new Date(Date.now() + expiryMinutes * 60 * 1000);
    const regCode = `REG-${Date.now().toString(36).toUpperCase()}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
    const participantToken = `TK-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;

    const registration = await BatchRegistration.create(
      {
        user_id: userId,
        batch_id: batchId,
        registration_code: regCode,
        participant_token: participantToken,
        status: isAutoApproved ? 'APPROVED' : 'RESERVED',
        formation_track: cleanTrack,
        package_plan: cleanPlan,
        reserved_until: reservedUntil,
      },
      { transaction: tx }
    );

    if (!isAutoApproved) {
      paymentLockConn = await acquirePaymentAmountLock();
    }
    const uniqueCode = isAutoApproved ? 0 : await generateUniquePaymentCode(netAmount, tx);
    const totalAmount = isAutoApproved ? 0 : netAmount + uniqueCode;
    const txCode = `TRX-${new Date().toISOString().slice(0, 10).replace(/-/g, '')}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;

    const payment = await Payment.create(
      {
        registration_id: registration.id,
        user_id: userId,
        batch_id: batchId,
        transaction_code: txCode,
        base_amount: baseAmount,
        discount_amount: discountAmount,
        voucher_id: voucherResult?.voucher?.id || null,
        voucher_code: voucherResult?.voucher?.code || null,
        referral_id: activeReferral?.id || null,
        referral_code: activeReferral?.code || candidateReferralCode || null,
        unique_code: uniqueCode,
        total_amount: totalAmount,
        package_plan: cleanPlan,
        status: isAutoApproved ? 'PAID' : 'PENDING',
        paid_at: isAutoApproved ? new Date() : null,
        expires_at: reservedUntil,
      },
      { transaction: tx }
    );

    const occAfter = computeBatchOccupancy(batch, activeCount + 1);
    const newCount = occAfter.totalOccupied;
    const newStatus = occAfter.isFull ? 'FULL' : 'OPEN';
    await batch.update({ registered_count: newCount, registration_status: newStatus }, { transaction: tx });

    await tx.commit();
    await releasePaymentAmountLock(paymentLockConn);
    paymentLockConn = null;

    // Non-blocking audit log & notification after releasing row lock
    logAudit({
      userId,
      action: 'BATCH_REGISTER',
      entityType: 'BatchRegistration',
      entityId: registration.id,
      details: {
        batchId,
        transactionCode: txCode,
        totalAmount,
        formationTrack: cleanTrack,
        packagePlan: cleanPlan,
        voucherCode: voucherResult?.voucher?.code || null,
      },
      ipAddress,
    }).catch(() => {});

    if (isAutoApproved) {
      createNotification({
        userId,
        title: 'Pendaftaran Tryout Aktif',
        message: `${batch.name} (${batch.exam_date}) langsung aktif (${isFreeBatch ? 'Tryout Gratis' : 'Voucher 100%'}).`,
        type: 'SUCCESS',
        linkUrl: '/dashboard',
        io,
      }).catch(() => {});
    }

    User.findByPk(userId, { attributes: ['id', 'full_name', 'email', 'whatsapp'] })
      .then(async (u) => {
        if (!u) return;
        if (isAutoApproved && u.email) {
          const moduleAccess = cleanPlan === 'MODUL_SERTIFIKAT' ? await getBundleModuleConfig() : null;
          sendPaymentConfirmedEmail(u, payment, batch, registration, moduleAccess).catch((e) =>
            console.error('Auto-approved invoice email error:', e.message)
          );
        }
        if (u.whatsapp) {
          const msg = isAutoApproved
            ? `Halo ${u.full_name}, pendaftaran ${batch.name} (${batch.exam_date}) sudah AKTIF. Anda bisa langsung masuk ruang ujian sesuai jadwal.`
            : `Halo ${u.full_name}, slot ${batch.name} (${batch.exam_date}) berhasil direservasi. Total transfer: Rp ${totalAmount.toLocaleString('id-ID')} (${txCode}).`;
          await sendWhatsApp({ to: u.whatsapp, message: msg });
        }
      })
      .catch(() => {});

    if (io) {
      io.emit('batch:updated', {
        batchId: batch.id,
        registered_count: newCount,
        max_participants: batch.max_participants,
        registration_status: newStatus,
      });
      io.to('admin').emit('payment:created', {
        paymentId: payment.id,
        transaction_code: payment.transaction_code,
        total_amount: payment.total_amount,
        status: payment.status,
      });
    }

    return { registration, payment, batch, autoApproved: isAutoApproved };
  } catch (err) {
    if (!tx.finished) await tx.rollback();
    throw err;
  } finally {
    await releasePaymentAmountLock(paymentLockConn);
  }
}

module.exports = {
  releaseExpiredReservations,
  registerForBatch,
  resolvePlanBaseAmount,
  findSuggestedBatch,
  evaluateVoucher,
  normalizeReferralCode,
  resolveActiveReferral,
};
