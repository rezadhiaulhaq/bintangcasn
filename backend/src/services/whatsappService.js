const { SystemSetting } = require('../models');

function normalizeWhatsAppNumber(phone) {
  const digits = String(phone || '').replace(/[^\d]/g, '');
  if (!digits) return '';
  if (digits.startsWith('0')) return `62${digits.slice(1)}`;
  if (digits.startsWith('8')) return `62${digits}`;
  return digits;
}

async function getWaConfig() {
  const keys = ['wa_gateway_enabled', 'wa_gateway_provider', 'wa_gateway_url', 'wa_gateway_token'];
  const rows = await SystemSetting.findAll({ where: { setting_key: keys } });
  const map = Object.fromEntries(rows.map((r) => [r.setting_key, r.setting_value]));
  return {
    enabled: map.wa_gateway_enabled === 'true',
    provider: map.wa_gateway_provider || 'LOG_ONLY',
    url: map.wa_gateway_url || '',
    token: map.wa_gateway_token || '',
  };
}

/**
 * Send a WhatsApp notification using Fonnte, Wablas, custom webhook, or dev logger.
 */
async function sendWhatsApp({ to, message, force = false }) {
  try {
    const target = normalizeWhatsAppNumber(to);
    if (!target || !message) return { sent: false, reason: 'Invalid phone or message' };

    const cfg = await getWaConfig();
    if (!cfg.enabled && !force) {
      return { sent: false, skipped: true, reason: 'WA gateway disabled' };
    }

    if (cfg.provider === 'LOG_ONLY' || !cfg.url) {
      console.log(`[WA GATEWAY ${cfg.provider}] To: ${target} | Message: ${message}`);
      return { sent: true, mode: 'LOG_ONLY', target };
    }

    const headers = { 'Content-Type': 'application/json' };
    let bodyPayload = { target, phone: target, message };

    if (cfg.provider === 'FONNTE') {
      if (cfg.token) headers.Authorization = cfg.token;
      bodyPayload = { target, message };
    } else if (cfg.provider === 'WABLAS') {
      if (cfg.token) headers.Authorization = cfg.token;
      bodyPayload = { phone: target, message };
    } else if (cfg.token) {
      headers.Authorization = `Bearer ${cfg.token}`;
    }

    const resp = await fetch(cfg.url, {
      method: 'POST',
      headers,
      body: JSON.stringify(bodyPayload),
    });
    const text = await resp.text().catch(() => '');
    return { sent: resp.ok, status: resp.status, response: text.slice(0, 200) };
  } catch (err) {
    console.error('sendWhatsApp error:', err.message);
    return { sent: false, error: err.message };
  }
}

module.exports = {
  normalizeWhatsAppNumber,
  sendWhatsApp,
};
