const { Op } = require('sequelize');
const {
  ExamResult,
  ExamAttempt,
  User,
  ExamBatch,
  ExamPeriod,
  SystemSetting,
  BatchDummyEntry,
  DummyParticipant,
} = require('../models');

function compareRankingEntries(a, b) {
  if (b.total_score !== a.total_score) return b.total_score - a.total_score;
  if (b.tkp_score !== a.tkp_score) return b.tkp_score - a.tkp_score;
  if (b.tiu_score !== a.tiu_score) return b.tiu_score - a.tiu_score;
  if (b.twk_score !== a.twk_score) return b.twk_score - a.twk_score;
  return (a.completion_seconds ?? 999999) - (b.completion_seconds ?? 999999);
}

async function getBatchRanking(req, res) {
  try {
    const isPublicRow = await SystemSetting.findOne({ where: { setting_key: 'leaderboard_public' } });
    const isAdmin = req.user?.roles?.some((r) => r !== 'PARTICIPANT');
    if (isPublicRow?.setting_value === 'false' && !isAdmin) {
      return res.status(403).json({ success: false, message: 'Leaderboard saat ini disembunyikan oleh admin.' });
    }

    const [results, dummyEntries] = await Promise.all([
      ExamResult.findAll({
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
      }),
      BatchDummyEntry.findAll({
        where: { batch_id: req.params.batchId, status: 'SUBMITTED' },
        include: [
          { model: DummyParticipant, as: 'dummyParticipant', attributes: ['id', 'full_name', 'slot_index'] },
          { model: ExamBatch, as: 'batch', attributes: ['id', 'name', 'exam_date'] },
        ],
      }),
    ]);

    const combined = [
      ...results.map((r) => ({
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
        ...(isAdmin ? { is_dummy: false } : {}),
      })),
      ...dummyEntries.map((d) => ({
        user_id: `dummy-${d.dummy_participant_id}`,
        full_name: d.dummyParticipant?.full_name || 'Peserta',
        email: undefined,
        whatsapp: undefined,
        twk_score: d.twk_score,
        tiu_score: d.tiu_score,
        tkp_score: d.tkp_score,
        total_score: d.total_score,
        passed_all: d.passed_all,
        completion_seconds: d.completion_seconds,
        batch_name: d.batch?.name,
        ...(isAdmin ? { is_dummy: true } : {}),
      })),
    ];

    combined.sort(compareRankingEntries);
    const ranked = combined.map((item, idx) => ({ rank: idx + 1, ...item }));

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

    const [results, periodBatches] = await Promise.all([
      ExamResult.findAll({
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
      }),
      ExamBatch.findAll({
        where: { period_id: period.id },
        attributes: ['id'],
        raw: true,
      }),
    ]);

    const periodBatchIds = periodBatches.map((b) => b.id);
    const dummyEntries =
      periodBatchIds.length > 0
        ? await BatchDummyEntry.findAll({
            where: { batch_id: { [Op.in]: periodBatchIds }, status: 'SUBMITTED' },
            include: [{ model: DummyParticipant, as: 'dummyParticipant', attributes: ['id', 'full_name'] }],
            order: [
              ['total_score', 'DESC'],
              ['tkp_score', 'DESC'],
              ['tiu_score', 'DESC'],
              ['twk_score', 'DESC'],
              ['completion_seconds', 'ASC'],
            ],
          })
        : [];

    // Aggregate per participant using period.ranking_method (BEST_SCORE / AVERAGE_SCORE / LATEST_SCORE)
    const byParticipant = new Map();
    for (const r of results) {
      const key = `real:${r.user_id}`;
      if (!byParticipant.has(key)) byParticipant.set(key, { userId: r.user_id, isDummy: false, name: r.user?.full_name || 'Peserta', list: [] });
      byParticipant.get(key).list.push(r);
    }
    for (const d of dummyEntries) {
      const key = `dummy:${d.dummy_participant_id}`;
      if (!byParticipant.has(key)) {
        byParticipant.set(key, {
          userId: `dummy-${d.dummy_participant_id}`,
          isDummy: true,
          name: d.dummyParticipant?.full_name || 'Peserta',
          list: [],
        });
      }
      byParticipant.get(key).list.push(d);
    }

    const aggregated = [];
    for (const group of byParticipant.values()) {
      const list = [...group.list].sort(compareRankingEntries);
      let chosen = list[0];
      const avgTotal = Math.round(list.reduce((s, x) => s + x.total_score, 0) / list.length);
      if (period.ranking_method === 'LATEST_SCORE') {
        chosen = [...list].sort((a, b) => new Date(b.created_at) - new Date(a.created_at))[0];
      }
      aggregated.push({
        user_id: group.userId,
        full_name: group.name,
        attempt_count: list.length,
        best_score: list[0].total_score,
        average_score: avgTotal,
        twk_score: chosen.twk_score,
        tiu_score: chosen.tiu_score,
        tkp_score: chosen.tkp_score,
        total_score: period.ranking_method === 'AVERAGE_SCORE' ? avgTotal : chosen.total_score,
        completion_seconds: chosen.completion_seconds,
        passed_all: chosen.passed_all,
        ...(isAdmin ? { is_dummy: group.isDummy } : {}),
      });
    }

    aggregated.sort(compareRankingEntries);

    const ranked = aggregated.map((item, idx) => ({ rank: idx + 1, ...item }));
    return res.json({ success: true, data: ranked });
  } catch (err) {
    console.error('getPeriodRanking error:', err);
    return res.status(500).json({ success: false, message: 'Gagal memuat ranking periode.' });
  }
}

module.exports = { getBatchRanking, getPeriodRanking };
