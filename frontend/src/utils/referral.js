const REFERRAL_STORAGE_KEY = 'bc_referral_v1';
const REFERRAL_TTL_MS = 30 * 24 * 60 * 60 * 1000;

export function normalizeReferralCode(raw) {
  return String(raw || '')
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9_-]/g, '')
    .slice(0, 40);
}

/**
 * Reads ?ref=... (or ?referral=...) from the URL query string and persists it
 * for subsequent registration or batch checkout calls without manual user input.
 */
export function captureReferralFromSearch(searchStr) {
  if (!searchStr) return '';
  try {
    const params = new URLSearchParams(searchStr);
    const raw = params.get('ref') || params.get('referral') || '';
    const clean = normalizeReferralCode(raw);
    if (!clean) return '';
    localStorage.setItem(
      REFERRAL_STORAGE_KEY,
      JSON.stringify({ code: clean, capturedAt: Date.now() })
    );
    return clean;
  } catch {
    return '';
  }
}

export function getStoredReferralCode() {
  try {
    const raw = localStorage.getItem(REFERRAL_STORAGE_KEY);
    if (!raw) return '';
    const parsed = JSON.parse(raw);
    if (!parsed?.code || !parsed?.capturedAt) return '';
    if (Date.now() - Number(parsed.capturedAt) > REFERRAL_TTL_MS) {
      localStorage.removeItem(REFERRAL_STORAGE_KEY);
      return '';
    }
    return normalizeReferralCode(parsed.code);
  } catch {
    return '';
  }
}

export function setStoredReferralCode(raw) {
  try {
    const clean = normalizeReferralCode(raw);
    if (!clean) {
      localStorage.removeItem(REFERRAL_STORAGE_KEY);
      return '';
    }
    localStorage.setItem(
      REFERRAL_STORAGE_KEY,
      JSON.stringify({ code: clean, capturedAt: Date.now() })
    );
    return clean;
  } catch {
    return '';
  }
}

export function getInitialReferralState() {
  const fromUrl = typeof window !== 'undefined' ? captureReferralFromSearch(window.location.search) : '';
  const code = fromUrl || getStoredReferralCode();
  return {
    code,
    fromLink: Boolean(fromUrl),
  };
}
