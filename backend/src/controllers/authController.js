const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const crypto = require('crypto');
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
const { sendVerificationEmail, sendPasswordResetEmail } = require('../utils/mailer');
const { logAudit } = require('../utils/auditLogger');

const registerSchema = z.object({
  full_name: z.string().min(3, 'Nama lengkap minimal 3 karakter').max(120),
  email: z.string().email('Format email tidak valid').max(150),
  whatsapp: z.string().min(9, 'Nomor WhatsApp tidak valid').max(25),
  password: z.string().min(8, 'Password minimal 8 karakter'),
  confirm_password: z.string(),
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

async function register(req, res) {
  const tx = await sequelize.transaction();
  try {
    const { full_name, email, whatsapp, password } = req.validatedBody;
    const normalizedEmail = email.trim().toLowerCase();

    const existing = await User.findOne({ where: { email: normalizedEmail }, transaction: tx });
    if (existing) {
      await tx.rollback();
      return res.status(409).json({ success: false, message: 'Email sudah terdaftar.' });
    }

    const password_hash = await bcrypt.hash(password, 10);
    const user = await User.create(
      { full_name: full_name.trim(), email: normalizedEmail, whatsapp: whatsapp.trim(), password_hash },
      { transaction: tx }
    );

    const [participantRole] = await Role.findOrCreate({
      where: { name: 'PARTICIPANT' },
      defaults: { name: 'PARTICIPANT', description: 'Peserta Tryout CPNS' },
      transaction: tx,
    });
    await UserRole.create({ user_id: user.id, role_id: participantRole.id }, { transaction: tx });

    const token = crypto.randomBytes(32).toString('hex');
    await EmailVerification.create(
      {
        user_id: user.id,
        token,
        expires_at: new Date(Date.now() + 24 * 60 * 60 * 1000),
      },
      { transaction: tx }
    );

    await logAudit({
      userId: user.id,
      action: 'USER_REGISTER',
      entityType: 'User',
      entityId: user.id,
      ipAddress: req.ip,
      transaction: tx,
    });

    await tx.commit();

    // Send verification email asynchronously (non-blocking for response)
    sendVerificationEmail(user, token).catch((e) => console.error('Email send error:', e.message));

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
    await tx.rollback();
    console.error('Register error:', err);
    return res.status(500).json({ success: false, message: 'Terjadi kesalahan saat registrasi.' });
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
    if (!user) {
      return res.status(404).json({ success: false, message: 'Email tidak ditemukan.' });
    }
    if (user.email_verified_at) {
      return res.status(400).json({ success: false, message: 'Email sudah terverifikasi.' });
    }

    const token = crypto.randomBytes(32).toString('hex');
    await EmailVerification.create({
      user_id: user.id,
      token,
      expires_at: new Date(Date.now() + 24 * 60 * 60 * 1000),
    });

    await sendVerificationEmail(user, token);
    return res.json({ success: true, message: 'Tautan verifikasi baru telah dikirim ke email Anda.' });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Gagal mengirim ulang email verifikasi.' });
  }
}

async function login(req, res) {
  try {
    const { email, password } = req.validatedBody;
    const user = await User.findOne({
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
    const user = await User.findByPk(decoded.userId);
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

    return res.json({ success: true, message: 'Password berhasil diperbarui. Silakan login.' });
  } catch (err) {
    await tx.rollback();
    return res.status(500).json({ success: false, message: 'Gagal mereset password.' });
  }
}

async function me(req, res) {
  return res.json({ success: true, data: req.user });
}

module.exports = {
  registerSchema,
  loginSchema,
  register,
  verifyEmail,
  resendVerification,
  login,
  refresh,
  logout,
  forgotPassword,
  resetPassword,
  me,
};
