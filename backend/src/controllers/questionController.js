const { Op, fn, col, literal } = require('sequelize');
const ExcelJS = require('exceljs');
const {
  sequelize,
  QuestionCategory,
  QuestionSubcategory,
  Question,
  QuestionOption,
  QuestionReport,
  ExamAnswer,
  User,
} = require('../models');
const { logAudit } = require('../utils/auditLogger');
const { createNotification } = require('../services/notificationService');

async function uploadQuestionMedia(req, res) {
  if (!req.file) {
    return res.status(400).json({ success: false, message: 'File gambar wajib diunggah.' });
  }
  return res.json({
    success: true,
    data: { image_url: `/uploads/images/${req.file.filename}` },
  });
}

async function createSubcategory(req, res) {
  try {
    const { category_code, name, description } = req.body;
    const cat = await QuestionCategory.findOne({ where: { code: category_code } });
    if (!cat) return res.status(400).json({ success: false, message: 'Kategori tidak valid.' });
    if (!name || !name.trim()) return res.status(400).json({ success: false, message: 'Nama subkategori wajib diisi.' });

    const [sub, created] = await QuestionSubcategory.findOrCreate({
      where: { category_id: cat.id, name: name.trim() },
      defaults: { category_id: cat.id, name: name.trim(), description: description || null },
    });
    if (!created) {
      return res.status(409).json({ success: false, message: 'Subkategori sudah ada pada kategori ini.' });
    }
    return res.status(201).json({ success: true, message: 'Subkategori ditambahkan.', data: sub });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Gagal menambahkan subkategori.' });
  }
}

async function deleteSubcategory(req, res) {
  try {
    const sub = await QuestionSubcategory.findByPk(req.params.id);
    if (!sub) return res.status(404).json({ success: false, message: 'Subkategori tidak ditemukan.' });
    await Question.update({ subcategory_id: null }, { where: { subcategory_id: sub.id } });
    await sub.destroy();
    return res.json({ success: true, message: 'Subkategori dihapus.' });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Gagal menghapus subkategori.' });
  }
}

async function getCategories(req, res) {
  try {
    const categories = await QuestionCategory.findAll({
      include: [{ model: QuestionSubcategory, as: 'subcategories' }],
      order: [['id', 'ASC']],
    });
    return res.json({ success: true, data: categories });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Gagal mengambil kategori soal.' });
  }
}

async function getQuestionStats(req, res) {
  try {
    const categories = await QuestionCategory.findAll();
    const stats = [];
    for (const c of categories) {
      const total = await Question.count({ where: { category_id: c.id } });
      const active = await Question.count({ where: { category_id: c.id, is_active: true } });
      const noExplanation = await Question.count({
        where: {
          category_id: c.id,
          [Op.or]: [{ explanation: null }, { explanation: '' }],
        },
      });
      stats.push({ code: c.code, name: c.name, total, active, noExplanation });
    }
    return res.json({ success: true, data: stats });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Gagal mengambil statistik bank soal.' });
  }
}

async function listQuestions(req, res) {
  try {
    const {
      page = 1,
      limit = 20,
      category,
      difficulty,
      search,
      no_explanation,
      is_active,
    } = req.query;

    const where = {};
    if (difficulty) where.difficulty = difficulty;
    if (is_active !== undefined && is_active !== '') where.is_active = is_active === 'true';
    if (no_explanation === 'true') {
      where[Op.or] = [{ explanation: null }, { explanation: '' }];
    }
    if (search) {
      where.question_text = { [Op.like]: `%${search}%` };
    }

    const catWhere = category ? { code: category } : undefined;
    const offset = (parseInt(page, 10) - 1) * parseInt(limit, 10);

    const { rows, count } = await Question.findAndCountAll({
      where,
      include: [
        { model: QuestionCategory, as: 'category', where: catWhere, required: !!catWhere },
        { model: QuestionSubcategory, as: 'subcategory' },
        { model: QuestionOption, as: 'options' },
      ],
      distinct: true,
      limit: parseInt(limit, 10),
      offset,
      order: [['created_at', 'DESC']],
    });

    const qIds = rows.map((q) => q.id);
    let analyticsMap = {};
    if (qIds.length > 0) {
      const stats = await ExamAnswer.findAll({
        where: {
          question_id: { [Op.in]: qIds },
          score_awarded: { [Op.ne]: null },
        },
        attributes: [
          'question_id',
          [fn('COUNT', col('id')), 'attempts'],
          [fn('SUM', literal('CASE WHEN score_awarded = 5 THEN 1 ELSE 0 END')), 'full_count'],
        ],
        group: ['question_id'],
        raw: true,
      });
      analyticsMap = Object.fromEntries(
        stats.map((s) => {
          const att = Number(s.attempts || 0);
          const full = Number(s.full_count || 0);
          return [s.question_id, { answer_count: att, correct_rate: att > 0 ? Math.round((full / att) * 100) : null }];
        })
      );
    }

    const enrichedItems = rows.map((q) => ({
      ...q.toJSON(),
      answer_count: analyticsMap[q.id]?.answer_count || 0,
      correct_rate: analyticsMap[q.id]?.correct_rate ?? null,
    }));

    return res.json({
      success: true,
      data: {
        items: enrichedItems,
        total: count,
        page: parseInt(page, 10),
        totalPages: Math.ceil(count / parseInt(limit, 10)),
      },
    });
  } catch (err) {
    console.error('listQuestions error:', err);
    return res.status(500).json({ success: false, message: 'Gagal memuat bank soal.' });
  }
}

async function createQuestion(req, res) {
  const tx = await sequelize.transaction();
  try {
    const {
      category_code,
      subcategory_id,
      difficulty = 'MEDIUM',
      question_text,
      image_url,
      video_url,
      explanation,
      reference_source,
      tags,
      is_active = true,
      options,
    } = req.body;

    const category = await QuestionCategory.findOne({ where: { code: category_code }, transaction: tx });
    if (!category) {
      await tx.rollback();
      return res.status(400).json({ success: false, message: 'Kategori soal tidak valid.' });
    }
    if (!Array.isArray(options) || options.length !== 5) {
      await tx.rollback();
      return res.status(400).json({ success: false, message: 'Soal wajib memiliki tepat 5 pilihan (A–E).' });
    }

    const question = await Question.create(
      {
        category_id: category.id,
        subcategory_id: subcategory_id || null,
        difficulty,
        question_text,
        image_url: image_url || null,
        video_url: video_url || null,
        explanation,
        reference_source,
        tags,
        is_active,
        review_status: 'APPROVED',
        created_by: req.user.id,
      },
      { transaction: tx }
    );

    const optRows = options.map((o) => ({
      question_id: question.id,
      option_label: o.option_label,
      option_text: o.option_text,
      image_url: o.image_url || null,
      is_correct: ['TKP', 'MANAJERIAL', 'SOSIOKULTURAL', 'WAWANCARA'].includes(category.code)
        ? Number(o.weight) >= 4
        : Boolean(o.is_correct),
      weight: ['TKP', 'MANAJERIAL', 'SOSIOKULTURAL', 'WAWANCARA'].includes(category.code)
        ? Number(o.weight || 1)
        : o.is_correct
          ? 5
          : 0,
    }));

    await QuestionOption.bulkCreate(optRows, { transaction: tx });

    await logAudit({
      userId: req.user.id,
      action: 'QUESTION_CREATED',
      entityType: 'Question',
      entityId: question.id,
      ipAddress: req.ip,
      transaction: tx,
    });

    await tx.commit();
    return res.status(201).json({ success: true, message: 'Soal berhasil ditambahkan.', data: question });
  } catch (err) {
    if (!tx.finished) await tx.rollback();
    console.error('createQuestion error:', err);
    return res.status(500).json({ success: false, message: 'Gagal menambahkan soal.' });
  }
}

async function updateQuestion(req, res) {
  const tx = await sequelize.transaction();
  try {
    const question = await Question.findByPk(req.params.id, {
      include: [{ model: QuestionCategory, as: 'category' }],
      transaction: tx,
    });
    if (!question) {
      await tx.rollback();
      return res.status(404).json({ success: false, message: 'Soal tidak ditemukan.' });
    }

    const {
      subcategory_id,
      difficulty,
      question_text,
      image_url,
      video_url,
      explanation,
      reference_source,
      tags,
      is_active,
      options,
    } = req.body;

    await question.update(
      {
        subcategory_id: subcategory_id !== undefined ? subcategory_id || null : question.subcategory_id,
        difficulty: difficulty || question.difficulty,
        question_text: question_text || question.question_text,
        image_url: image_url !== undefined ? image_url || null : question.image_url,
        video_url: video_url !== undefined ? video_url || null : question.video_url,
        explanation: explanation !== undefined ? explanation : question.explanation,
        reference_source: reference_source !== undefined ? reference_source : question.reference_source,
        tags: tags !== undefined ? tags : question.tags,
        is_active: is_active !== undefined ? is_active : question.is_active,
        updated_by: req.user.id,
      },
      { transaction: tx }
    );

    if (Array.isArray(options) && options.length === 5) {
      await QuestionOption.destroy({ where: { question_id: question.id }, transaction: tx });
      const isTkp = question.category.code === 'TKP';
      await QuestionOption.bulkCreate(
        options.map((o) => ({
          question_id: question.id,
          option_label: o.option_label,
          option_text: o.option_text,
          image_url: o.image_url || null,
          is_correct: isTkp ? Number(o.weight) === 5 : Boolean(o.is_correct),
          weight: isTkp ? Number(o.weight || 1) : o.is_correct ? 5 : 0,
        })),
        { transaction: tx }
      );
    }

    await logAudit({
      userId: req.user.id,
      action: 'QUESTION_UPDATED',
      entityType: 'Question',
      entityId: question.id,
      ipAddress: req.ip,
      transaction: tx,
    });

    await tx.commit();
    return res.json({ success: true, message: 'Soal berhasil diperbarui.' });
  } catch (err) {
    if (!tx.finished) await tx.rollback();
    return res.status(500).json({ success: false, message: 'Gagal memperbarui soal.' });
  }
}

async function deleteQuestion(req, res) {
  try {
    const question = await Question.findByPk(req.params.id);
    if (!question) return res.status(404).json({ success: false, message: 'Soal tidak ditemukan.' });
    await question.destroy();
    await logAudit({
      userId: req.user.id,
      action: 'QUESTION_DELETED',
      entityType: 'Question',
      entityId: req.params.id,
      ipAddress: req.ip,
    });
    return res.json({ success: true, message: 'Soal berhasil diarsipkan/dihapus.' });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Gagal menghapus soal.' });
  }
}

async function downloadImportTemplate(req, res) {
  try {
    const workbook = new ExcelJS.Workbook();
    const sheet = workbook.addWorksheet('Template Import Soal');

    sheet.columns = [
      { header: 'Kategori (TWK/TIU/TKP)', key: 'category', width: 22 },
      { header: 'Subkategori', key: 'subcategory', width: 24 },
      { header: 'Tingkat Kesulitan (EASY/MEDIUM/HARD)', key: 'difficulty', width: 32 },
      { header: 'Pertanyaan', key: 'question_text', width: 50 },
      { header: 'Opsi A', key: 'opt_a', width: 30 },
      { header: 'Opsi B', key: 'opt_b', width: 30 },
      { header: 'Opsi C', key: 'opt_c', width: 30 },
      { header: 'Opsi D', key: 'opt_d', width: 30 },
      { header: 'Opsi E', key: 'opt_e', width: 30 },
      { header: 'Kunci TWK/TIU (A-E)', key: 'correct_option', width: 22 },
      { header: 'Bobot TKP (A,B,C,D,E)', key: 'tkp_weights', width: 24 },
      { header: 'Pembahasan', key: 'explanation', width: 45 },
      { header: 'Referensi', key: 'reference_source', width: 28 },
      { header: 'Tag', key: 'tags', width: 20 },
    ];

    sheet.getRow(1).font = { bold: true, color: { argb: 'FFFFFFFF' } };
    sheet.getRow(1).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1E3A8A' } };
    sheet.views = [{ state: 'frozen', ySplit: 1 }];

    sheet.addRow({
      category: 'TWK',
      subcategory: 'Pancasila',
      difficulty: 'MEDIUM',
      question_text: 'Contoh soal TWK: Pancasila disahkan sebagai dasar negara pada tanggal...',
      opt_a: '17 Agustus 1945',
      opt_b: '18 Agustus 1945',
      opt_c: '1 Juni 1945',
      opt_d: '22 Juni 1945',
      opt_e: '29 Mei 1945',
      correct_option: 'B',
      tkp_weights: '',
      explanation: 'Pancasila disahkan oleh PPKI pada 18 Agustus 1945 bersamaan dengan UUD 1945.',
      reference_source: 'Sejarah PPKI',
      tags: 'pancasila,ppki',
    });

    sheet.addRow({
      category: 'TKP',
      subcategory: 'Pelayanan Publik',
      difficulty: 'MEDIUM',
      question_text: 'Contoh soal TKP: Ketika sistem antrean mengalami gangguan saat jam sibuk, sikap Anda...',
      opt_a: 'Menunggu teknisi tanpa memberi info ke warga',
      opt_b: 'Menginformasikan kendala secara santun dan mencatat antrean manual sementara',
      opt_c: 'Menutup loket pelayanan hingga besok',
      opt_d: 'Meminta warga pulang',
      opt_e: 'Menyalahkan bagian IT di depan umum',
      correct_option: '',
      tkp_weights: '2,5,1,1,1',
      explanation: 'Pelayanan publik menuntut solusi cepat dan komunikasi empatik.',
      reference_source: 'Pelayanan Publik ASN',
      tags: 'tkp,pelayanan',
    });

    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', 'attachment; filename=template_import_soal_cpns.xlsx');
    await workbook.xlsx.write(res);
    res.end();
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Gagal membuat template Excel.' });
  }
}

async function importQuestionsExcel(req, res) {
  if (!req.file) {
    return res.status(400).json({ success: false, message: 'File Excel wajib diunggah.' });
  }

  const tx = await sequelize.transaction();
  try {
    const workbook = new ExcelJS.Workbook();
    await workbook.xlsx.load(req.file.buffer);
    const sheet = workbook.worksheets[0];
    if (!sheet) {
      await tx.rollback();
      return res.status(400).json({ success: false, message: 'Worksheet Excel kosong.' });
    }

    const categories = await QuestionCategory.findAll({ transaction: tx });
    const catByCode = Object.fromEntries(categories.map((c) => [c.code, c]));

    let importedCount = 0;
    const errors = [];

    for (let rowNum = 2; rowNum <= sheet.rowCount; rowNum++) {
      const row = sheet.getRow(rowNum);
      const catCode = String(row.getCell(1).value || '').trim().toUpperCase();
      if (!catCode) continue;

      const cat = catByCode[catCode];
      if (!cat) {
        errors.push(`Baris ${rowNum}: Kategori '${catCode}' tidak valid.`);
        continue;
      }

      const subName = String(row.getCell(2).value || '').trim();
      let subId = null;
      if (subName) {
        const [sub] = await QuestionSubcategory.findOrCreate({
          where: { category_id: cat.id, name: subName },
          defaults: { category_id: cat.id, name: subName },
          transaction: tx,
        });
        subId = sub.id;
      }

      const difficulty = ['EASY', 'MEDIUM', 'HARD'].includes(String(row.getCell(3).value || '').trim().toUpperCase())
        ? String(row.getCell(3).value).trim().toUpperCase()
        : 'MEDIUM';
      const questionText = String(row.getCell(4).value || '').trim();
      const optsText = [5, 6, 7, 8, 9].map((c) => String(row.getCell(c).value || '').trim());

      if (!questionText || optsText.some((t) => !t)) {
        errors.push(`Baris ${rowNum}: Pertanyaan atau salah satu opsi A–E kosong.`);
        continue;
      }

      const correctOpt = String(row.getCell(10).value || '').trim().toUpperCase();
      const tkpWeightsStr = String(row.getCell(11).value || '').trim();

      let optionsPayload = [];
      if (catCode === 'TKP') {
        const weights = tkpWeightsStr.split(',').map((w) => parseInt(w.trim(), 10));
        if (weights.length !== 5 || weights.some((w) => isNaN(w) || w < 1 || w > 5)) {
          errors.push(`Baris ${rowNum}: Bobot TKP harus 5 angka (1-5) dipisah koma, contoh: 2,5,3,1,4.`);
          continue;
        }
        optionsPayload = ['A', 'B', 'C', 'D', 'E'].map((lbl, idx) => ({
          option_label: lbl,
          option_text: optsText[idx],
          is_correct: weights[idx] === 5,
          weight: weights[idx],
        }));
      } else {
        if (!['A', 'B', 'C', 'D', 'E'].includes(correctOpt)) {
          errors.push(`Baris ${rowNum}: Kunci jawaban TWK/TIU harus A, B, C, D, atau E.`);
          continue;
        }
        optionsPayload = ['A', 'B', 'C', 'D', 'E'].map((lbl, idx) => ({
          option_label: lbl,
          option_text: optsText[idx],
          is_correct: lbl === correctOpt,
          weight: lbl === correctOpt ? 5 : 0,
        }));
      }

      const q = await Question.create(
        {
          category_id: cat.id,
          subcategory_id: subId,
          difficulty,
          question_text: questionText,
          image_url: String(row.getCell(15).value || '').trim() || null,
          explanation: String(row.getCell(12).value || '').trim() || null,
          reference_source: String(row.getCell(13).value || '').trim() || null,
          tags: String(row.getCell(14).value || '').trim() || null,
          is_active: true,
          review_status: 'APPROVED',
          created_by: req.user.id,
        },
        { transaction: tx }
      );

      await QuestionOption.bulkCreate(
        optionsPayload.map((o) => ({ ...o, question_id: q.id })),
        { transaction: tx }
      );
      importedCount++;
    }

    await logAudit({
      userId: req.user.id,
      action: 'QUESTIONS_IMPORTED_EXCEL',
      entityType: 'Question',
      details: { importedCount, errorCount: errors.length },
      ipAddress: req.ip,
      transaction: tx,
    });

    await tx.commit();
    return res.json({
      success: true,
      message: `${importedCount} soal berhasil diimpor.`,
      data: { importedCount, errors },
    });
  } catch (err) {
    if (!tx.finished) await tx.rollback();
    console.error('importQuestionsExcel error:', err);
    return res.status(500).json({ success: false, message: 'Gagal mengimpor file Excel.' });
  }
}

async function exportQuestionsExcel(req, res) {
  try {
    const questions = await Question.findAll({
      include: [
        { model: QuestionCategory, as: 'category' },
        { model: QuestionSubcategory, as: 'subcategory' },
        { model: QuestionOption, as: 'options' },
      ],
      order: [['created_at', 'DESC']],
    });

    const workbook = new ExcelJS.Workbook();
    const sheet = workbook.addWorksheet('Bank Soal CPNS');
    sheet.columns = [
      { header: 'Kategori (TWK/TIU/TKP)', key: 'cat', width: 22 },
      { header: 'Subkategori', key: 'sub', width: 24 },
      { header: 'Tingkat Kesulitan (EASY/MEDIUM/HARD)', key: 'diff', width: 32 },
      { header: 'Pertanyaan', key: 'q', width: 55 },
      { header: 'Opsi A', key: 'opt_a', width: 30 },
      { header: 'Opsi B', key: 'opt_b', width: 30 },
      { header: 'Opsi C', key: 'opt_c', width: 30 },
      { header: 'Opsi D', key: 'opt_d', width: 30 },
      { header: 'Opsi E', key: 'opt_e', width: 30 },
      { header: 'Kunci TWK/TIU (A-E)', key: 'correct_option', width: 22 },
      { header: 'Bobot TKP (A,B,C,D,E)', key: 'tkp_weights', width: 24 },
      { header: 'Pembahasan', key: 'explanation', width: 45 },
      { header: 'Referensi', key: 'reference_source', width: 28 },
      { header: 'Tag', key: 'tags', width: 20 },
      { header: 'Gambar Soal (URL)', key: 'image_url', width: 28 },
    ];
    sheet.getRow(1).font = { bold: true, color: { argb: 'FFFFFFFF' } };
    sheet.getRow(1).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF0F172A' } };
    sheet.views = [{ state: 'frozen', ySplit: 1 }];

    questions.forEach((q) => {
      const optsByLabel = Object.fromEntries((q.options || []).map((o) => [o.option_label, o]));
      const catCode = q.category?.code || '-';
      const correctOpt = catCode === 'TKP'
        ? ''
        : (q.options || []).find((o) => o.is_correct)?.option_label || '';
      const tkpWeights = catCode === 'TKP'
        ? ['A', 'B', 'C', 'D', 'E'].map((l) => optsByLabel[l]?.weight ?? 1).join(',')
        : '';

      sheet.addRow({
        cat: catCode,
        sub: q.subcategory?.name || '',
        diff: q.difficulty,
        q: q.question_text,
        opt_a: optsByLabel.A?.option_text || '',
        opt_b: optsByLabel.B?.option_text || '',
        opt_c: optsByLabel.C?.option_text || '',
        opt_d: optsByLabel.D?.option_text || '',
        opt_e: optsByLabel.E?.option_text || '',
        correct_option: correctOpt,
        tkp_weights: tkpWeights,
        explanation: q.explanation || '',
        reference_source: q.reference_source || '',
        tags: q.tags || '',
        image_url: q.image_url || '',
      });
    });

    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', `attachment; filename=bank_soal_cpns_${new Date().toISOString().slice(0, 10)}.xlsx`);
    await workbook.xlsx.write(res);
    res.end();
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Gagal mengekspor bank soal.' });
  }
}

async function listQuestionReports(req, res) {
  try {
    const { status } = req.query;
    const where = status ? { status } : {};
    const reports = await QuestionReport.findAll({
      where,
      include: [
        {
          model: Question,
          as: 'question',
          attributes: ['id', 'question_text', 'difficulty', 'category_id'],
          include: [{ model: QuestionCategory, as: 'category', attributes: ['code'] }],
        },
        { model: User, as: 'reporter', attributes: ['id', 'full_name', 'email'] },
      ],
      order: [['created_at', 'DESC']],
      limit: 100,
    });
    const openCount = await QuestionReport.count({ where: { status: 'OPEN' } });
    return res.json({ success: true, data: { items: reports, openCount } });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Gagal memuat laporan soal.' });
  }
}

async function reviewQuestionReport(req, res) {
  try {
    const { status, admin_notes } = req.body;
    if (!['REVIEWED', 'RESOLVED', 'REJECTED'].includes(status)) {
      return res.status(400).json({ success: false, message: 'Status review tidak valid.' });
    }
    const report = await QuestionReport.findByPk(req.params.id);
    if (!report) return res.status(404).json({ success: false, message: 'Laporan tidak ditemukan.' });

    await report.update({
      status,
      admin_notes: admin_notes || null,
      reviewed_by: req.user.id,
      reviewed_at: new Date(),
    });

    createNotification({
      userId: report.user_id,
      title: `Laporan Soal ${status === 'RESOLVED' ? 'Diselesaikan' : status === 'REJECTED' ? 'Ditolak' : 'Ditinjau'}`,
      message: admin_notes || `Laporan soal Anda (${report.reason}) telah ditindaklanjuti oleh tim konten.`,
      type: status === 'RESOLVED' ? 'SUCCESS' : 'INFO',
      linkUrl: report.attempt_id ? `/exam/result/${report.attempt_id}` : '/dashboard/history',
      io: req.app.get('io'),
    }).catch(() => {});

    return res.json({ success: true, message: 'Laporan soal diperbarui.', data: report });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Gagal memperbarui laporan soal.' });
  }
}

module.exports = {
  getCategories,
  getQuestionStats,
  listQuestions,
  createQuestion,
  updateQuestion,
  deleteQuestion,
  uploadQuestionMedia,
  createSubcategory,
  deleteSubcategory,
  downloadImportTemplate,
  importQuestionsExcel,
  exportQuestionsExcel,
  listQuestionReports,
  reviewQuestionReport,
};
