const jwt = require('jsonwebtoken');
const env = require('../config/env');
const { User, Role, Permission } = require('../models');
const { getCache, setCache } = require('../services/cacheService');

async function authenticate(req, res, next) {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({ success: false, message: 'Token autentikasi tidak ditemukan.' });
    }
    const token = authHeader.split(' ')[1];
    const decoded = jwt.verify(token, env.jwt.secret);

    const cacheKey = `auth:user:${decoded.userId}`;
    const cached = await getCache(cacheKey);
    if (cached) {
      if (!cached.is_active) {
        return res.status(401).json({ success: false, message: 'Akun tidak ditemukan atau dinonaktifkan.' });
      }
      req.user = cached;
      return next();
    }

    const user = await User.findByPk(decoded.userId, {
      include: [
        {
          model: Role,
          as: 'roles',
          include: [{ model: Permission, as: 'permissions' }],
        },
      ],
    });

    if (!user || !user.is_active) {
      return res.status(401).json({ success: false, message: 'Akun tidak ditemukan atau dinonaktifkan.' });
    }

    const roleNames = (user.roles || []).map((r) => r.name);
    const permissionCodes = new Set();
    (user.roles || []).forEach((r) => {
      (r.permissions || []).forEach((p) => permissionCodes.add(p.code));
    });

    const userPayload = {
      id: user.id,
      full_name: user.full_name,
      email: user.email,
      whatsapp: user.whatsapp,
      email_verified_at: user.email_verified_at,
      is_active: user.is_active,
      roles: roleNames,
      permissions: Array.from(permissionCodes),
    };
    await setCache(cacheKey, userPayload, 30);

    req.user = userPayload;
    next();
  } catch (err) {
    return res.status(401).json({ success: false, message: 'Sesi tidak valid atau telah berakhir.' });
  }
}

function requireRole(...allowedRoles) {
  return (req, res, next) => {
    if (!req.user) return res.status(401).json({ success: false, message: 'Unauthorized' });
    const hasRole = req.user.roles.some((r) => allowedRoles.includes(r));
    if (!hasRole) {
      return res.status(403).json({ success: false, message: 'Anda tidak memiliki hak akses untuk fitur ini.' });
    }
    next();
  };
}

function requirePermission(...requiredPerms) {
  return (req, res, next) => {
    if (!req.user) return res.status(401).json({ success: false, message: 'Unauthorized' });
    if (req.user.roles.includes('SUPER_ADMIN')) return next();
    const hasPerm = requiredPerms.some((p) => req.user.permissions.includes(p));
    if (!hasPerm) {
      return res.status(403).json({ success: false, message: 'Izin akses ditolak.' });
    }
    next();
  };
}

function requireVerifiedEmail(req, res, next) {
  if (!req.user?.email_verified_at) {
    return res.status(403).json({
      success: false,
      code: 'EMAIL_NOT_VERIFIED',
      message: 'Silakan verifikasi email Anda terlebih dahulu sebelum mendaftar tryout.',
    });
  }
  next();
}

module.exports = {
  authenticate,
  requireRole,
  requirePermission,
  requireVerifiedEmail,
};
