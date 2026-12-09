const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const crypto = require('crypto');
const dns = require('dns').promises;
const { z } = require('zod');
const env = require('../config/env');
const {
  sequelize,
  User,
  Role,
  Permission,
  UserRole,
  EmailVerification,
  PasswordReset,
} = require('../models');
const { sendVerificationEmail, sendRegistrationOtpEmail, sendPasswordResetEmail } = require('../utils/mailer');
const { logAudit } = require('../utils/auditLogger');
const { getCache, setCache, delCache } = require('../services/cacheService');
const batchService = require('../services/batchService');
const { fetchQrisInfo } = require('./paymentController');

const registerBaseSchema = z.object({
  full_name: z.string().min(3, 'Nama lengkap minimal 3 karakter').max(120),
  email: z.string().email('Format email tidak valid').max(150),
  whatsapp: z.string().min(9, 'Nomor WhatsApp tidak valid').max(25),
  password: z.string().min(8, 'Password minimal 8 karakter'),
  confirm_password: z.string(),
  referral_code: z.string().max(40).optional().nullable(),
});

const registerSchema = registerBaseSchema.refine((d) => d.password === d.confirm_password, {
  message: 'Konfirmasi password tidak cocok',
  path: ['confirm_password'],
});

const sendRegisterOtpSchema = z.object({
  email: z.string().email('Format email tidak valid').max(150),
  full_name: z.string().max(120).optional().nullable(),
});

const registerAndBuySchema = registerBaseSchema.extend({
  email_otp: z.string().trim().regex(/^\d{6}$/, 'Kode OTP harus 6 digit angka'),
  batch_id: z.string().min(1, 'Pilih jadwal batch tryout terlebih dahulu'),
  formation_track: z.enum(['UMUM', 'CUMLAUDE', 'DISABILITAS_PAPUA']).optional().default('UMUM'),
  package_plan: z.enum(['REGULER', 'MODUL_SERTIFIKAT']).optional().default('REGULER'),
  voucher_code: z.string().max(40).optional().nullable(),
}).refine((d) => d.password === d.confirm_password, {
  message: 'Konfirmasi password tidak cocok',
  path: ['confirm_password'],
});

const loginSchema = z.object({
  email: z.string().email('Email tidak valid'),
  password: z.string().min(1, 'Password wajib diisi'),
});

function signTokens(userId) {
  const accessToken = jwt.sign({ userId }, env.jwt.secret, { expiresIn: env.jwt.expiresIn });
  const refreshToken = jwt.sign({ userId }, env.jwt.refreshSecret, { expiresIn: env.jwt.refreshExpiresIn });
  return { accessToken, refreshToken };
}

const DISPOSABLE_EMAIL_DOMAINS = new Set([
  'mailinator.com',
  'yopmail.com',
  'tempmail.com',
  'temp-mail.org',
  '10minutemail.com',
  'guerrillamail.com',
  'guerrillamailblock.com',
  'sharklasers.com',
  'trashmail.com',
  'trashmail.net',
  'getnada.com',
  'maildrop.cc',
  'fakeinbox.com',
  'dispostable.com',
  'mohmal.com',
  'throwawaymail.com',
  'mintemail.com',
  'tempail.com',
  'burnermail.io',
  'mailnesia.com',
  'emailondeck.com',
]);

async function validateRealEmailDomain(email) {
  const domain = email.split('@')[1]?.toLowerCase();
  if (!domain) {
    const err = new Error('Format email tidak valid.');
    err.statusCode = 400;
    throw err;
  }

  // Allow synthetic .local addresses in non-production automated tests.
  if (env.nodeEnv !== 'production' && domain.endsWith('.local')) {
    return;
  }

  if (DISPOSABLE_EMAIL_DOMAINS.has(domain)) {
    const err = new Error('Email sementara (disposable) tidak diperbolehkan. Gunakan email asli yang aktif.');
    err.statusCode = 400;
    throw err;
  }

  let timer;
  try {
    const mxRecords = await Promise.race([
      dns.resolveMx(domain),
      new Promise((_, reject) => {
        timer = setTimeout(() => reject(Object.assign(new Error('DNS_TIMEOUT'), { code: 'DNS_TIMEOUT' })), 2500);
      }),
    ]);

    if (!Array.isArray(mxRecords) || mxRecords.length === 0 || !mxRecords.some((r) => r && r.exchange)) {
      const err = new Error('Domain email tidak dapat menerima email. Gunakan email asli yang aktif (contoh: Gmail, Yahoo, Outlook).');
      err.statusCode = 400;
      throw err;
    }
  } catch (err) {
    if (err.statusCode) {
      throw err;
    }
    if (err.code === 'DNS_TIMEOUT') {
      console.warn(`[auth] DNS MX lookup timeout for domain ${domain}; skipping MX check.`);
      return;
    }
    const invalidErr = new Error('Domain email tidak ditemukan atau tidak aktif. Gunakan email asli yang valid.');
    invalidErr.statusCode = 400;
    throw invalidErr;
  } finally {
    if (timer) clearTimeout(timer);
  }
}

async function createParticipantAccount({ full_name, email, whatsapp, password, referralCode = null, autoVerify = false, ipAddress, tx }) {
  const normalizedEmail = email.trim().toLowerCase();
  await validateRealEmailDomain(normalizedEmail);
  const existing = await User.findOne({ where: { email: normalizedEmail }, transaction: tx });
  if (existing) {
    const err = new Error('Email sudah terdaftar.');
    err.statusCode = 409;
    throw err;
  }

  const cleanReferralCode = batchService.normalizeReferralCode(referralCode);
  const activeReferral = cleanReferralCode
    ? await batchService.resolveActiveReferral(cleanReferralCode, tx)
    : null;
  const password_hash = await bcrypt.hash(password, 10);
  const user = await User.create(
    {
      full_name: full_name.trim(),
      email: normalizedEmail,
      whatsapp: whatsapp.trim(),
      password_hash,
      email_verified_at: autoVerify ? new Date() : null,
      referred_by_code: activeReferral?.code || cleanReferralCode || null,
    },
    { transaction: tx }
  );

  const [participantRole] = await Role.findOrCreate({
    where: { name: 'PARTICIPANT' },
    defaults: { name: 'PARTICIPANT', description: 'Peserta Tryout CPNS' },
    transaction: tx,
  });
  await UserRole.create({ user_id: user.id, role_id: participantRole.id }, { transaction: tx });

  let verificationToken = null;
  if (!autoVerify) {
    verificationToken = crypto.randomBytes(32).toString('hex');
    await EmailVerification.create(
      {
        user_id: user.id,
        token: verificationToken,
        expires_at: new Date(Date.now() + 24 * 60 * 60 * 1000),
      },
      { transaction: tx }
    );
  }

  await logAudit({
    userId: user.id,
    action: 'USER_REGISTER',
    entityType: 'User',
    entityId: user.id,
    ipAddress,
    transaction: tx,
  });

  return { user, verificationToken };
}

async function register(req, res) {
  const tx = await sequelize.transaction();
  try {
    const { full_name, email, whatsapp, password, referral_code } = req.validatedBody;
    const { user, verificationToken } = await createParticipantAccount({
      full_name,
      email,
      whatsapp,
      password,
      referralCode: referral_code || null,
      autoVerify: false,
      ipAddress: req.ip,
      tx,
    });

    await tx.commit();

    // Send verification email asynchronously (non-blocking for response)
    if (verificationToken) {
      sendVerificationEmail(user, verificationToken).catch((e) => console.error('Email send error:', e.message));
    }

    return res.status(201).json({
      success: true,
      message: 'Registrasi berhasil. Silakan periksa email Anda untuk melakukan verifikasi.',
      data: {
        id: user.id,
        full_name: user.full_name,
        email: user.email,
        whatsapp: user.whatsapp,
      },
    });
  } catch (err) {
    if (!tx.finished) await tx.rollback();
    if (err.statusCode) {
      return res.status(err.statusCode).json({ success: false, message: err.message });
    }
    console.error('Register error:', err);
    return res.status(500).json({ success: false, message: 'Terjadi kesalahan saat registrasi.' });
  }
}

async function sendRegisterOtp(req, res) {
  try {
    const { email, full_name } = req.validatedBody;
    const normalizedEmail = email.trim().toLowerCase();

    await validateRealEmailDomain(normalizedEmail);

    const existing = await User.findOne({ where: { email: normalizedEmail } });
    if (existing) {
      return res.status(409).json({ success: false, message: 'Email sudah terdaftar. Silakan login.' });
    }

    const cooldownKey = `reg_otp_cooldown:${normalizedEmail}`;
    const inCooldown = await getCache(cooldownKey);
    if (inCooldown) {
      return res.status(429).json({
        success: false,
        message: 'Kode OTP baru saja dikirim. Tunggu 45 detik sebelum mengirim ulang.',
      });
    }

    const otpCode = String(crypto.randomInt(100000, 1000000));
    const otpHash = crypto.createHash('sha256').update(otpCode).digest('hex');

    await setCache(`reg_otp:${normalizedEmail}`, { otpHash, attempts: 0 }, 600);
    await setCache(cooldownKey, 1, 45);

    await sendRegistrationOtpEmail(normalizedEmail, full_name || 'Calon Peserta', otpCode);

    return res.json({
      success: true,
      message: `Kode OTP 6 digit telah dikirim ke ${normalizedEmail}.`,
    });
  } catch (err) {
    if (err.statusCode) {
      return res.status(err.statusCode).json({ success: false, message: err.message });
    }
    console.error('Send register OTP error:', err);
    return res.status(500).json({
      success: false,
      message: 'Gagal mengirim kode OTP ke email. Pastikan alamat email aktif dan benar.',
    });
  }
}

async function verifyRegistrationOtp(normalizedEmail, otpInput) {
  const otpKey = `reg_otp:${normalizedEmail}`;
  const cached = await getCache(otpKey);
  if (!cached || !cached.otpHash) {
    const err = new Error('Kode OTP belum dikirim atau sudah kedaluwarsa. Silakan kirim ulang kode OTP.');
    err.statusCode = 400;
    throw err;
  }

  const inputHash = crypto.createHash('sha256').update(String(otpInput).trim()).digest('hex');
  if (inputHash !== cached.otpHash) {
    const attempts = Number(cached.attempts || 0) + 1;
    if (attempts >= 5) {
      await delCache(otpKey);
      const err = new Error('Terlalu banyak percobaan OTP salah. Silakan minta kode OTP baru.');
      err.statusCode = 400;
      throw err;
    }
    await setCache(otpKey, { otpHash: cached.otpHash, attempts }, 600);
    const err = new Error('Kode OTP salah. Periksa kembali inbox/spam email Anda.');
    err.statusCode = 400;
    throw err;
  }
}

async function registerAndBuy(req, res) {
  const tx = await sequelize.transaction();
  let createdUser = null;
  try {
    const { full_name, email, whatsapp, password, email_otp, batch_id, formation_track, package_plan, voucher_code, referral_code } = req.validatedBody;
    const normalizedEmail = email.trim().toLowerCase();

    await verifyRegistrationOtp(normalizedEmail, email_otp);

    const { user } = await createParticipantAccount({
      full_name,
      email: normalizedEmail,
      whatsapp,
      password,
      referralCode: referral_code || null,
      autoVerify: true,
      ipAddress: req.ip,
      tx,
    });
    createdUser = user;
    await tx.commit();

    const io = req.app.get('io');
    const regResult = await batchService.registerForBatch({
      userId: user.id,
      batchId: batch_id,
      formationTrack: formation_track || 'UMUM',
      packagePlan: package_plan || 'REGULER',
      voucherCode: voucher_code || null,
      referralCode: referral_code || user.referred_by_code || null,
      io,
      ipAddress: req.ip,
    });

    await Promise.all([
      delCache(`reg_otp:${normalizedEmail}`),
      delCache(`reg_otp_cooldown:${normalizedEmail}`),
    ]).catch(() => {});

    const { accessToken, refreshToken } = signTokens(user.id);
    const refreshHash = await bcrypt.hash(refreshToken, 8);
    await user.update({ last_login_at: new Date(), refresh_token_hash: refreshHash });

    const qrisInfo = await fetchQrisInfo();

    return res.status(201).json({
      success: true,
      message: regResult.autoApproved
        ? 'Registrasi berhasil dan paket tryout langsung aktif!'
        : 'Registrasi & reservasi paket berhasil. Silakan selesaikan pembayaran QRIS.',
      data: {
        accessToken,
        refreshToken,
        user: {
          id: user.id,
          full_name: user.full_name,
          email: user.email,
          whatsapp: user.whatsapp,
          email_verified_at: user.email_verified_at,
          roles: ['PARTICIPANT'],
          permissions: [],
        },
        ...regResult,
        qrisInfo,
      },
    });
  } catch (err) {
    if (!tx.finished) await tx.rollback();
    // Roll back the just-created participant if batch reservation failed (e.g., invalid voucher or full quota)
    if (createdUser) {
      await User.destroy({ where: { id: createdUser.id }, force: true }).catch(() => {});
    }
    if (err.statusCode) {
      return res.status(err.statusCode).json({
        success: false,
        message: err.message,
        suggestedBatch: err.suggestedBatch || null,
      });
    }
    console.error('RegisterAndBuy error:', err);
    return res.status(500).json({ success: false, message: 'Terjadi kesalahan saat registrasi dan pemesanan paket.' });
  }
}

async function verifyEmail(req, res) {
  const tx = await sequelize.transaction();
  try {
    const token = req.query.token || req.body.token;
    if (!token) {
      await tx.rollback();
      return res.status(400).json({ success: false, message: 'Token verifikasi tidak ditemukan.' });
    }

    const record = await EmailVerification.findOne({ where: { token }, transaction: tx });
    if (!record || record.used_at || new Date(record.expires_at) < new Date()) {
      await tx.rollback();
      return res.status(400).json({ success: false, message: 'Token verifikasi tidak valid atau sudah kedaluwarsa.' });
    }

    await User.update({ email_verified_at: new Date() }, { where: { id: record.user_id }, transaction: tx });
    await record.update({ used_at: new Date() }, { transaction: tx });
    await tx.commit();
    await delCache(`auth:user:${record.user_id}`);

    return res.json({ success: true, message: 'Email berhasil diverifikasi. Anda sekarang dapat mendaftar tryout.' });
  } catch (err) {
    await tx.rollback();
    return res.status(500).json({ success: false, message: 'Gagal memverifikasi email.' });
  }
}

async function resendVerification(req, res) {
  try {
    const { email } = req.body;
    const user = await User.findOne({ where: { email: (email || '').trim().toLowerCase() } });
    if (user && !user.email_verified_at) {
      const token = crypto.randomBytes(32).toString('hex');
      await EmailVerification.create({
        user_id: user.id,
        token,
        expires_at: new Date(Date.now() + 24 * 60 * 60 * 1000),
      });
      await sendVerificationEmail(user, token).catch(() => {});
    }
    return res.json({
      success: true,
      message: 'Jika email terdaftar dan belum terverifikasi, tautan verifikasi baru telah dikirim.',
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Gagal mengirim ulang email verifikasi.' });
  }
}

async function login(req, res) {
  try {
    const { email, password } = req.validatedBody;
    const user = await User.scope('withSecrets').findOne({
      where: { email: email.trim().toLowerCase() },
      include: [
        {
          model: Role,
          as: 'roles',
          include: [{ model: Permission, as: 'permissions' }],
        },
      ],
    });

    if (!user || !(await bcrypt.compare(password, user.password_hash))) {
      return res.status(401).json({ success: false, message: 'Email atau password salah.' });
    }
    if (!user.is_active) {
      return res.status(403).json({ success: false, message: 'Akun Anda dinonaktifkan. Hubungi admin.' });
    }

    const { accessToken, refreshToken } = signTokens(user.id);
    const refreshHash = await bcrypt.hash(refreshToken, 8);
    await user.update({ last_login_at: new Date(), refresh_token_hash: refreshHash });

    await logAudit({ userId: user.id, action: 'USER_LOGIN', entityType: 'User', entityId: user.id, ipAddress: req.ip });

    const roleNames = (user.roles || []).map((r) => r.name);
    const permissions = Array.from(
      new Set((user.roles || []).flatMap((r) => (r.permissions || []).map((p) => p.code)))
    );

    return res.json({
      success: true,
      message: 'Login berhasil.',
      data: {
        accessToken,
        refreshToken,
        user: {
          id: user.id,
          full_name: user.full_name,
          email: user.email,
          whatsapp: user.whatsapp,
          email_verified_at: user.email_verified_at,
          roles: roleNames,
          permissions,
        },
      },
    });
  } catch (err) {
    console.error('Login error:', err);
    return res.status(500).json({ success: false, message: 'Gagal melakukan login.' });
  }
}

async function refresh(req, res) {
  try {
    const { refreshToken } = req.body;
    if (!refreshToken) return res.status(401).json({ success: false, message: 'Refresh token diperlukan.' });

    const decoded = jwt.verify(refreshToken, env.jwt.refreshSecret);
    const user = await User.scope('withSecrets').findByPk(decoded.userId);
    if (!user || !user.refresh_token_hash) {
      return res.status(401).json({ success: false, message: 'Sesi tidak valid.' });
    }
    const valid = await bcrypt.compare(refreshToken, user.refresh_token_hash);
    if (!valid) return res.status(401).json({ success: false, message: 'Refresh token tidak cocok.' });

    const tokens = signTokens(user.id);
    await user.update({ refresh_token_hash: await bcrypt.hash(tokens.refreshToken, 8) });
    return res.json({ success: true, data: tokens });
  } catch (err) {
    return res.status(401).json({ success: false, message: 'Refresh token tidak valid.' });
  }
}

async function logout(req, res) {
  try {
    if (req.user) {
      await User.update({ refresh_token_hash: null }, { where: { id: req.user.id } });
      await delCache(`auth:user:${req.user.id}`);
      await logAudit({ userId: req.user.id, action: 'USER_LOGOUT', entityType: 'User', entityId: req.user.id, ipAddress: req.ip });
    }
    return res.json({ success: true, message: 'Logout berhasil.' });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Gagal logout.' });
  }
}

async function forgotPassword(req, res) {
  try {
    const { email } = req.body;
    const user = await User.findOne({ where: { email: (email || '').trim().toLowerCase() } });
    if (user) {
      const token = crypto.randomBytes(32).toString('hex');
      await PasswordReset.create({
        user_id: user.id,
        token,
        expires_at: new Date(Date.now() + 60 * 60 * 1000),
      });
      sendPasswordResetEmail(user, token).catch((e) => console.error('Reset email error:', e.message));
    }
    return res.json({
      success: true,
      message: 'Jika email terdaftar, tautan reset password telah dikirim.',
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Gagal memproses permintaan reset password.' });
  }
}

async function resetPassword(req, res) {
  const tx = await sequelize.transaction();
  try {
    const { token, password } = req.body;
    if (!token || !password || password.length < 8) {
      await tx.rollback();
      return res.status(400).json({ success: false, message: 'Token atau password minimal 8 karakter tidak valid.' });
    }
    const record = await PasswordReset.findOne({ where: { token }, transaction: tx });
    if (!record || record.used_at || new Date(record.expires_at) < new Date()) {
      await tx.rollback();
      return res.status(400).json({ success: false, message: 'Token reset tidak valid atau kedaluwarsa.' });
    }
    const password_hash = await bcrypt.hash(password, 10);
    await User.update({ password_hash, refresh_token_hash: null }, { where: { id: record.user_id }, transaction: tx });
    await record.update({ used_at: new Date() }, { transaction: tx });
    await tx.commit();
    await delCache(`auth:user:${record.user_id}`);

    return res.json({ success: true, message: 'Password berhasil diperbarui. Silakan login.' });
  } catch (err) {
    await tx.rollback();
    return res.status(500).json({ success: false, message: 'Gagal mereset password.' });
  }
}

async function me(req, res) {
  return res.json({ success: true, data: req.user });
}

const updateProfileSchema = z.object({
  full_name: z.string().min(3, 'Nama lengkap minimal 3 karakter').max(120),
  whatsapp: z.string().min(9, 'Nomor WhatsApp tidak valid').max(25),
});

const changePasswordSchema = z.object({
  current_password: z.string().min(1, 'Password lama wajib diisi'),
  new_password: z.string().min(8, 'Password baru minimal 8 karakter'),
  confirm_password: z.string(),
}).refine((d) => d.new_password === d.confirm_password, {
  message: 'Konfirmasi password baru tidak cocok',
  path: ['confirm_password'],
});

async function updateProfile(req, res) {
  try {
    const { full_name, whatsapp } = req.validatedBody;
    const user = await User.findByPk(req.user.id);
    if (!user) return res.status(404).json({ success: false, message: 'Pengguna tidak ditemukan.' });

    await user.update({ full_name: full_name.trim(), whatsapp: whatsapp.trim() });
    await delCache(`auth:user:${user.id}`);
    await logAudit({
      userId: user.id,
      action: 'USER_PROFILE_UPDATED',
      entityType: 'User',
      entityId: user.id,
      ipAddress: req.ip,
    });

    return res.json({
      success: true,
      message: 'Profil berhasil diperbarui.',
      data: {
        ...req.user,
        full_name: user.full_name,
        whatsapp: user.whatsapp,
      },
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Gagal memperbarui profil.' });
  }
}

async function changePassword(req, res) {
  try {
    const { current_password, new_password } = req.validatedBody;
    const user = await User.scope('withSecrets').findByPk(req.user.id);
    if (!user) return res.status(404).json({ success: false, message: 'Pengguna tidak ditemukan.' });

    const valid = await bcrypt.compare(current_password, user.password_hash);
    if (!valid) {
      return res.status(400).json({ success: false, message: 'Password lama tidak sesuai.' });
    }

    const password_hash = await bcrypt.hash(new_password, 10);
    await user.update({ password_hash });
    await delCache(`auth:user:${user.id}`);

    await logAudit({
      userId: user.id,
      action: 'USER_PASSWORD_CHANGED',
      entityType: 'User',
      entityId: user.id,
      ipAddress: req.ip,
    });

    return res.json({ success: true, message: 'Password berhasil diubah.' });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Gagal mengubah password.' });
  }
}

module.exports = {
  registerSchema,
  sendRegisterOtpSchema,
  registerAndBuySchema,
  loginSchema,
  updateProfileSchema,
  changePasswordSchema,
  register,
  sendRegisterOtp,
  registerAndBuy,
  verifyEmail,
  resendVerification,
  login,
  refresh,
  logout,
  forgotPassword,
  resetPassword,
  me,
  updateProfile,
  changePassword,
};
