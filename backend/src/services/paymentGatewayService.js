const crypto = require('crypto');
const { Op } = require('sequelize');
const {
  sequelize,
  Payment,
  BatchRegistration,
  ExamBatch,
  PaymentVerification,
  SystemSetting,
  User,
} = require('../models');
const { sendPaymentConfirmedEmail, sendAdminPaymentNotificationEmail } = require('../utils/mailer');
const { getBundleModuleConfig } = require('../utils/bundleModuleConfig');
const { logAudit } = require('../utils/auditLogger');
const { createNotification } = require('./notificationService');
const { sendWhatsApp } = require('./whatsappService');
const { computeBatchOccupancy } = require('./dummyBatchService');

async function getGatewayConfig() {
  const keys = [
    'payment_gateway_enabled',
    'payment_gateway_provider',
    'payment_gateway_server_key',
    'payment_gateway_webhook_secret',
  ];
  const rows = await SystemSetting.findAll({ where: { setting_key: keys } });
  const map = Object.fromEntries(rows.map((r) => [r.setting_key, r.setting_value]));
  return {
    enabled: map.payment_gateway_enabled !== 'false',
    provider: map.payment_gateway_provider || 'SANDBOX_SIMULATOR',
    serverKey: map.payment_gateway_server_key || process.env.PAYMENT_GATEWAY_SERVER_KEY || '',
    webhookSecret: map.payment_gateway_webhook_secret || process.env.PAYMENT_GATEWAY_WEBHOOK_SECRET || 'dev_gateway_webhook_secret',
  };
}

function timingSafeMatch(expected, actual) {
  if (!expected || !actual) return false;
  const a = Buffer.from(String(expected));
  const b = Buffer.from(String(actual));
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

function verifyWebhookSignature(provider, req, cfg) {
  const cleanProvider = String(provider || cfg.provider).toUpperCase();
  if (cleanProvider === 'MIDTRANS') {
    const { order_id, status_code, gross_amount, signature_key } = req.body || {};
    const expected = crypto
      .createHash('sha512')
      .update(`${order_id}${status_code}${gross_amount}${cfg.serverKey || cfg.webhookSecret}`)
      .digest('hex');
    return timingSafeMatch(expected, signature_key);
  }
  if (cleanProvider === 'TRIPAY') {
    const sig = req.headers['x-callback-signature'];
    const raw = JSON.stringify(req.body || {});
    const expected = crypto.createHmac('sha256', cfg.serverKey || cfg.webhookSecret).update(raw).digest('hex');
    return timingSafeMatch(expected, sig);
  }
  if (cleanProvider === 'XENDIT') {
    return timingSafeMatch(cfg.webhookSecret, req.headers['x-callback-token']);
  }
  // SANDBOX_SIMULATOR
  const sig = req.headers['x-gateway-signature'];
  const payloadStr = `${req.body?.transaction_code || ''}:${req.body?.status || ''}`;
  const expected = crypto.createHmac('sha256', cfg.webhookSecret).update(payloadStr).digest('hex');
  return timingSafeMatch(expected, sig);
}

async function createGatewayCheckout({ payment, user, batch, method = 'GATEWAY_QRIS' }) {
  const cfg = await getGatewayConfig();
  if (!cfg.enabled) {
    const err = new Error('Payment Gateway otomatis sedang dinonaktifkan.');
    err.statusCode = 400;
    throw err;
  }

  const cleanMethod = ['GATEWAY_QRIS', 'GATEWAY_VA', 'GATEWAY_EWALLET'].includes(method) ? method : 'GATEWAY_QRIS';
  const ref = `PG-${cfg.provider.slice(0, 4)}-${Date.now().toString(36).toUpperCase()}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;

  let checkoutUrl = null;
  let vaNumber = null;
  let raw = { provider: cfg.provider, method: cleanMethod, created_at: new Date().toISOString() };

  // External Midtrans Snap call only when configured with live/sandbox server key
  if (cfg.provider === 'MIDTRANS' && cfg.serverKey) {
    const isProd = cfg.serverKey.startsWith('Mid-server-') && !cfg.serverKey.startsWith('SB-');
    const endpoint = isProd
      ? 'https://app.midtrans.com/snap/v1/transactions'
      : 'https://app.sandbox.midtrans.com/snap/v1/transactions';
    const auth = Buffer.from(`${cfg.serverKey}:`).toString('base64');
    const resp = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
        Authorization: `Basic ${auth}`,
      },
      body: JSON.stringify({
        transaction_details: { order_id: payment.transaction_code, gross_amount: payment.total_amount },
        customer_details: { first_name: user?.full_name, email: user?.email, phone: user?.whatsapp },
        item_details: [{ id: batch?.id, price: payment.total_amount, quantity: 1, name: batch?.name || 'Tryout CASN' }],
      }),
    });
    const json = await resp.json();
    if (!resp.ok) {
      const err = new Error(json.error_messages?.[0] || 'Gagal membuat transaksi Midtrans.');
      err.statusCode = 502;
      throw err;
    }
    checkoutUrl = json.redirect_url;
    raw = json;
  } else {
    // SANDBOX_SIMULATOR or fallback virtual invoice
    if (cleanMethod === 'GATEWAY_VA') {
      vaNumber = `8808${String(payment.total_amount).slice(-4)}${Math.floor(100000 + Math.random() * 899999)}`;
    }
    raw = {
      ...raw,
      va_number: vaNumber,
      qris_string: `00020101021226590014ID.CO.BINTANGCASN.WWW0215${payment.transaction_code}5405${payment.total_amount}6304ABCD`,
      amount: payment.total_amount,
    };
  }

  await payment.update({
    payment_method: cleanMethod,
    gateway_provider: cfg.provider,
    gateway_reference: ref,
    gateway_checkout_url: checkoutUrl,
    gateway_raw_json: raw,
  });

  return {
    provider: cfg.provider,
    method: cleanMethod,
    gateway_reference: ref,
    checkout_url: checkoutUrl,
    va_number: vaNumber,
    amount: payment.total_amount,
    simulator: cfg.provider === 'SANDBOX_SIMULATOR',
  };
}

async function settleGatewayPayment({ transactionCode, status = 'PAID', rawPayload = null, io = null, ipAddress = null }) {
  const tx = await sequelize.transaction();
  try {
    const payment = await Payment.findOne({
      where: {
        [Op.or]: [{ transaction_code: transactionCode }, { gateway_reference: transactionCode }],
      },
      include: [
        { model: User, as: 'user' },
        { model: ExamBatch, as: 'batch' },
      ],
      transaction: tx,
      lock: tx.LOCK.UPDATE,
    });

    if (!payment) {
      await tx.rollback();
      const err = new Error('Transaksi pembayaran tidak ditemukan.');
      err.statusCode = 404;
      throw err;
    }

    if (payment.status === 'PAID') {
      await tx.commit();
      return { alreadyPaid: true, payment };
    }

    if (!['PAID', 'SETTLEMENT', 'CAPTURE'].includes(String(status).toUpperCase())) {
      await tx.commit();
      return { ignored: true, status, payment };
    }

    await payment.update(
      {
        status: 'PAID',
        paid_at: new Date(),
        gateway_raw_json: rawPayload || payment.gateway_raw_json,
      },
      { transaction: tx }
    );

    await BatchRegistration.update(
      { status: 'APPROVED' },
      { where: { id: payment.registration_id }, transaction: tx }
    );

    await PaymentVerification.create(
      {
        payment_id: payment.id,
        admin_id: payment.user_id, // automated gateway settlement
        decision: 'APPROVED',
        notes: `Settlement otomatis via ${payment.gateway_provider || 'GATEWAY'} (${payment.gateway_reference || payment.transaction_code})`,
      },
      { transaction: tx }
    );

    const batch = await ExamBatch.findByPk(payment.batch_id, { transaction: tx, lock: tx.LOCK.UPDATE });
    if (batch) {
      const activeCount = await BatchRegistration.count({
        where: { batch_id: batch.id, status: { [Op.in]: ['RESERVED', 'WAITING_VERIFICATION', 'APPROVED'] } },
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
      userId: payment.user_id,
      action: 'PAYMENT_GATEWAY_SETTLED',
      entityType: 'Payment',
      entityId: payment.id,
      details: { transaction_code: payment.transaction_code, provider: payment.gateway_provider },
      ipAddress,
      transaction: tx,
    });

    await tx.commit();

    if (payment.user && payment.batch) {
      const reg = await BatchRegistration.findByPk(payment.registration_id);
      const isBundle = reg?.package_plan === 'MODUL_SERTIFIKAT' || payment.package_plan === 'MODUL_SERTIFIKAT';
      const moduleAccess = isBundle ? await getBundleModuleConfig() : null;
      sendPaymentConfirmedEmail(payment.user, payment, payment.batch, reg, moduleAccess).catch(() => {});
      sendAdminPaymentNotificationEmail({
        user: payment.user,
        payment,
        batch: payment.batch,
        registration: reg,
        source: 'GATEWAY_SETTLED',
      }).catch((mailErr) => {
        console.error('Admin gateway payment email notification failed:', mailErr.message);
      });
      sendWhatsApp({
        to: payment.user.whatsapp,
        message: `Halo ${payment.user.full_name}, pembayaran ${payment.transaction_code} (${payment.batch.name}) telah TERKONFIRMASI OTOMATIS. No. Peserta: ${reg?.registration_code || '-'} | Token Peserta: ${reg?.participant_token || '-'} | Kode Akses Batch: ${payment.batch.access_code || '-'}.`,
      }).catch(() => {});
    }

    createNotification({
      userId: payment.user_id,
      title: 'Pembayaran Otomatis Berhasil',
      message: `Pembayaran ${payment.transaction_code} terkonfirmasi otomatis. Pendaftaran batch Anda sudah aktif.`,
      type: 'SUCCESS',
      linkUrl: '/dashboard',
      io,
    }).catch(() => {});

    if (io) {
      io.to(`user:${payment.user_id}`).emit('payment:status_changed', { paymentId: payment.id, status: 'PAID' });
      if (batch) {
        io.emit('batch:updated', {
          batchId: batch.id,
          registered_count: batch.registered_count,
          max_participants: batch.max_participants,
          registration_status: batch.registration_status,
        });
      }
    }

    return { settled: true, payment };
  } catch (err) {
    if (!tx.finished) await tx.rollback();
    throw err;
  }
}

module.exports = {
  getGatewayConfig,
  verifyWebhookSignature,
  createGatewayCheckout,
  settleGatewayPayment,
};
