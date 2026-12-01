const { Op } = require('sequelize');
const { ExamResult, ExamAttempt, User, ExamBatch, ExamPeriod, SystemSetting } = require('../models');

async function getBatchRanking(req, res) {
  try {
    const isPublicRow = await SystemSetting.findOne({ where: { setting_key: 'leaderboard_public' } });
    const isAdmin = req.user?.roles?.some((r) => r !== 'PARTICIPANT');
    if (isPublicRow?.setting_value === 'false' && !isAdmin) {
      return res.status(403).json({ success: false, message: 'Leaderboard saat ini disembunyikan oleh admin.' });
    }

    const results = await ExamResult.findAll({
      where: { batch_id: req.params.batchId },
      include: [
        {
          model: ExamAttempt,
          as: 'attempt',
          attributes: ['id', 'status'],
          where: { status: { [Op.in]: ['SUBMITTED', 'AUTO_SUBMITTED'] } },
          required: true,
        },
        { model: User, as: 'user', attributes: ['id', 'full_name', 'email', 'whatsapp'] },
        { model: ExamBatch, as: 'batch', attributes: ['id', 'name', 'exam_date'] },
      ],
      order: [
        ['total_score', 'DESC'],
        ['tkp_score', 'DESC'],
        ['tiu_score', 'DESC'],
        ['twk_score', 'DESC'],
        ['completion_seconds', 'ASC'],
      ],
    });

    const ranked = results.map((r, idx) => ({
      rank: idx + 1,
      user_id: r.user_id,
      full_name: r.user?.full_name || 'Peserta',
      email: isAdmin ? r.user?.email : undefined,
      whatsapp: isAdmin ? r.user?.whatsapp : undefined,
      twk_score: r.twk_score,
      tiu_score: r.tiu_score,
      tkp_score: r.tkp_score,
      total_score: r.total_score,
      passed_all: r.passed_all,
      completion_seconds: r.completion_seconds,
      batch_name: r.batch?.name,
    }));

    return res.json({ success: true, data: ranked });
  } catch (err) {
    console.error('getBatchRanking error:', err);
    return res.status(500).json({ success: false, message: 'Gagal memuat ranking batch.' });
  }
}

async function getPeriodRanking(req, res) {
  try {
    const isPublicRow = await SystemSetting.findOne({ where: { setting_key: 'leaderboard_public' } });
    const isAdmin = req.user?.roles?.some((r) => r !== 'PARTICIPANT');
    if (isPublicRow?.setting_value === 'false' && !isAdmin) {
      return res.status(403).json({ success: false, message: 'Leaderboard saat ini disembunyikan oleh admin.' });
    }

    const period = await ExamPeriod.findByPk(req.params.periodId);
    if (!period) return res.status(404).json({ success: false, message: 'Periode tidak ditemukan.' });

    const results = await ExamResult.findAll({
      where: { period_id: period.id },
      include: [
        {
          model: ExamAttempt,
          as: 'attempt',
          attributes: ['id', 'status'],
          where: { status: { [Op.in]: ['SUBMITTED', 'AUTO_SUBMITTED'] } },
          required: true,
        },
        { model: User, as: 'user', attributes: ['id', 'full_name'] },
      ],
      order: [
        ['total_score', 'DESC'],
        ['tkp_score', 'DESC'],
        ['tiu_score', 'DESC'],
        ['twk_score', 'DESC'],
        ['completion_seconds', 'ASC'],
      ],
    });

    // Aggregate per participant using period.ranking_method (BEST_SCORE / AVERAGE_SCORE / LATEST_SCORE)
    const byUser = new Map();
    for (const r of results) {
      if (!byUser.has(r.user_id)) byUser.set(r.user_id, []);
      byUser.get(r.user_id).push(r);
    }

    const aggregated = [];
    for (const [userId, list] of byUser.entries()) {
      let chosen = list[0]; // already sorted DESC by total_score
      const avgTotal = Math.round(list.reduce((s, x) => s + x.total_score, 0) / list.length);
      if (period.ranking_method === 'LATEST_SCORE') {
        chosen = [...list].sort((a, b) => new Date(b.created_at) - new Date(a.created_at))[0];
      }
      aggregated.push({
        user_id: userId,
        full_name: chosen.user?.full_name || 'Peserta',
        attempt_count: list.length,
        best_score: list[0].total_score,
        average_score: avgTotal,
        twk_score: chosen.twk_score,
        tiu_score: chosen.tiu_score,
        tkp_score: chosen.tkp_score,
        total_score: period.ranking_method === 'AVERAGE_SCORE' ? avgTotal : chosen.total_score,
        completion_seconds: chosen.completion_seconds,
        passed_all: chosen.passed_all,
      });
    }

    aggregated.sort((a, b) => {
      if (b.total_score !== a.total_score) return b.total_score - a.total_score;
      if (b.tkp_score !== a.tkp_score) return b.tkp_score - a.tkp_score;
      if (b.tiu_score !== a.tiu_score) return b.tiu_score - a.tiu_score;
      if (b.twk_score !== a.twk_score) return b.twk_score - a.twk_score;
      return a.completion_seconds - b.completion_seconds;
    });

    const ranked = aggregated.map((item, idx) => ({ rank: idx + 1, ...item }));
    return res.json({ success: true, data: ranked });
  } catch (err) {
    console.error('getPeriodRanking error:', err);
    return res.status(500).json({ success: false, message: 'Gagal memuat ranking periode.' });
  }
}

module.exports = { getBatchRanking, getPeriodRanking };
