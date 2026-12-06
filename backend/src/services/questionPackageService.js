const { Op } = require('sequelize');
const crypto = require('crypto');
const {
  sequelize,
  ExamBatch,
  QuestionCategory,
  Question,
  ExamPackage,
  ExamPackageQuestion,
} = require('../models');

function shuffleArray(arr) {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = crypto.randomInt(0, i + 1);
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

async function pickQuestionsForCategory(categoryCode, count, tx) {
  const cat = await QuestionCategory.findOne({ where: { code: categoryCode }, transaction: tx });
  if (!cat) throw new Error(`Kategori ${categoryCode} tidak ditemukan.`);

  const candidates = await Question.findAll({
    where: {
      category_id: cat.id,
      is_active: true,
      review_status: 'APPROVED',
    },
    order: [
      ['usage_count', 'ASC'],
      [sequelize.literal('RAND()')],
    ],
    limit: count * 2,
    transaction: tx,
  });

  if (candidates.length < count) {
    throw new Error(`Bank soal ${categoryCode} aktif hanya ${candidates.length}, butuh minimal ${count} soal.`);
  }

  // Balance difficulty while prioritizing low usage_count
  const easy = candidates.filter((q) => q.difficulty === 'EASY');
  const med = candidates.filter((q) => q.difficulty === 'MEDIUM');
  const hard = candidates.filter((q) => q.difficulty === 'HARD');

  const selected = [];
  const usedIds = new Set();

  // Official SKD CPNS TIU proportion: ~30% visual/figural & chart questions (11 out of 35 TIU)
  if (categoryCode === 'TIU' && count >= 20) {
    const visualQuota = Math.min(11, Math.max(8, Math.round(count * 0.31)));
    const visualCandidates = await Question.findAll({
      where: {
        category_id: cat.id,
        is_active: true,
        review_status: 'APPROVED',
        image_url: { [Op.ne]: null },
      },
      order: [
        ['usage_count', 'ASC'],
        [sequelize.literal('RAND()')],
      ],
      limit: visualQuota * 2,
      transaction: tx,
    });
    for (const vq of visualCandidates) {
      if (selected.length >= visualQuota) break;
      selected.push(vq);
      usedIds.add(vq.id);
    }
  }

  const targetEach = Math.floor(count / 3);
  for (const bucket of [easy, med, hard]) {
    for (const q of bucket) {
      if (selected.length >= count) break;
      if (!usedIds.has(q.id) && selected.filter((s) => s.difficulty === q.difficulty).length < targetEach + 2) {
        selected.push(q);
        usedIds.add(q.id);
      }
    }
  }

  for (const q of candidates) {
    if (selected.length >= count) break;
    if (!usedIds.has(q.id)) {
      selected.push(q);
      usedIds.add(q.id);
    }
  }

  return shuffleArray(selected);
}

async function generateOrGetPackageForBatch(batchId, period, tx) {
  // Lock batch row so simultaneous exam starts cannot generate duplicate packages
  await ExamBatch.findByPk(batchId, { transaction: tx, lock: tx.LOCK.UPDATE });

  const existing = await ExamPackage.findOne({
    where: { batch_id: batchId, is_active: true },
    transaction: tx,
  });
  if (existing) return existing;

  let orderedQuestions = [];
  if (
    period &&
    period.exam_type !== 'CPNS_SKD' &&
    Array.isArray(period.category_configs_json) &&
    period.category_configs_json.length > 0
  ) {
    for (const cfg of period.category_configs_json) {
      const cnt = Number(cfg.count || 0);
      if (cnt > 0 && cfg.code) {
        const picked = await pickQuestionsForCategory(cfg.code, cnt, tx);
        orderedQuestions.push(...picked);
      }
    }
  } else {
    const twkCount = period?.twk_count || 30;
    const tiuCount = period?.tiu_count || 35;
    const tkpCount = period?.tkp_count || 45;

    const twkQs = await pickQuestionsForCategory('TWK', twkCount, tx);
    const tiuQs = await pickQuestionsForCategory('TIU', tiuCount, tx);
    const tkpQs = await pickQuestionsForCategory('TKP', tkpCount, tx);

    // Standard CAT BKN order groups TWK -> TIU -> TKP while randomizing within each section
    orderedQuestions = [...twkQs, ...tiuQs, ...tkpQs];
  }

  const pkg = await ExamPackage.create(
    {
      batch_id: batchId,
      package_code: `PKG-${Date.now().toString(36).toUpperCase()}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`,
      total_questions: orderedQuestions.length,
      is_active: true,
    },
    { transaction: tx }
  );

  const pkgRows = orderedQuestions.map((q, idx) => ({
    package_id: pkg.id,
    question_id: q.id,
    question_order: idx + 1,
    option_order_json: shuffleArray(['A', 'B', 'C', 'D', 'E']),
  }));

  await ExamPackageQuestion.bulkCreate(pkgRows, { transaction: tx });

  // Increment usage_count to prevent over-repetition across batches
  await Question.increment(
    { usage_count: 1 },
    {
      where: { id: { [Op.in]: orderedQuestions.map((q) => q.id) } },
      transaction: tx,
    }
  );
  await Question.update(
    { last_used_at: new Date() },
    {
      where: { id: { [Op.in]: orderedQuestions.map((q) => q.id) } },
      transaction: tx,
    }
  );

  return pkg;
}

module.exports = {
  generateOrGetPackageForBatch,
  shuffleArray,
};
