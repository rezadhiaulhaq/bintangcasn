const { Op } = require('sequelize');
const ExcelJS = require('exceljs');
const {
  ExamResult,
  User,
  ExamBatch,
  ExamPeriod,
  ExamAttempt,
  Payment,
  PaymentVerification,
  BatchRegistration,
  BatchDummyEntry,
  DummyParticipant,
} = require('../models');

function styleWorksheet(sheet, headerColor = 'FF0F172A') {
  const headerRow = sheet.getRow(1);
  headerRow.font = { bold: true, color: { argb: 'FFFFFFFF' }, size: 11 };
  headerRow.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: headerColor } };
  headerRow.alignment = { vertical: 'middle', horizontal: 'center' };
  headerRow.height = 24;
  sheet.views = [{ state: 'frozen', ySplit: 1 }];
  sheet.autoFilter = {
    from: { row: 1, column: 1 },
    to: { row: 1, column: sheet.columnCount },
  };
}

async function exportBatchRanking(req, res) {
  try {
    const batch = await ExamBatch.findByPk(req.params.batchId);
    if (!batch) return res.status(404).json({ success: false, message: 'Batch tidak ditemukan.' });

    const [results, dummyEntries] = await Promise.all([
      ExamResult.findAll({
        where: { batch_id: batch.id },
        include: [
          { model: User, as: 'user', attributes: ['full_name', 'email', 'whatsapp'] },
          {
            model: ExamAttempt,
            as: 'attempt',
            attributes: ['status'],
            where: { status: { [Op.in]: ['SUBMITTED', 'AUTO_SUBMITTED'] } },
            required: true,
          },
        ],
      }),
      BatchDummyEntry.findAll({
        where: { batch_id: batch.id, status: 'SUBMITTED' },
        include: [{ model: DummyParticipant, as: 'dummyParticipant', attributes: ['full_name'] }],
      }),
    ]);

    const combinedRows = [
      ...results.map((r) => ({
        name: r.user?.full_name || '-',
        type: 'REAL',
        email: r.user?.email || '-',
        wa: r.user?.whatsapp || '-',
        batch: `${batch.name} (${batch.exam_date})`,
        twk: r.twk_score,
        tiu: r.tiu_score,
        tkp: r.tkp_score,
        total: r.total_score,
        seconds: r.completion_seconds,
        status: r.attempt?.status || 'SUBMITTED',
      })),
      ...dummyEntries.map((d) => ({
        name: d.dummyParticipant?.full_name || '-',
        type: 'DUMMY',
        email: '-',
        wa: '-',
        batch: `${batch.name} (${batch.exam_date})`,
        twk: d.twk_score,
        tiu: d.tiu_score,
        tkp: d.tkp_score,
        total: d.total_score,
        seconds: d.completion_seconds,
        status: 'SUBMITTED',
      })),
    ].sort(
      (a, b) =>
        b.total - a.total ||
        b.tkp - a.tkp ||
        b.tiu - a.tiu ||
        b.twk - a.twk ||
        (a.seconds ?? 999999) - (b.seconds ?? 999999)
    );

    const workbook = new ExcelJS.Workbook();
    const sheet = workbook.addWorksheet('Ranking Batch');
    sheet.columns = [
      { header: 'Ranking', key: 'rank', width: 10 },
      { header: 'Tipe', key: 'type', width: 10 },
      { header: 'Nama Peserta', key: 'name', width: 28 },
      { header: 'Email', key: 'email', width: 28 },
      { header: 'No. WhatsApp', key: 'wa', width: 18 },
      { header: 'Batch', key: 'batch', width: 16 },
      { header: 'TWK', key: 'twk', width: 10 },
      { header: 'TIU', key: 'tiu', width: 10 },
      { header: 'TKP', key: 'tkp', width: 10 },
      { header: 'Nilai Total', key: 'total', width: 14 },
      { header: 'Waktu (Detik)', key: 'seconds', width: 15 },
      { header: 'Status Ujian', key: 'status', width: 16 },
    ];
    styleWorksheet(sheet, 'FF1E3A8A');

    combinedRows.forEach((row, idx) => {
      sheet.addRow({ rank: idx + 1, ...row });
    });

    const fileName = `ranking_${batch.name.toLowerCase().replace(/\s+/g, '_')}_${batch.exam_date}.xlsx`;
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', `attachment; filename=${fileName}`);
    await workbook.xlsx.write(res);
    res.end();
  } catch (err) {
    console.error('exportBatchRanking error:', err);
    return res.status(500).json({ success: false, message: 'Gagal mengekspor ranking batch.' });
  }
}

async function exportPeriodRanking(req, res) {
  try {
    const period = await ExamPeriod.findByPk(req.params.periodId);
    if (!period) return res.status(404).json({ success: false, message: 'Periode tidak ditemukan.' });

    const [results, periodBatches] = await Promise.all([
      ExamResult.findAll({
        where: { period_id: period.id },
        include: [
          { model: User, as: 'user', attributes: ['full_name', 'email', 'whatsapp'] },
          {
            model: ExamAttempt,
            as: 'attempt',
            attributes: ['status'],
            where: { status: { [Op.in]: ['SUBMITTED', 'AUTO_SUBMITTED'] } },
            required: true,
          },
        ],
        order: [
          ['total_score', 'DESC'],
          ['tkp_score', 'DESC'],
          ['tiu_score', 'DESC'],
          ['twk_score', 'DESC'],
          ['completion_seconds', 'ASC'],
        ],
      }),
      ExamBatch.findAll({ where: { period_id: period.id }, attributes: ['id'], raw: true }),
    ]);

    const periodBatchIds = periodBatches.map((b) => b.id);
    const dummyEntries =
      periodBatchIds.length > 0
        ? await BatchDummyEntry.findAll({
            where: { batch_id: { [Op.in]: periodBatchIds }, status: 'SUBMITTED' },
            include: [{ model: DummyParticipant, as: 'dummyParticipant', attributes: ['full_name'] }],
            order: [
              ['total_score', 'DESC'],
              ['tkp_score', 'DESC'],
              ['tiu_score', 'DESC'],
              ['twk_score', 'DESC'],
              ['completion_seconds', 'ASC'],
            ],
          })
        : [];

    const byUser = new Map();
    results.forEach((r) => {
      const k = `real:${r.user_id}`;
      if (!byUser.has(k)) byUser.set(k, { isDummy: false, name: r.user?.full_name || '-', email: r.user?.email || '-', list: [] });
      byUser.get(k).list.push(r);
    });
    dummyEntries.forEach((d) => {
      const k = `dummy:${d.dummy_participant_id}`;
      if (!byUser.has(k)) byUser.set(k, { isDummy: true, name: d.dummyParticipant?.full_name || '-', email: '-', list: [] });
      byUser.get(k).list.push(d);
    });

    const rows = [];
    for (const group of byUser.values()) {
      const sorted = [...group.list].sort(
        (a, b) =>
          b.total_score - a.total_score ||
          b.tkp_score - a.tkp_score ||
          b.tiu_score - a.tiu_score ||
          b.twk_score - a.twk_score ||
          (a.completion_seconds ?? 999999) - (b.completion_seconds ?? 999999)
      );
      const best = sorted[0];
      const avg = Math.round(sorted.reduce((s, x) => s + x.total_score, 0) / sorted.length);
      rows.push({
        type: group.isDummy ? 'DUMMY' : 'REAL',
        name: group.name,
        email: group.email,
        count: sorted.length,
        best_score: best.total_score,
        avg_score: avg,
        twk: best.twk_score,
        tiu: best.tiu_score,
        tkp: best.tkp_score,
        completion_seconds: best.completion_seconds ?? 999999,
      });
    }
    rows.sort(
      (a, b) =>
        b.best_score - a.best_score ||
        b.tkp - a.tkp ||
        b.tiu - a.tiu ||
        b.twk - a.twk ||
        a.completion_seconds - b.completion_seconds
    );

    const workbook = new ExcelJS.Workbook();
    const sheet = workbook.addWorksheet('Ranking Periode');
    sheet.columns = [
      { header: 'Ranking', key: 'rank', width: 10 },
      { header: 'Tipe', key: 'type', width: 10 },
      { header: 'Nama Peserta', key: 'name', width: 28 },
      { header: 'Email', key: 'email', width: 28 },
      { header: 'Jumlah Ujian', key: 'count', width: 14 },
      { header: 'Nilai Terbaik', key: 'best_score', width: 15 },
      { header: 'Rata-rata Nilai', key: 'avg_score', width: 16 },
      { header: 'TWK', key: 'twk', width: 10 },
      { header: 'TIU', key: 'tiu', width: 10 },
      { header: 'TKP', key: 'tkp', width: 10 },
    ];
    styleWorksheet(sheet, 'FF1D4ED8');

    rows.forEach((r, idx) => sheet.addRow({ rank: idx + 1, ...r }));

    const fileName = `ranking_periode_${period.start_date}_sd_${period.end_date}.xlsx`;
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', `attachment; filename=${fileName}`);
    await workbook.xlsx.write(res);
    res.end();
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Gagal mengekspor ranking periode.' });
  }
}

async function exportPayments(req, res) {
  try {
    const payments = await Payment.findAll({
      include: [
        { model: User, as: 'user', attributes: ['full_name', 'email', 'whatsapp'] },
        { model: ExamBatch, as: 'batch', attributes: ['name', 'exam_date'] },
        { model: PaymentVerification, as: 'verifications', include: [{ model: User, as: 'admin', attributes: ['full_name'] }] },
      ],
      order: [['created_at', 'DESC']],
    });

    const workbook = new ExcelJS.Workbook();
    const sheet = workbook.addWorksheet('Laporan Pembayaran');
    sheet.columns = [
      { header: 'Kode Transaksi', key: 'code', width: 24 },
      { header: 'Nama Peserta', key: 'name', width: 26 },
      { header: 'Batch', key: 'batch', width: 22 },
      { header: 'Nominal', key: 'amount', width: 16 },
      { header: 'Sumber / Referal', key: 'referral', width: 20 },
      { header: 'Status', key: 'status', width: 22 },
      { header: 'Tanggal Bayar', key: 'paid_at', width: 22 },
      { header: 'Admin Verifikator', key: 'admin', width: 24 },
    ];
    styleWorksheet(sheet, 'FF0F172A');

    payments.forEach((p) => {
      const row = sheet.addRow({
        code: p.transaction_code,
        name: p.user?.full_name || '-',
        batch: p.batch ? `${p.batch.name} (${p.batch.exam_date})` : '-',
        amount: p.total_amount,
        referral: p.referral_code ? `Referal: ${p.referral_code}` : '-',
        status: p.status,
        paid_at: p.paid_at ? new Date(p.paid_at).toLocaleString('id-ID') : '-',
        admin: p.verifications?.[0]?.admin?.full_name || '-',
      });
      row.getCell('amount').numFmt = '"Rp"#,##0';
    });

    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', `attachment; filename=laporan_pembayaran_${new Date().toISOString().slice(0, 10)}.xlsx`);
    await workbook.xlsx.write(res);
    res.end();
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Gagal mengekspor laporan pembayaran.' });
  }
}

async function exportParticipants(req, res) {
  try {
    const regs = await BatchRegistration.findAll({
      include: [
        { model: User, as: 'user', attributes: ['full_name', 'email', 'whatsapp'] },
        { model: ExamBatch, as: 'batch', attributes: ['name', 'exam_date'] },
        { model: Payment, as: 'payment', attributes: ['status', 'total_amount'] },
        { model: ExamAttempt, as: 'attempt', attributes: ['status'] },
      ],
      order: [['created_at', 'DESC']],
    });

    const workbook = new ExcelJS.Workbook();
    const sheet = workbook.addWorksheet('Laporan Peserta');
    sheet.columns = [
      { header: 'Kode Pendaftaran', key: 'reg_code', width: 22 },
      { header: 'Nama Peserta', key: 'name', width: 26 },
      { header: 'Email', key: 'email', width: 28 },
      { header: 'WhatsApp', key: 'wa', width: 16 },
      { header: 'Batch', key: 'batch', width: 22 },
      { header: 'Status Pendaftaran', key: 'reg_status', width: 20 },
      { header: 'Status Pembayaran', key: 'pay_status', width: 20 },
      { header: 'Status Ujian', key: 'exam_status', width: 18 },
    ];
    styleWorksheet(sheet, 'FF0F172A');

    regs.forEach((r) => {
      sheet.addRow({
        reg_code: r.registration_code,
        name: r.user?.full_name || '-',
        email: r.user?.email || '-',
        wa: r.user?.whatsapp || '-',
        batch: r.batch ? `${r.batch.name} (${r.batch.exam_date})` : '-',
        reg_status: r.status,
        pay_status: r.payment?.status || '-',
        exam_status: r.attempt?.status || 'BELUM_MULAI',
      });
    });

    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', `attachment; filename=laporan_peserta_${new Date().toISOString().slice(0, 10)}.xlsx`);
    await workbook.xlsx.write(res);
    res.end();
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Gagal mengekspor laporan peserta.' });
  }
}

module.exports = {
  exportBatchRanking,
  exportPeriodRanking,
  exportPayments,
  exportParticipants,
};
