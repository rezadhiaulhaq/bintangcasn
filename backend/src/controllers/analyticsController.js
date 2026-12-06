const { Op } = require('sequelize');
const { sequelize, VisitorSession } = require('../models');

let syncPromise = null;
function ensureAnalyticsTable() {
  if (!syncPromise) {
    syncPromise = VisitorSession.sync().catch((err) => {
      syncPromise = null;
      throw err;
    });
  }
  return syncPromise;
}

const TRACKED_SECTIONS = [
  { key: 'hero', label: '1. Banner Promo & Hero Utama' },
  { key: 'keunggulan', label: '2. Keunggulan Sistem CAT' },
  { key: 'materi', label: '3. Materi & Passing Grade SKD' },
  { key: 'harga', label: '4. Paket & Biaya Tryout' },
  { key: 'ulasan', label: '5. Ulasan Peserta Tryout' },
  { key: 'form-booking', label: '6. Formulir Booking & Jadwal' },
  { key: 'faq', label: '7. FAQ & Bantuan' },
];

function parseSections(raw) {
  if (Array.isArray(raw)) return raw;
  if (typeof raw === 'string') {
    try {
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }
  return [];
}

async function trackVisitorEvent(req, res) {
  try {
    await ensureAnalyticsTable();
    const {
      session_id: rawSessionId,
      source,
      referrer,
      device_type: deviceType,
      max_scroll_pct: maxScrollPct,
      active_seconds_delta: activeDelta,
      section_id: sectionId,
      sections_seen: sectionsSeen,
      viewed_form: viewedForm,
      started_form: startedForm,
      submitted_form: submittedForm,
      selected_interest: selectedInterest,
    } = req.body || {};

    const sessionId = String(rawSessionId || '').trim().slice(0, 80);
    if (!sessionId) {
      return res.status(400).json({ success: false, message: 'session_id wajib diisi.' });
    }

    const clampedScroll = Math.max(0, Math.min(100, parseInt(maxScrollPct, 10) || 0));
    const clampedDelta = Math.max(0, Math.min(60, parseInt(activeDelta, 10) || 0));
    const cleanSource = source ? String(source).trim().slice(0, 80) : 'Organik / Langsung';
    const cleanReferrer = referrer ? String(referrer).trim().slice(0, 255) : null;
    const cleanDevice = deviceType === 'mobile' ? 'mobile' : 'desktop';
    const cleanSection = sectionId ? String(sectionId).trim().slice(0, 40) : null;
    const incomingSections = Array.isArray(sectionsSeen)
      ? sectionsSeen.map((s) => String(s).trim().slice(0, 40)).filter(Boolean)
      : [];
    if (cleanSection && !incomingSections.includes(cleanSection)) {
      incomingSections.push(cleanSection);
    }
    const cleanInterest = selectedInterest ? String(selectedInterest).trim().slice(0, 150) : null;

    const tx = await sequelize.transaction();
    try {
      let session = await VisitorSession.findOne({
        where: { session_id: sessionId },
        transaction: tx,
        lock: tx.LOCK.UPDATE,
      });
      if (!session) {
        const merged = Array.from(new Set(['hero', ...incomingSections]));
        await VisitorSession.create({
          session_id: sessionId,
          source: cleanSource,
          referrer: cleanReferrer,
          device_type: cleanDevice,
          max_scroll_pct: clampedScroll,
          active_seconds: clampedDelta,
          sections_seen_json: merged,
          viewed_form: Boolean(viewedForm),
          started_form: Boolean(startedForm),
          submitted_form: Boolean(submittedForm),
          selected_interest: cleanInterest,
        }, { transaction: tx });
      } else {
        const existing = parseSections(session.sections_seen_json);
        const merged = Array.from(new Set(['hero', ...existing, ...incomingSections]));
        await session.update({
          device_type: cleanDevice,
          max_scroll_pct: Math.max(session.max_scroll_pct || 0, clampedScroll),
          active_seconds: Math.min(3600, (session.active_seconds || 0) + clampedDelta),
          sections_seen_json: merged,
          viewed_form: Boolean(session.viewed_form || viewedForm),
          started_form: Boolean(session.started_form || startedForm),
          submitted_form: Boolean(session.submitted_form || submittedForm),
          selected_interest: cleanInterest || session.selected_interest,
        }, { transaction: tx });
      }
      await tx.commit();
    } catch (txErr) {
      if (!tx.finished) await tx.rollback();
      throw txErr;
    }

    const io = req.app.get('io');
    if (io) {
      io.to('admin').emit('analytics:updated', { session_id: sessionId });
    }

    return res.json({ success: true });
  } catch (err) {
    console.error('trackVisitorEvent error:', err.message);
    return res.status(500).json({ success: false, message: 'Gagal mencatat analitik pengunjung.' });
  }
}

function getRangeStart(range) {
  const now = Date.now();
  switch (range) {
    case '24h':
      return new Date(now - 24 * 60 * 60 * 1000);
    case '7d':
      return new Date(now - 7 * 24 * 60 * 60 * 1000);
    case '14d':
      return new Date(now - 14 * 24 * 60 * 60 * 1000);
    case '30d':
      return new Date(now - 30 * 24 * 60 * 60 * 1000);
    default:
      return null;
  }
}

async function getVisitorAnalytics(req, res) {
  try {
    await ensureAnalyticsTable();
    const range = String(req.query.range || 'all');
    const startDt = getRangeStart(range);
    const where = startDt ? { created_at: { [Op.gte]: startDt } } : {};

    const sessions = await VisitorSession.findAll({
      where,
      order: [['created_at', 'ASC']],
    });

    const totalSessions = sessions.length;
    const totalActiveSeconds = sessions.reduce((sum, s) => sum + (s.active_seconds || 0), 0);
    const totalScroll = sessions.reduce((sum, s) => sum + (s.max_scroll_pct || 0), 0);

    const avgActiveSeconds = totalSessions ? Math.round(totalActiveSeconds / totalSessions) : 0;
    const avgScrollPct = totalSessions ? Math.round(totalScroll / totalSessions) : 0;

    const formViews = sessions.filter((s) => s.viewed_form).length;
    const formStarts = sessions.filter((s) => s.started_form).length;
    const formSubmits = sessions.filter((s) => s.submitted_form).length;

    const pct = (part, whole) => (whole > 0 ? Number(((part / whole) * 100).toFixed(1)) : 0);

    const formFunnel = [
      { step: '1. Kunjungan Website', count: totalSessions, total: totalSessions, pct: totalSessions ? 100 : 0 },
      { step: '2. Melihat Formulir', count: formViews, total: totalSessions, pct: pct(formViews, totalSessions) },
      { step: '3. Mulai Mengisi Formulir', count: formStarts, total: totalSessions, pct: pct(formStarts, totalSessions) },
      { step: '4. Berhasil Kirim Pendaftaran', count: formSubmits, total: totalSessions, pct: pct(formSubmits, totalSessions) },
    ];

    const sectionScroll = TRACKED_SECTIONS.map((sec) => {
      const count = sessions.filter((s) => {
        const list = parseSections(s.sections_seen_json);
        return sec.key === 'hero' ? true : list.includes(sec.key);
      }).length;
      return {
        key: sec.key,
        label: sec.label,
        count,
        total: totalSessions,
        pct: pct(count, totalSessions),
      };
    });

    const interestCounts = {};
    const sourceCounts = {};
    const hourCounts = {};
    const dailyMap = {};

    sessions.forEach((s) => {
      if (s.selected_interest) {
        interestCounts[s.selected_interest] = (interestCounts[s.selected_interest] || 0) + 1;
      }
      const src = s.source || 'Organik / Langsung';
      sourceCounts[src] = (sourceCounts[src] || 0) + 1;

      const dt = new Date(s.created_at);
      const wibMs = dt.getTime() + 7 * 60 * 60 * 1000;
      const wibDate = new Date(wibMs);
      const hour = String(wibDate.getUTCHours()).padStart(2, '0');
      if (s.submitted_form || s.started_form) {
        hourCounts[hour] = (hourCounts[hour] || 0) + 1;
      }

      const dateKey = wibDate.toISOString().slice(0, 10);
      if (!dailyMap[dateKey]) {
        dailyMap[dateKey] = {
          date: dateKey,
          label: wibDate.toLocaleDateString('id-ID', { day: 'numeric', month: 'short', timeZone: 'UTC' }),
          visitors: 0,
          formViews: 0,
          submits: 0,
        };
      }
      dailyMap[dateKey].visitors += 1;
      if (s.viewed_form) dailyMap[dateKey].formViews += 1;
      if (s.submitted_form) dailyMap[dateKey].submits += 1;
    });

    const totalInterestClicks = Object.values(interestCounts).reduce((a, b) => a + b, 0);
    const interestRanking = Object.entries(interestCounts)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5)
      .map(([label, count]) => ({
        label,
        count,
        pct: pct(count, totalInterestClicks || totalSessions),
      }));

    const sourceBreakdown = Object.entries(sourceCounts)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5)
      .map(([name, count]) => ({
        name,
        count,
        pct: pct(count, totalSessions),
      }));

    const peakEntry = Object.entries(hourCounts).sort((a, b) => b[1] - a[1])[0];
    const peakHour = peakEntry ? `${peakEntry[0]}:00 WIB` : 'Belum ada data';

    return res.json({
      success: true,
      data: {
        range,
        summary: {
          totalSessions,
          avgActiveSeconds,
          avgScrollPct,
          formViews,
          formStarts,
          formSubmits,
          formConversionRate: pct(formSubmits, formViews),
          visitorToSubmitRate: pct(formSubmits, totalSessions),
          mobileCount: sessions.filter((s) => s.device_type === 'mobile').length,
          desktopCount: sessions.filter((s) => s.device_type !== 'mobile').length,
        },
        formFunnel,
        sectionScroll,
        interestRanking,
        sourceBreakdown,
        peakHour,
        dailySeries: Object.values(dailyMap),
      },
    });
  } catch (err) {
    console.error('getVisitorAnalytics error:', err);
    return res.status(500).json({ success: false, message: 'Gagal memuat analitik pengunjung.' });
  }
}

module.exports = {
  trackVisitorEvent,
  getVisitorAnalytics,
};
