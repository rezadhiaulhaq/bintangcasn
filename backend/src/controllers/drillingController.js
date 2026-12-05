const { Op, fn, col } = require('sequelize');
const {
  sequelize,
  QuestionCategory,
  QuestionSubcategory,
  Question,
  QuestionOption,
  DrillingSession,
} = require('../models');

const WEIGHTED_CODES = new Set(['TKP', 'MANAJERIAL', 'SOSIOKULTURAL', 'WAWANCARA']);

function safeParseJson(val, fallback) {
  if (val === null || val === undefined) return fallback;
  if (typeof val === 'string') {
    try { return JSON.parse(val); } catch { return fallback; }
  }
  return val;
}

async function getDrillingOptions(req, res) {
  try {
    const categories = await QuestionCategory.findAll({
      include: [{ model: QuestionSubcategory, as: 'subcategories' }],
      order: [['id', 'ASC']],
    });
    const counts = await Question.findAll({
      where: { is_active: true, review_status: 'APPROVED' },
      attributes: ['category_id', [fn('COUNT', col('id')), 'total']],
      group: ['category_id'],
      raw: true,
    });
    const countMap = Object.fromEntries(counts.map((c) => [c.category_id, Number(c.total || 0)]));

    const subCounts = await Question.findAll({
      where: { is_active: true, review_status: 'APPROVED', subcategory_id: { [Op.ne]: null } },
      attributes: ['subcategory_id', [fn('COUNT', col('id')), 'total']],
      group: ['subcategory_id'],
      raw: true,
    });
    const subCountMap = Object.fromEntries(subCounts.map((s) => [s.subcategory_id, Number(s.total || 0)]));

    return res.json({
      success: true,
      data: categories.map((c) => ({
        id: c.id,
        code: c.code,
        name: c.name,
        question_count: countMap[c.id] || 0,
        subcategories: (c.subcategories || []).map((s) => ({
          id: s.id,
          name: s.name,
          question_count: subCountMap[s.id] || 0,
        })),
      })),
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Gagal memuat opsi latihan drilling.' });
  }
}

async function startDrilling(req, res) {
  try {
    const {
      category_code = 'TWK',
      subcategory_id = null,
      difficulty = '',
      question_count = 15,
    } = req.body || {};

    const count = Math.min(30, Math.max(5, parseInt(question_count, 10) || 15));
    const where = { is_active: true, review_status: 'APPROVED' };
    if (subcategory_id) where.subcategory_id = Number(subcategory_id);
    if (difficulty) where.difficulty = difficulty;

    let catInclude = { model: QuestionCategory, as: 'category', attributes: ['code', 'name'] };
    if (category_code && category_code !== 'ALL') {
      const cat = await QuestionCategory.findOne({ where: { code: category_code } });
      if (!cat) return res.status(400).json({ success: false, message: 'Kategori latihan tidak ditemukan.' });
      where.category_id = cat.id;
    }

    const picked = await Question.findAll({
      where,
      include: [catInclude],
      order: [[sequelize.literal('RAND()')]],
      limit: count,
      attributes: ['id'],
    });

    if (picked.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'Belum ada soal aktif untuk filter kategori/subkategori ini.',
      });
    }

    const durationMinutes = Math.max(10, picked.length);
    const session = await DrillingSession.create({
      user_id: req.user.id,
      category_code: category_code || 'ALL',
      subcategory_id: subcategory_id ? Number(subcategory_id) : null,
      difficulty: difficulty || null,
      question_count: picked.length,
      duration_minutes: durationMinutes,
      question_ids_json: picked.map((q) => q.id),
      status: 'IN_PROGRESS',
      started_at: new Date(),
    });

    return res.status(201).json({ success: true, data: session });
  } catch (err) {
    console.error('startDrilling error:', err);
    return res.status(500).json({ success: false, message: 'Gagal memulai sesi drilling.' });
  }
}

async function getMyDrillings(req, res) {
  try {
    const items = await DrillingSession.findAll({
      where: { user_id: req.user.id },
      include: [{ model: QuestionSubcategory, as: 'subcategory', attributes: ['id', 'name'] }],
      order: [['created_at', 'DESC']],
      limit: 30,
    });
    return res.json({ success: true, data: items });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Gagal memuat riwayat drilling.' });
  }
}

async function getDrillingSession(req, res) {
  try {
    const session = await DrillingSession.findOne({
      where: { id: req.params.id, user_id: req.user.id },
      include: [{ model: QuestionSubcategory, as: 'subcategory', attributes: ['id', 'name'] }],
    });
    if (!session) return res.status(404).json({ success: false, message: 'Sesi drilling tidak ditemukan.' });

    const qIds = safeParseJson(session.question_ids_json, []);
    const qs = qIds.length > 0
      ? await Question.findAll({
          where: { id: { [Op.in]: qIds } },
          include: [
            { model: QuestionCategory, as: 'category', attributes: ['code', 'name'] },
            { model: QuestionSubcategory, as: 'subcategory', attributes: ['name'] },
            { model: QuestionOption, as: 'options' },
          ],
        })
      : [];
    const byId = Object.fromEntries(qs.map((q) => [q.id, q]));
    const isCompleted = session.status === 'COMPLETED';
    const userAnswers = safeParseJson(session.answers_json, {});

    const orderedQuestions = qIds
      .map((qid, idx) => {
        const q = byId[qid];
        if (!q) return null;
        const opts = [...(q.options || [])].sort((a, b) => a.option_label.localeCompare(b.option_label));
        return {
          number: idx + 1,
          question_id: q.id,
          category: q.category?.code,
          subcategory: q.subcategory?.name,
          question_text: q.question_text,
          image_url: q.image_url || null,
          ...(isCompleted
            ? {
                explanation: q.explanation,
                video_url: q.video_url || null,
                selected_option: userAnswers[q.id] || null,
              }
            : {}),
          options: opts.map((o) => ({
            option_label: o.option_label,
            option_text: o.option_text,
            image_url: o.image_url || null,
            ...(isCompleted ? { is_correct: o.is_correct, weight: o.weight } : {}),
          })),
        };
      })
      .filter(Boolean);

    return res.json({
      success: true,
      data: {
        session: {
          ...session.toJSON(),
          question_ids_json: qIds,
          answers_json: userAnswers,
        },
        questions: orderedQuestions,
      },
    });
  } catch (err) {
    console.error('getDrillingSession error:', err);
    return res.status(500).json({ success: false, message: 'Gagal memuat detail sesi drilling.' });
  }
}

async function submitDrilling(req, res) {
  try {
    const session = await DrillingSession.findOne({
      where: { id: req.params.id, user_id: req.user.id },
    });
    if (!session) return res.status(404).json({ success: false, message: 'Sesi drilling tidak ditemukan.' });
    if (session.status === 'COMPLETED') {
      return res.json({ success: true, data: session });
    }

    const answers = req.body?.answers || {};
    const qIds = safeParseJson(session.question_ids_json, []);
    const qs = await Question.findAll({
      where: { id: { [Op.in]: qIds } },
      include: [
        { model: QuestionCategory, as: 'category', attributes: ['code'] },
        { model: QuestionOption, as: 'options' },
      ],
    });

    let score = 0;
    let maxScore = 0;
    let correctCount = 0;

    for (const q of qs) {
      const catCode = q.category?.code || 'TWK';
      const isWeighted = WEIGHTED_CODES.has(catCode);
      const qMax = isWeighted ? Math.max(4, ...q.options.map((o) => Number(o.weight || 0))) : 5;
      maxScore += qMax;

      const selected = answers[q.id];
      if (!selected) continue;
      const opt = q.options.find((o) => o.option_label === selected);
      if (!opt) continue;

      if (isWeighted) {
        const w = Number(opt.weight || 0);
        score += w;
        if (w === qMax) correctCount += 1;
      } else if (opt.is_correct) {
        score += 5;
        correctCount += 1;
      }
    }

    await session.update({
      answers_json: answers,
      score,
      max_score: maxScore,
      correct_count: correctCount,
      status: 'COMPLETED',
      completed_at: new Date(),
    });

    return res.json({ success: true, message: 'Latihan drilling selesai & dinilai.', data: session });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Gagal mensubmit latihan drilling.' });
  }
}

module.exports = {
  getDrillingOptions,
  startDrilling,
  getMyDrillings,
  getDrillingSession,
  submitDrilling,
};
