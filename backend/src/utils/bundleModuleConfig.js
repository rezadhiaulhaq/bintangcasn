const { SystemSetting } = require('../models');
const { parseLandingPackages } = require('./landingPackagesDefaults');

const BUNDLE_MODULE_SETTING_KEY = 'bundle_module_config_json';
const LANDING_PACKAGES_SETTING_KEY = 'landing_packages_json';

const DEFAULT_BUNDLE_MODULE_CONFIG = {
  gdrive_url: '',
  title: 'Modul Materi & Bank Soal SKD CPNS 2026–2027',
  notes: 'Klik tombol di bawah untuk membuka folder modul Google Drive. Anda dapat menyimpan atau menyalin materi ke Drive pribadi.',
  is_active: true,
};

function isSafeHttpsUrl(rawUrl) {
  if (!rawUrl || typeof rawUrl !== 'string') return false;
  try {
    const parsed = new URL(rawUrl.trim());
    return parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

function parseBundleModuleConfig(rawValue) {
  if (!rawValue) return { ...DEFAULT_BUNDLE_MODULE_CONFIG };
  try {
    const parsed = typeof rawValue === 'string' ? JSON.parse(rawValue) : rawValue;
    if (parsed && typeof parsed === 'object') {
      return {
        gdrive_url: String(parsed.gdrive_url || '').trim(),
        title: String(parsed.title || DEFAULT_BUNDLE_MODULE_CONFIG.title).trim(),
        notes: String(parsed.notes || DEFAULT_BUNDLE_MODULE_CONFIG.notes).trim(),
        is_active: parsed.is_active !== false,
      };
    }
  } catch {
    // fallback to defaults
  }
  return { ...DEFAULT_BUNDLE_MODULE_CONFIG };
}

async function getBundleModuleConfig(tx = null) {
  const opts = { where: { setting_key: BUNDLE_MODULE_SETTING_KEY } };
  if (tx) opts.transaction = tx;
  const row = await SystemSetting.findOne(opts);
  return parseBundleModuleConfig(row?.setting_value);
}

async function getLandingPackagesConfig(tx = null) {
  const opts = { where: { setting_key: LANDING_PACKAGES_SETTING_KEY } };
  if (tx) opts.transaction = tx;
  const row = await SystemSetting.findOne(opts);
  return parseLandingPackages(row?.setting_value);
}

function normalizePackagePlan(rawPlan) {
  const clean = String(rawPlan || 'REGULER').trim().toUpperCase();
  return clean === 'MODUL_SERTIFIKAT' ? 'MODUL_SERTIFIKAT' : 'REGULER';
}

function getPackagePlanLabel(packagePlan) {
  return normalizePackagePlan(packagePlan) === 'MODUL_SERTIFIKAT'
    ? 'Paket Tryout + Modul & Sertifikat'
    : 'Paket Tryout Reguler + Sertifikat';
}

module.exports = {
  BUNDLE_MODULE_SETTING_KEY,
  LANDING_PACKAGES_SETTING_KEY,
  DEFAULT_BUNDLE_MODULE_CONFIG,
  isSafeHttpsUrl,
  parseBundleModuleConfig,
  getBundleModuleConfig,
  getLandingPackagesConfig,
  normalizePackagePlan,
  getPackagePlanLabel,
};
