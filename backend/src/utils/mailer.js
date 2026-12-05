const nodemailer = require('nodemailer');
const env = require('../config/env');

let transporter = null;

async function getTransporter() {
  if (transporter) return transporter;

  if (env.smtp.user && env.smtp.pass) {
    transporter = nodemailer.createTransport({
      host: env.smtp.host,
      port: env.smtp.port,
      secure: env.smtp.port === 465,
      auth: {
        user: env.smtp.user,
        pass: env.smtp.pass,
      },
    });
  } else {
    // Development fallback: JSON transport so it never crashes when SMTP is unconfigured
    transporter = nodemailer.createTransport({ jsonTransport: true });
  }
  return transporter;
}

function wrapEmailTemplate(title, bodyHtml) {
  return `
    <div style="font-family: 'Segoe UI', Arial, sans-serif; background:#f4f7fb; padding:32px 16px;">
      <div style="max-width:600px; margin:0 auto; background:#ffffff; border-radius:12px; overflow:hidden; box-shadow:0 4px 16px rgba(15,23,42,0.08);">
        <div style="background:linear-gradient(135deg, #0f172a 0%, #1d4ed8 100%); padding:24px 32px; color:#ffffff;">
          <h1 style="margin:0; font-size:20px; font-weight:700;">Platform Tryout CPNS 2026–2027</h1>
          <p style="margin:6px 0 0; font-size:13px; color:#cbd5e1;">Sistem Ujian CAT Nasional</p>
        </div>
        <div style="padding:28px 32px; color:#1e293b; line-height:1.6;">
          <h2 style="margin-top:0; font-size:18px; color:#0f172a;">${title}</h2>
          ${bodyHtml}
        </div>
        <div style="background:#f8fafc; padding:16px 32px; font-size:12px; color:#64748b; border-top:1px solid #e2e8f0;">
          Email ini dikirim secara otomatis oleh sistem Tryout CPNS 2026–2027. Mohon tidak membalas email ini.
        </div>
      </div>
    </div>
  `;
}

async function sendMail({ to, subject, title, bodyHtml }) {
  const mailer = await getTransporter();
  const html = wrapEmailTemplate(title, bodyHtml);
  const info = await mailer.sendMail({
    from: env.smtp.from,
    to,
    subject,
    html,
  });

  if (env.nodeEnv !== 'production' && !env.smtp.user) {
    console.log(`[MAIL DEV] To: ${to} | Subject: ${subject}`);
  }
  return info;
}

async function sendVerificationEmail(user, token) {
  const verifyUrl = `${env.appUrl}/verify-email?token=${token}`;
  if (env.nodeEnv !== 'production' && !env.smtp.user) {
    console.log(`[MAIL DEV] Verify URL: ${verifyUrl}`);
  }
  return sendMail({
    to: user.email,
    subject: 'Verifikasi Email - Platform Tryout CPNS 2026–2027',
    title: `Halo, ${user.full_name}`,
    bodyHtml: `
      <p>Terima kasih telah mendaftar di Platform Tryout CPNS 2026–2027.</p>
      <p>Silakan klik tombol di bawah ini untuk memverifikasi alamat email Anda (berlaku 24 jam):</p>
      <p style="margin:24px 0;">
        <a href="${verifyUrl}" style="background:#1d4ed8; color:#fff; padding:12px 24px; border-radius:8px; text-decoration:none; font-weight:600; display:inline-block;">Verifikasi Email Sekarang</a>
      </p>
      <p style="font-size:12px; color:#64748b;">Atau salin tautan berikut: <br/>${verifyUrl}</p>
    `,
  });
}

async function sendPasswordResetEmail(user, token) {
  const resetUrl = `${env.appUrl}/reset-password?token=${token}`;
  return sendMail({
    to: user.email,
    subject: 'Reset Password - Platform Tryout CPNS 2026–2027',
    title: 'Permintaan Reset Password',
    bodyHtml: `
      <p>Halo ${user.full_name}, kami menerima permintaan untuk mengatur ulang password akun Anda.</p>
      <p style="margin:24px 0;">
        <a href="${resetUrl}" style="background:#0f172a; color:#fff; padding:12px 24px; border-radius:8px; text-decoration:none; font-weight:600; display:inline-block;">Atur Ulang Password</a>
      </p>
      <p style="font-size:12px; color:#64748b;">Tautan ini berlaku selama 1 jam. Abaikan jika Anda tidak merasa meminta reset password.</p>
    `,
  });
}

async function sendPaymentConfirmedEmail(user, payment, batch, registration = null) {
  return sendMail({
    to: user.email,
    subject: `Pembayaran Disetujui (${payment.transaction_code}) - Tryout CPNS`,
    title: 'Pembayaran Anda Telah Diverifikasi',
    bodyHtml: `
      <p>Halo <strong>${user.full_name}</strong>,</p>
      <p>Pembayaran Anda untuk <strong>${batch.name}</strong> pada tanggal <strong>${batch.exam_date}</strong> (${batch.start_time.slice(0, 5)}–${batch.end_time.slice(0, 5)} WIB) telah <strong>DISETUJUI</strong>.</p>
      <table style="width:100%; border-collapse:collapse; margin:16px 0; font-size:14px;">
        <tr><td style="padding:6px 0; color:#64748b;">Nomor Peserta</td><td style="font-weight:600; font-family:monospace;">${registration?.registration_code || '-'}</td></tr>
        <tr><td style="padding:6px 0; color:#64748b;">Token Peserta (Khusus Anda & Jadwal Ini)</td><td style="font-weight:700; color:#1d4ed8; font-family:monospace;">${registration?.participant_token || '-'}</td></tr>
        <tr><td style="padding:6px 0; color:#64748b;">Kode Akses Batch (Sama untuk 1 Batch)</td><td style="font-weight:700; color:#0f766e; font-family:monospace;">${batch.access_code || '-'}</td></tr>
        <tr><td style="padding:6px 0; color:#64748b;">Kode Transaksi</td><td style="font-weight:600;">${payment.transaction_code}</td></tr>
        <tr><td style="padding:6px 0; color:#64748b;">Nominal</td><td style="font-weight:600;">Rp${payment.total_amount.toLocaleString('id-ID')}</td></tr>
      </table>
      <p>Simpan <strong>Token Peserta</strong> dan <strong>Kode Akses Batch</strong> di atas untuk verifikasi saat masuk ruang ujian. Login tetap menggunakan email dan password Anda.</p>
    `,
  });
}

module.exports = {
  sendMail,
  sendVerificationEmail,
  sendPasswordResetEmail,
  sendPaymentConfirmedEmail,
};
