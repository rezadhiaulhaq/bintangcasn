const env = require('../config/env');

const BUILTIN_PROD_HOSTS = new Set(['bintangcasn.com', 'www.bintangcasn.com']);

function parseHostname(rawUrlOrHost) {
  const val = String(rawUrlOrHost || '').trim();
  if (!val) return '';
  try {
    const withScheme = /^https?:\/\//i.test(val) ? val : `https://${val}`;
    return new URL(withScheme).hostname.toLowerCase();
  } catch {
    return '';
  }
}

function normalizeOriginString(rawOrigin) {
  const val = String(rawOrigin || '').trim().replace(/\/+$/, '');
  if (!val) return '';
  try {
    return new URL(val).origin.toLowerCase();
  } catch {
    return val.toLowerCase();
  }
}

function getHostVariants(hostname) {
  const clean = String(hostname || '').trim().toLowerCase();
  if (!clean) return [];
  const apex = clean.replace(/^www\./, '');
  if (apex === 'localhost' || /^(\d{1,3}\.){3}\d{1,3}$/.test(apex)) {
    return [clean];
  }
  return Array.from(new Set([clean, apex, `www.${apex}`]));
}

function getConfiguredOriginSet(configEnv = env) {
  const exactOrigins = new Set();
  const allowedHosts = new Set(BUILTIN_PROD_HOSTS);

  const rawSources = [configEnv.corsOrigin, configEnv.appUrl, configEnv.apiUrl]
    .filter(Boolean)
    .flatMap((entry) => String(entry).split(','))
    .map((s) => s.trim())
    .filter(Boolean);

  for (const item of rawSources) {
    if (item === '*') {
      return { wildcard: true, exactOrigins, allowedHosts };
    }
    const norm = normalizeOriginString(item);
    if (norm) exactOrigins.add(norm);
    const host = parseHostname(item);
    for (const variant of getHostVariants(host)) {
      allowedHosts.add(variant);
    }
  }

  return { wildcard: false, exactOrigins, allowedHosts };
}

function isOriginAllowed(origin, req = null, configEnv = env) {
  if (!origin) return true;
  if (origin === 'null') return false;

  const { wildcard, exactOrigins, allowedHosts } = getConfiguredOriginSet(configEnv);
  if (wildcard) return true;

  const normalizedOrigin = normalizeOriginString(origin);
  if (exactOrigins.has(normalizedOrigin)) return true;

  const originHost = parseHostname(origin);
  if (!originHost) return false;

  // Allow non-production local/LAN dev testing from mobile devices on the same network
  if (
    configEnv.nodeEnv !== 'production' &&
    (/^(localhost|127\.0\.0\.1)$/.test(originHost) ||
      /^(192\.168\.|10\.|172\.(1[6-9]|2\d|3[01])\.)/.test(originHost))
  ) {
    return true;
  }

  // Always allow same-host / apex <-> www requests forwarded by Nginx reverse proxy
  if (req && req.headers) {
    const rawReqHost = String(req.headers['x-forwarded-host'] || req.headers.host || '')
      .split(',')[0]
      .trim();
    const reqHostName = parseHostname(rawReqHost);
    if (reqHostName && getHostVariants(reqHostName).includes(originHost)) {
      return true;
    }
  }

  if (allowedHosts.has(originHost)) {
    return true;
  }

  return false;
}

function createExpressCorsDelegate(configEnv = env) {
  return (req, callback) => {
    const origin = req.headers.origin;
    if (isOriginAllowed(origin, req, configEnv)) {
      return callback(null, {
        origin: true,
        credentials: true,
        methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
        allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With'],
        optionsSuccessStatus: 204,
      });
    }
    const err = new Error('Not allowed by CORS');
    err.status = 403;
    return callback(err);
  };
}

function createSocketCorsConfig(configEnv = env) {
  return {
    origin: (origin, callback) => {
      if (isOriginAllowed(origin, null, configEnv)) {
        return callback(null, true);
      }
      const err = new Error('Not allowed by CORS');
      err.status = 403;
      return callback(err);
    },
    credentials: true,
  };
}

module.exports = {
  isOriginAllowed,
  createExpressCorsDelegate,
  createSocketCorsConfig,
};
