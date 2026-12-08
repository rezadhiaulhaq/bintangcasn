const nodemailer = require('nodemailer');
const env = require('../config/env');
const { SystemSetting } = require('../models');
const { isSafeHttpsUrl, getPackagePlanLabel, normalizePackagePlan } = require('./bundleModuleConfig');

let transporter = null;
let transporterSignature = '';

function resetTransporter() {
  transporter = null;
  transporterSignature = '';
}

async function getEffectiveSmtpConfig() {
  const rows = await SystemSetting.findAll({
    where: {
      setting_key: [
        'smtp_host',
        'smtp_port',
        'smtp_user',
        'smtp_pass',
        'smtp_from',
        'imap_host',
        'imap_port',
        'imap_user',
        'imap_pass',
      ],
    },
  }).catch(() => []);
  const map = {};
  rows.forEach((r) => {
    map[r.setting_key] = r.setting_value;
  });

  const host = (map.smtp_host || env.smtp.host || 'smtp.hostinger.com').trim();
  const port = parseInt(map.smtp_port || env.smtp.port, 10) || 465;
  const user = (map.smtp_user || env.smtp.user || '').trim();
  const pass = map.smtp_pass || env.smtp.pass || '';
  const from = (map.smtp_from || (user ? `Bintang CASN <${user}>` : env.smtp.from)).trim();

  const imapHost = (map.imap_host || env.imap.host || 'imap.hostinger.com').trim();
  const imapPort = parseInt(map.imap_port || env.imap.port, 10) || 993;
  const imapUser = (map.imap_user || user || env.imap.user || '').trim();
  const imapPass = map.imap_pass || pass || env.imap.pass || '';

  return { host, port, user, pass, from, imapHost, imapPort, imapUser, imapPass };
}

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function formatIdr(amount) {
  return `Rp${Number(amount || 0).toLocaleString('id-ID')}`;
}

async function getTransporter() {
  const cfg = await getEffectiveSmtpConfig();
  const sig = `${cfg.host}|${cfg.port}|${cfg.user}|${cfg.pass ? '1' : '0'}`;
  if (transporter && transporterSignature === sig) {
    return { mailer: transporter, cfg };
  }

  if (cfg.user && cfg.pass) {
    transporter = nodemailer.createTransport({
      host: cfg.host,
      port: cfg.port,
      secure: cfg.port === 465,
      auth: {
        user: cfg.user,
        pass: cfg.pass,
      },
    });
  } else {
    // Development fallback: JSON transport so it never crashes when SMTP is unconfigured
    transporter = nodemailer.createTransport({ jsonTransport: true });
  }
  transporterSignature = sig;
  return { mailer: transporter, cfg };
}

async function verifySmtpConnection() {
  const cfg = await getEffectiveSmtpConfig();
  if (!cfg.user || !cfg.pass) {
    return { configured: false, ok: false, message: 'Email & Password SMTP Hostinger belum diisi (bisa diisi langsung di menu Modul & Link GDrive atau .env).' };
  }
  const { mailer } = await getTransporter();
  await mailer.verify();
  return { configured: true, ok: true, from: cfg.from, host: cfg.host, port: cfg.port, user: cfg.user };
}

function wrapEmailTemplate(title, bodyHtml, supportEmailRaw = 'support@bintangcasn.com') {
  const supportEmail = escapeHtml(supportEmailRaw || 'support@bintangcasn.com');
  return `
    <div style="font-family: 'Segoe UI', Arial, sans-serif; background:#f4f7fb; padding:32px 16px;">
      <div style="max-width:620px; margin:0 auto; background:#ffffff; border-radius:14px; overflow:hidden; border:1px solid #e2e8f0; box-shadow:0 6px 24px rgba(14,98,223,0.08);">
        <div style="background:linear-gradient(135deg, #0E62DF 0%, #14285F 100%); padding:24px 32px; color:#ffffff; border-bottom:3px solid #FBB534;">
          <h1 style="margin:0; font-size:20px; font-weight:800; letter-spacing:-0.01em;">Bintang Tryout CASN</h1>
          <p style="margin:4px 0 0; font-size:12px; color:#DBEAFE;">Simulasi CAT SKD CPNS &amp; PPPK Terstandar</p>
        </div>
        <div style="padding:28px 32px; color:#1e293b; line-height:1.65; font-size:14px;">
          <h2 style="margin-top:0; font-size:18px; color:#0f172a;">${title}</h2>
          ${bodyHtml}
        </div>
        <div style="background:#f8fafc; padding:16px 32px; font-size:12px; color:#64748b; border-top:1px solid #e2e8f0;">
          Email ini dikirim oleh <strong>Bintang CASN</strong> (${supportEmail}). Jika butuh bantuan, silakan balas email ini.
        </div>
      </div>
    </div>
  `;
}

function formatIcsUtc(date) {
  return date.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z');
}

function escapeIcsText(str) {
  return String(str ?? '')
    .replace(/\\/g, '\\\\')
    .replace(/\r?\n/g, '\\n')
    .replace(/,/g, '\\,')
    .replace(/;/g, '\\;');
}

function buildBatchCalendarInvite({ user, batch, registration, organizerEmail = 'support@bintangcasn.com' }) {
  const dateStr = String(batch?.exam_date || '').slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return null;

  const isFlexible = batch?.schedule_mode === 'FLEXIBLE';
  const rawStart = String(batch?.start_time || '').slice(0, 5);
  const rawEnd = String(batch?.end_time || '').slice(0, 5);
  const startHm = /^\d{2}:\d{2}$/.test(rawStart) && !(isFlexible && rawStart === '00:00') ? rawStart : '09:00';

  const startDate = new Date(`${dateStr}T${startHm}:00+07:00`);
  if (Number.isNaN(startDate.getTime())) return null;

  const durationMins = Math.max(30, Number(batch?.duration_minutes || 100));
  let endDate = /^\d{2}:\d{2}$/.test(rawEnd) && !isFlexible
    ? new Date(`${dateStr}T${rawEnd}:00+07:00`)
    : new Date(startDate.getTime() + durationMins * 60 * 1000);

  if (Number.isNaN(endDate.getTime()) || endDate.getTime() <= startDate.getTime()) {
    endDate = new Date(startDate.getTime() + durationMins * 60 * 1000);
  }

  const startUtc = formatIcsUtc(startDate);
  const endUtc = formatIcsUtc(endDate);
  const nowUtc = formatIcsUtc(new Date());
  const dashboardUrl = `${env.appUrl}/dashboard`;
  const title = `Tryout CAT CPNS: ${batch?.name || 'Bintang CASN'}`;
  const descriptionLines = [
    `Jadwal Tryout CAT SKD CPNS - Bintang CASN`,
    `Batch: ${batch?.name || '-'}`,
    isFlexible ? `Mode: Fleksibel (${dateStr}, durasi ${durationMins} menit)` : `Waktu: ${dateStr}, ${startHm}–${rawEnd || startHm} WIB`,
    `Nomor Peserta: ${registration?.registration_code || '-'}`,
    `Token Peserta: ${registration?.participant_token || '-'}`,
    `Kode Akses Batch: ${batch?.access_code || '-'}`,
    `Masuk ke Dashboard: ${dashboardUrl}`,
  ];
  const descriptionText = descriptionLines.join('\n');
  const uid = `tryout-${batch?.id || 'batch'}-${registration?.id || user?.id || Date.now()}@bintangcasn.com`;

  const icsContent = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Bintang CASN//Tryout CAT Scheduler//ID',
    'CALSCALE:GREGORIAN',
    'METHOD:REQUEST',
    'BEGIN:VEVENT',
    `UID:${uid}`,
    `DTSTAMP:${nowUtc}`,
    `DTSTART:${startUtc}`,
    `DTEND:${endUtc}`,
    `SUMMARY:${escapeIcsText(title)}`,
    `DESCRIPTION:${escapeIcsText(descriptionText)}`,
    `LOCATION:${escapeIcsText(`Online CAT - ${dashboardUrl}`)}`,
    `URL:${dashboardUrl}`,
    `ORGANIZER;CN=Bintang CASN:mailto:${organizerEmail}`,
    `ATTENDEE;CN=${escapeIcsText(user?.full_name || user?.email || 'Peserta')};RSVP=TRUE;PARTSTAT=NEEDS-ACTION:mailto:${user?.email}`,
    'STATUS:CONFIRMED',
    'SEQUENCE:0',
    'BEGIN:VALARM',
    'TRIGGER:-PT1H',
    'ACTION:DISPLAY',
    'DESCRIPTION:Pengingat: Tryout CAT Bintang CASN dimulai dalam 1 jam',
    'END:VALARM',
    'BEGIN:VALARM',
    'TRIGGER:-PT15M',
    'ACTION:DISPLAY',
    'DESCRIPTION:Pengingat: Tryout CAT Bintang CASN dimulai dalam 15 menit',
    'END:VALARM',
    'END:VEVENT',
    'END:VCALENDAR',
  ].join('\r\n');

  const gcalParams = new URLSearchParams({
    action: 'TEMPLATE',
    text: title,
    dates: `${startUtc}/${endUtc}`,
    details: descriptionText,
    location: `Online CAT - ${dashboardUrl}`,
    ctz: 'Asia/Jakarta',
  });

  return {
    googleCalendarUrl: `https://calendar.google.com/calendar/render?${gcalParams.toString()}`,
    icalEvent: {
      filename: `jadwal-tryout-${String(batch?.name || 'bintang-casn').toLowerCase().replace(/[^a-z0-9]+/g, '-')}.ics`,
      method: 'REQUEST',
      content: icsContent,
    },
  };
}

async function sendMail({ to, subject, title, bodyHtml, icalEvent = null }) {
  const { mailer, cfg } = await getTransporter();
  const html = wrapEmailTemplate(title, bodyHtml, cfg.user || 'support@bintangcasn.com');
  const info = await mailer.sendMail({
    from: cfg.from,
    replyTo: cfg.user || 'support@bintangcasn.com',
    to,
    subject,
    html,
    ...(icalEvent ? { icalEvent } : {}),
  });

  if (env.nodeEnv !== 'production' && !cfg.user) {
    console.log(`[MAIL DEV] To: ${to} | Subject: ${subject}`);
  }
  return info;
}

async function sendRegistrationOtpEmail(email, fullName, otpCode) {
  if (env.nodeEnv !== 'production' && !env.smtp.user) {
    console.log(`[MAIL DEV] Registration OTP for ${email}: ${otpCode}`);
  }
  return sendMail({
    to: email,
    subject: 'Kode OTP Pendaftaran - Bintang Tryout CASN',
    title: `Halo, ${escapeHtml(fullName || 'Calon Peserta')}`,
    bodyHtml: `
      <p>Gunakan kode OTP berikut untuk memverifikasi alamat email Anda dan melanjutkan pendaftaran di <strong>Bintang Tryout CASN</strong>:</p>
      <div style="margin:24px 0; text-align:center;">
        <div style="display:inline-block; padding:14px 28px; border-radius:12px; background:#EFF6FF; border:1px solid #BFDBFE; font-family:monospace; font-size:28px; font-weight:800; letter-spacing:8px; color:#1D4ED8;">
          ${escapeHtml(otpCode)}
        </div>
      </div>
      <p style="font-size:13px; color:#475569;">Kode OTP ini berlaku selama <strong>10 menit</strong>. Jangan bagikan kode ini kepada siapa pun.</p>
      <p style="font-size:12px; color:#64748b;">Jika Anda tidak merasa melakukan pendaftaran, silakan abaikan email ini.</p>
    `,
  });
}

async function sendVerificationEmail(user, token) {
  const verifyUrl = `${env.appUrl}/verify-email?token=${encodeURIComponent(token)}`;
  if (env.nodeEnv !== 'production' && !env.smtp.user) {
    console.log(`[MAIL DEV] Verify URL: ${verifyUrl}`);
  }
  return sendMail({
    to: user.email,
    subject: 'Verifikasi Email - Bintang Tryout CASN',
    title: `Halo, ${escapeHtml(user.full_name)}`,
    bodyHtml: `
      <p>Terima kasih telah mendaftar di <strong>Bintang Tryout CASN</strong>.</p>
      <p>Silakan klik tombol di bawah ini untuk memverifikasi alamat email Anda (berlaku 24 jam):</p>
      <p style="margin:24px 0;">
        <a href="${verifyUrl}" style="background:#0E62DF; color:#fff; padding:12px 24px; border-radius:8px; text-decoration:none; font-weight:700; display:inline-block;">Verifikasi Email Sekarang</a>
      </p>
      <p style="font-size:12px; color:#64748b;">Atau salin tautan berikut: <br/>${escapeHtml(verifyUrl)}</p>
    `,
  });
}

async function sendPasswordResetEmail(user, token) {
  const resetUrl = `${env.appUrl}/reset-password?token=${encodeURIComponent(token)}`;
  return sendMail({
    to: user.email,
    subject: 'Reset Password - Bintang Tryout CASN',
    title: 'Permintaan Reset Password',
    bodyHtml: `
      <p>Halo <strong>${escapeHtml(user.full_name)}</strong>, kami menerima permintaan untuk mengatur ulang password akun Anda.</p>
      <p style="margin:24px 0;">
        <a href="${resetUrl}" style="background:#14285F; color:#fff; padding:12px 24px; border-radius:8px; text-decoration:none; font-weight:700; display:inline-block;">Atur Ulang Password</a>
      </p>
      <p style="font-size:12px; color:#64748b;">Tautan ini berlaku selama 1 jam. Abaikan jika Anda tidak merasa meminta reset password.</p>
    `,
  });
}

async function sendPaymentConfirmedEmail(user, payment, batch, registration = null, moduleAccess = null) {
  const planKey = normalizePackagePlan(registration?.package_plan || payment?.package_plan);
  const planLabel = getPackagePlanLabel(planKey);
  const invoiceNo = `INV-${payment.transaction_code}`;
  const paidDateStr = new Date(payment.paid_at || Date.now()).toLocaleString('id-ID', {
    dateStyle: 'long',
    timeStyle: 'short',
    timeZone: 'Asia/Jakarta',
  });
  const dashboardUrl = `${env.appUrl}/dashboard`;
  const startTime = String(batch.start_time || '').slice(0, 5);
  const endTime = String(batch.end_time || '').slice(0, 5);

  const hasValidBundleGdrive =
    planKey === 'MODUL_SERTIFIKAT' &&
    moduleAccess &&
    moduleAccess.is_active !== false &&
    isSafeHttpsUrl(moduleAccess.gdrive_url);

  const gdriveSectionHtml = hasValidBundleGdrive
    ? `
      <div style="margin:20px 0; padding:18px 20px; background:#eff6ff; border:1px solid #bfdbfe; border-left:4px solid #0E62DF; border-radius:10px;">
        <p style="margin:0 0 6px; font-size:12px; font-weight:700; color:#0E62DF; text-transform:uppercase; letter-spacing:0.04em;">
          Akses Eksklusif Paket Bundle
        </p>
        <p style="margin:0 0 8px; font-size:15px; font-weight:700; color:#0f172a;">
          ${escapeHtml(moduleAccess.title || 'Modul Materi & Bank Soal SKD')}
        </p>
        ${moduleAccess.notes ? `<p style="margin:0 0 14px; font-size:13px; color:#334155;">${escapeHtml(moduleAccess.notes)}</p>` : ''}
        <a href="${escapeHtml(moduleAccess.gdrive_url)}" style="background:#0E62DF; color:#ffffff; padding:11px 20px; border-radius:8px; text-decoration:none; font-weight:700; font-size:13px; display:inline-block;">
          Buka Modul di Google Drive
        </a>
        <p style="margin:10px 0 0; font-size:11px; color:#64748b; word-break:break-all;">
          Tautan langsung: ${escapeHtml(moduleAccess.gdrive_url)}
        </p>
      </div>
    `
    : '';

  const calendarInvite = buildBatchCalendarInvite({ user, batch, registration });

  return sendMail({
    to: user.email,
    subject: `Invoice ${invoiceNo} & Akses Tryout - Bintang CASN`,
    title: 'Invoice Pembayaran & Akses Tryout Anda',
    icalEvent: calendarInvite?.icalEvent || null,
    bodyHtml: `
      <p>Halo <strong>${escapeHtml(user.full_name)}</strong>,</p>
      <p>Pembayaran Anda telah kami terima dan berstatus <strong style="color:#047857;">LUNAS</strong>. Berikut adalah rincian invoice dan kredensial akses simulasi CAT Anda:</p>

      <div style="margin:18px 0; padding:16px 20px; background:#f8fafc; border:1px solid #e2e8f0; border-radius:10px;">
        <p style="margin:0 0 10px; font-size:12px; font-weight:700; color:#475569; text-transform:uppercase; letter-spacing:0.04em;">
          Rincian Invoice (${escapeHtml(invoiceNo)})
        </p>
        <table style="width:100%; border-collapse:collapse; font-size:13px;">
          <tr><td style="padding:5px 0; color:#64748b;">Tanggal Bayar</td><td style="text-align:right; font-weight:600; color:#0f172a;">${escapeHtml(paidDateStr)} WIB</td></tr>
          <tr><td style="padding:5px 0; color:#64748b;">Paket Dipilih</td><td style="text-align:right; font-weight:700; color:#0E62DF;">${escapeHtml(planLabel)}</td></tr>
          <tr><td style="padding:5px 0; color:#64748b;">Batch Jadwal</td><td style="text-align:right; font-weight:600; color:#0f172a;">${escapeHtml(batch.name)} (${escapeHtml(batch.exam_date)}, ${escapeHtml(startTime)}–${escapeHtml(endTime)} WIB)</td></tr>
          <tr><td style="padding:5px 0; color:#64748b;">Harga Dasar</td><td style="text-align:right;">${formatIdr(payment.base_amount)}</td></tr>
          ${Number(payment.discount_amount) > 0 ? `<tr><td style="padding:5px 0; color:#64748b;">Diskon Voucher (${escapeHtml(payment.voucher_code || '')})</td><td style="text-align:right; color:#047857;">-${formatIdr(payment.discount_amount)}</td></tr>` : ''}
          ${Number(payment.unique_code) > 0 ? `<tr><td style="padding:5px 0; color:#64748b;">Kode Unik</td><td style="text-align:right;">+${formatIdr(payment.unique_code)}</td></tr>` : ''}
          <tr style="border-top:1px solid #cbd5e1;"><td style="padding:10px 0 2px; font-weight:700; color:#0f172a;">Total Dibayar</td><td style="padding:10px 0 2px; text-align:right; font-weight:800; font-size:15px; color:#047857;">${formatIdr(payment.total_amount)}</td></tr>
        </table>
      </div>

      <div style="margin:18px 0; padding:16px 20px; background:#ffffff; border:1px solid #cbd5e1; border-radius:10px;">
        <p style="margin:0 0 10px; font-size:12px; font-weight:700; color:#475569; text-transform:uppercase; letter-spacing:0.04em;">
          Kredensial &amp; Akses Ruang Ujian
        </p>
        <table style="width:100%; border-collapse:collapse; font-size:13px;">
          <tr><td style="padding:5px 0; color:#64748b;">Email Login Akun</td><td style="text-align:right; font-weight:600; color:#0f172a;">${escapeHtml(user.email)}</td></tr>
          <tr><td style="padding:5px 0; color:#64748b;">Nomor Peserta</td><td style="text-align:right; font-weight:700; font-family:monospace;">${escapeHtml(registration?.registration_code || '-')}</td></tr>
          <tr><td style="padding:5px 0; color:#64748b;">Token Peserta</td><td style="text-align:right; font-weight:800; color:#0E62DF; font-family:monospace; font-size:14px;">${escapeHtml(registration?.participant_token || '-')}</td></tr>
          <tr><td style="padding:5px 0; color:#64748b;">Kode Akses Batch</td><td style="text-align:right; font-weight:800; color:#0f766e; font-family:monospace; font-size:14px;">${escapeHtml(batch.access_code || '-')}</td></tr>
        </table>
        <p style="margin:10px 0 0; font-size:12px; color:#64748b;">
          Gunakan email dan password yang Anda daftarkan untuk login ke dashboard, lalu masukkan Token Peserta &amp; Kode Akses Batch saat ujian dimulai.
        </p>
      </div>

      ${gdriveSectionHtml}

      <p style="margin:22px 0 6px;">
        <a href="${escapeHtml(dashboardUrl)}" style="background:#14285F; color:#ffffff; padding:12px 22px; border-radius:8px; text-decoration:none; font-weight:700; display:inline-block; margin-right:8px; margin-bottom:8px;">
          Buka Dashboard Peserta
        </a>
        ${calendarInvite?.googleCalendarUrl ? `<a href="${escapeHtml(calendarInvite.googleCalendarUrl)}" style="background:#0E62DF; color:#ffffff; padding:12px 22px; border-radius:8px; text-decoration:none; font-weight:700; display:inline-block; margin-bottom:8px;">Simpan ke Google Calendar</a>` : ''}
      </p>
      ${calendarInvite ? `<p style="margin:6px 0 0; font-size:12px; color:#64748b;">Undangan kalender (<code>.ics</code>) juga terlampir di email ini sebagai pengingat otomatis 1 jam &amp; 15 menit sebelum jadwal tryout dimulai.</p>` : ''}
    `,
  });
}

const DEFAULT_ADMIN_PAYMENT_EMAILS = ['binmochone1@gmail.com', 'erde.zeraze@gmail.com'];

async function getAdminNotificationEmails() {
  try {
    const row = await SystemSetting.findOne({ where: { setting_key: 'admin_notification_emails' } });
    const raw = String(row?.setting_value || '').trim();
    if (raw) {
      const parsed = raw
        .split(/[,;\s]+/)
        .map((item) => item.trim())
        .filter((item) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(item));
      if (parsed.length > 0) return parsed;
    }
  } catch {
    // fallback to default list
  }
  return DEFAULT_ADMIN_PAYMENT_EMAILS;
}

async function sendAdminPaymentNotificationEmail({
  user,
  payment,
  batch,
  registration = null,
  source = 'PROOF_UPLOAD',
}) {
  if (!payment) return null;
  const recipients = await getAdminNotificationEmails();
  if (!recipients || recipients.length === 0) return null;

  const isGateway = source === 'GATEWAY_SETTLED';
  const planKey = normalizePackagePlan(registration?.package_plan || payment?.package_plan);
  const planLabel = getPackagePlanLabel(planKey);
  const adminPaymentsUrl = `${env.appUrl}/admin/payments`;
  const submittedStr = new Date().toLocaleString('id-ID', {
    dateStyle: 'long',
    timeStyle: 'short',
    timeZone: 'Asia/Jakarta',
  });
  const totalStr = formatIdr(payment.total_amount);
  const customerName = escapeHtml(user?.full_name || 'Peserta');
  const customerEmail = escapeHtml(user?.email || '-');
  const customerWa = escapeHtml(user?.whatsapp || '-');
  const batchName = escapeHtml(batch?.name || '-');
  const txCode = escapeHtml(payment.transaction_code || '-');
  const notes = payment.payer_notes ? escapeHtml(payment.payer_notes) : '-';

  const subject = isGateway
    ? `[Pembayaran Lunas] ${payment.transaction_code} (${totalStr}) - ${user?.full_name || 'Peserta'}`
    : `[Perlu Cek Dashboard] Konfirmasi Pembayaran ${payment.transaction_code} (${totalStr})`;

  const heading = isGateway
    ? 'Pembayaran Otomatis Terkonfirmasi'
    : 'Ada Konfirmasi Pembayaran Baru dari Customer';

  const introText = isGateway
    ? `Pembayaran dari <strong>${customerName}</strong> telah terkonfirmasi otomatis melalui payment gateway.`
    : `Customer atas nama <strong>${customerName}</strong> baru saja mengunggah bukti / mengonfirmasi pembayaran dan menunggu verifikasi admin di dashboard.`;

  const statusBadge = isGateway
    ? '<span style="display:inline-block;padding:3px 10px;border-radius:999px;background:#d1fae5;color:#065f46;font-weight:700;font-size:12px;">PAID (Otomatis)</span>'
    : '<span style="display:inline-block;padding:3px 10px;border-radius:999px;background:#fef3c7;color:#92400e;font-weight:700;font-size:12px;">MENUNGGU VERIFIKASI ADMIN</span>';

  return sendMail({
    to: recipients.join(', '),
    subject,
    title: heading,
    bodyHtml: `
      <p>${introText}</p>
      <div style="margin:18px 0; padding:16px 20px; background:#f8fafc; border:1px solid #e2e8f0; border-radius:10px;">
        <p style="margin:0 0 10px; font-size:12px; font-weight:700; color:#475569; text-transform:uppercase; letter-spacing:0.04em;">
          Detail Pembayaran Customer
        </p>
        <table style="width:100%; border-collapse:collapse; font-size:13px;">
          <tr><td style="padding:5px 0; color:#64748b;">Status</td><td style="text-align:right;">${statusBadge}</td></tr>
          <tr><td style="padding:5px 0; color:#64748b;">Kode Transaksi</td><td style="text-align:right; font-weight:700; font-family:monospace;">${txCode}</td></tr>
          <tr><td style="padding:5px 0; color:#64748b;">Nama Customer</td><td style="text-align:right; font-weight:600; color:#0f172a;">${customerName}</td></tr>
          <tr><td style="padding:5px 0; color:#64748b;">Email Customer</td><td style="text-align:right;">${customerEmail}</td></tr>
          <tr><td style="padding:5px 0; color:#64748b;">No. WhatsApp</td><td style="text-align:right;">${customerWa}</td></tr>
          <tr><td style="padding:5px 0; color:#64748b;">Paket</td><td style="text-align:right; font-weight:700; color:#0E62DF;">${escapeHtml(planLabel)}</td></tr>
          <tr><td style="padding:5px 0; color:#64748b;">Batch</td><td style="text-align:right;">${batchName}</td></tr>
          <tr><td style="padding:5px 0; color:#64748b;">Catatan Pembayar</td><td style="text-align:right;">${notes}</td></tr>
          <tr><td style="padding:5px 0; color:#64748b;">Waktu</td><td style="text-align:right;">${escapeHtml(submittedStr)} WIB</td></tr>
          <tr style="border-top:1px solid #cbd5e1;"><td style="padding:10px 0 2px; font-weight:700; color:#0f172a;">Total Pembayaran</td><td style="padding:10px 0 2px; text-align:right; font-weight:800; font-size:15px; color:#047857;">${escapeHtml(totalStr)}</td></tr>
        </table>
      </div>

      <p style="margin:22px 0 6px;">
        <a href="${escapeHtml(adminPaymentsUrl)}" style="background:#0E62DF; color:#ffffff; padding:12px 22px; border-radius:8px; text-decoration:none; font-weight:700; display:inline-block;">
          Cek &amp; Verifikasi di Dashboard Admin
        </a>
      </p>
      <p style="font-size:12px; color:#64748b;">
        Tautan dashboard: ${escapeHtml(adminPaymentsUrl)}
      </p>
    `,
  });
}

async function sendExamTokenEmail(user, batch, registration) {
  const startTime = String(batch.start_time || '').slice(0, 5);
  const endTime = String(batch.end_time || '').slice(0, 5);
  const dashboardUrl = `${env.appUrl}/dashboard`;
  const calendarInvite = buildBatchCalendarInvite({ user, batch, registration });

  return sendMail({
    to: user.email,
    subject: `Token & Kode Akses Ujian (${batch.name}) - Bintang CASN`,
    title: 'Kredensial Ruang Ujian CAT Anda',
    icalEvent: calendarInvite?.icalEvent || null,
    bodyHtml: `
      <p>Halo <strong>${escapeHtml(user.full_name)}</strong>,</p>
      <p>Berikut adalah <strong>Token Peserta</strong> dan <strong>Kode Akses Batch</strong> untuk masuk ke ruang ujian CAT Bintang CASN:</p>

      <div style="margin:18px 0; padding:16px 20px; background:#ffffff; border:1px solid #cbd5e1; border-radius:10px;">
        <table style="width:100%; border-collapse:collapse; font-size:13px;">
          <tr><td style="padding:5px 0; color:#64748b;">Batch Jadwal</td><td style="text-align:right; font-weight:700; color:#0f172a;">${escapeHtml(batch.name)}</td></tr>
          <tr><td style="padding:5px 0; color:#64748b;">Waktu Pelaksanaan</td><td style="text-align:right; font-weight:600; color:#0f172a;">${escapeHtml(batch.exam_date)}, ${escapeHtml(startTime)}–${escapeHtml(endTime)} WIB</td></tr>
          <tr><td style="padding:5px 0; color:#64748b;">Nomor Peserta</td><td style="text-align:right; font-weight:700; font-family:monospace;">${escapeHtml(registration?.registration_code || '-')}</td></tr>
          <tr><td style="padding:5px 0; color:#64748b;">Token Peserta</td><td style="text-align:right; font-weight:800; color:#0E62DF; font-family:monospace; font-size:15px;">${escapeHtml(registration?.participant_token || '-')}</td></tr>
          <tr><td style="padding:5px 0; color:#64748b;">Kode Akses Batch</td><td style="text-align:right; font-weight:800; color:#0f766e; font-family:monospace; font-size:15px;">${escapeHtml(batch.access_code || '-')}</td></tr>
        </table>
      </div>

      <p style="font-size:12px; color:#64748b;">
        Pastikan Anda memasukkan <strong>Token Peserta</strong> dan <strong>Kode Akses Batch</strong> sesuai jadwal ujian yang telah ditentukan.
      </p>

      <p style="margin:22px 0 6px;">
        <a href="${escapeHtml(dashboardUrl)}" style="background:#14285F; color:#ffffff; padding:12px 22px; border-radius:8px; text-decoration:none; font-weight:700; display:inline-block; margin-right:8px; margin-bottom:8px;">
          Buka Dashboard Peserta
        </a>
        ${calendarInvite?.googleCalendarUrl ? `<a href="${escapeHtml(calendarInvite.googleCalendarUrl)}" style="background:#0E62DF; color:#ffffff; padding:12px 22px; border-radius:8px; text-decoration:none; font-weight:700; display:inline-block; margin-bottom:8px;">Simpan ke Google Calendar</a>` : ''}
      </p>
    `,
  });
}

module.exports = {
  sendMail,
  getTransporter,
  resetTransporter,
  getEffectiveSmtpConfig,
  getAdminNotificationEmails,
  verifySmtpConnection,
  escapeHtml,
  wrapEmailTemplate,
  sendVerificationEmail,
  sendRegistrationOtpEmail,
  sendPasswordResetEmail,
  sendPaymentConfirmedEmail,
  sendPaymentInvoiceEmail: sendPaymentConfirmedEmail,
  sendAdminPaymentNotificationEmail,
  sendExamTokenEmail,
};
