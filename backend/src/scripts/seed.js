const bcrypt = require('bcryptjs');
const {
  sequelize,
  User,
  Role,
  Permission,
  UserRole,
  RolePermission,
  QuestionCategory,
  QuestionSubcategory,
  Question,
  QuestionOption,
  ExamPeriod,
  ExamBatch,
  SystemSetting,
} = require('../models');
const { buildExpandedQuestions } = require('./questionSeeds');

async function seed() {
  const tx = await sequelize.transaction();
  try {
    console.log('Seeding roles & permissions...');
    const roleData = [
      { name: 'SUPER_ADMIN', description: 'Akses penuh seluruh sistem' },
      { name: 'ADMIN_VERIFIER', description: 'Validasi pembayaran dan peserta' },
      { name: 'ADMIN_CONTENT', description: 'Pengelolaan bank soal dan jadwal' },
      { name: 'PARTICIPANT', description: 'Peserta Tryout CPNS' },
    ];
    const roles = {};
    for (const r of roleData) {
      const [role] = await Role.findOrCreate({ where: { name: r.name }, defaults: r, transaction: tx });
      roles[r.name] = role;
    }

    const permCodes = [
      'MANAGE_USERS', 'MANAGE_BATCHES', 'VERIFY_PAYMENTS',
      'MANAGE_QUESTIONS', 'VIEW_MONITORING', 'EXPORT_REPORTS',
      'MANAGE_SETTINGS', 'VIEW_AUDIT_LOGS', 'TAKE_EXAM',
    ];
    const perms = {};
    for (const code of permCodes) {
      const [p] = await Permission.findOrCreate({ where: { code }, defaults: { code, description: code }, transaction: tx });
      perms[code] = p;
    }

    // Assign permissions
    for (const code of permCodes) {
      await RolePermission.findOrCreate({
        where: { role_id: roles.SUPER_ADMIN.id, permission_id: perms[code].id },
        transaction: tx,
      });
    }
    for (const code of ['VERIFY_PAYMENTS', 'VIEW_MONITORING', 'EXPORT_REPORTS']) {
      await RolePermission.findOrCreate({
        where: { role_id: roles.ADMIN_VERIFIER.id, permission_id: perms[code].id },
        transaction: tx,
      });
    }
    for (const code of ['MANAGE_BATCHES', 'MANAGE_QUESTIONS', 'VIEW_MONITORING']) {
      await RolePermission.findOrCreate({
        where: { role_id: roles.ADMIN_CONTENT.id, permission_id: perms[code].id },
        transaction: tx,
      });
    }
    await RolePermission.findOrCreate({
      where: { role_id: roles.PARTICIPANT.id, permission_id: perms.TAKE_EXAM.id },
      transaction: tx,
    });

    console.log('Seeding default users...');
    const adminPass = await bcrypt.hash('Admin123!', 10);
    const userPass = await bcrypt.hash('Peserta123!', 10);

    const [superAdmin] = await User.findOrCreate({
      where: { email: 'admin@tryoutcpns.id' },
      defaults: {
        full_name: 'Super Admin CPNS',
        email: 'admin@tryoutcpns.id',
        whatsapp: '081234567890',
        password_hash: adminPass,
        email_verified_at: new Date(),
        is_active: true,
      },
      transaction: tx,
    });
    await UserRole.findOrCreate({ where: { user_id: superAdmin.id, role_id: roles.SUPER_ADMIN.id }, transaction: tx });

    const [verifier] = await User.findOrCreate({
      where: { email: 'verifikator@tryoutcpns.id' },
      defaults: {
        full_name: 'Admin Verifikator QRIS',
        email: 'verifikator@tryoutcpns.id',
        whatsapp: '081234567891',
        password_hash: adminPass,
        email_verified_at: new Date(),
        is_active: true,
      },
      transaction: tx,
    });
    await UserRole.findOrCreate({ where: { user_id: verifier.id, role_id: roles.ADMIN_VERIFIER.id }, transaction: tx });

    const [participant] = await User.findOrCreate({
      where: { email: 'peserta@tryoutcpns.id' },
      defaults: {
        full_name: 'Budi Santoso',
        email: 'peserta@tryoutcpns.id',
        whatsapp: '081299887766',
        password_hash: userPass,
        email_verified_at: new Date(),
        is_active: true,
      },
      transaction: tx,
    });
    await UserRole.findOrCreate({ where: { user_id: participant.id, role_id: roles.PARTICIPANT.id }, transaction: tx });

    console.log('Seeding system settings...');
    const defaultSettings = [
      { setting_key: 'qris_merchant_name', setting_value: 'Lembaga Tryout CPNS Nusantara', description: 'Nama penerima QRIS statis' },
      { setting_key: 'qris_image_url', setting_value: '/uploads/images/qris-bintangcasn.png', description: 'URL gambar QRIS statis penyelenggara' },
      { setting_key: 'qris_bank_info', setting_value: 'BCA 1234567890 a.n. Lembaga Tryout CPNS Nusantara', description: 'Info rekening alternatif' },
      { setting_key: 'qris_instructions', setting_value: 'Scan QRIS melalui m-Banking atau e-Wallet, lalu masukkan nominal PERSIS sesuai kode unik hingga 3 digit terakhir.', description: 'Instruksi pembayaran QRIS' },
      { setting_key: 'tryout_price', setting_value: '25000', description: 'Harga dasar tryout (Rupiah)' },
      { setting_key: 'reservation_expiry_minutes', setting_value: '30', description: 'Batas waktu reservasi slot sebelum pembayaran' },
      { setting_key: 'anti_cheat_warning_limit', setting_value: '3', description: 'Jumlah peringatan sebelum auto-submit' },
      { setting_key: 'anti_cheat_auto_submit', setting_value: 'true', description: 'Aktifkan auto-submit jika melebihi batas pelanggaran' },
      { setting_key: 'show_explanation_after_exam', setting_value: 'true', description: 'Tampilkan pembahasan soal setelah ujian selesai' },
      { setting_key: 'leaderboard_public', setting_value: 'true', description: 'Tampilkan leaderboard ke peserta' },
    ];
    for (const s of defaultSettings) {
      await SystemSetting.findOrCreate({ where: { setting_key: s.setting_key }, defaults: s, transaction: tx });
    }

    console.log('Seeding categories & subcategories...');
    const catMap = {};
    for (const c of [
      { code: 'TWK', name: 'Tes Wawasan Kebangsaan', description: 'Nasionalisme, Integritas, Bela Negara, Pancasila, UUD 1945, NKRI, Bhinneka Tunggal Ika, Bahasa Indonesia' },
      { code: 'TIU', name: 'Tes Intelegensi Umum', description: 'Kemampuan Verbal, Numerik, Figural, Penalaran Logis, Analisis Masalah' },
      { code: 'TKP', name: 'Tes Karakteristik Pribadi', description: 'Pelayanan Publik, Jejaring Kerja, Sosial Budaya, TIK, Profesionalisme, Anti-Radikalisme' },
    ]) {
      const [cat] = await QuestionCategory.findOrCreate({ where: { code: c.code }, defaults: c, transaction: tx });
      catMap[c.code] = cat;
    }

    const subMap = {};
    const subsByCat = {
      TWK: ['Nasionalisme', 'Integritas', 'Bela Negara', 'Pancasila', 'UUD 1945', 'NKRI', 'Bhinneka Tunggal Ika', 'Bahasa Indonesia'],
      TIU: ['Kemampuan Verbal', 'Kemampuan Numerik', 'Kemampuan Figural', 'Penalaran Logis', 'Analisis dan Pemecahan Masalah'],
      TKP: ['Pelayanan Publik', 'Jejaring Kerja', 'Sosial Budaya', 'Teknologi Informasi dan Komunikasi', 'Profesionalisme', 'Anti-Radikalisme'],
    };
    for (const [catCode, names] of Object.entries(subsByCat)) {
      for (const name of names) {
        const [sub] = await QuestionSubcategory.findOrCreate({
          where: { category_id: catMap[catCode].id, name },
          defaults: { category_id: catMap[catCode].id, name },
          transaction: tx,
        });
        subMap[`${catCode}:${name}`] = sub;
      }
    }

    const existingQCount = await Question.count({ transaction: tx });
    if (existingQCount === 0) {
      console.log('Seeding 155 baseline CPNS 2026-2027 questions...');
      const questions = buildExpandedQuestions();
      for (const q of questions) {
        const cat = catMap[q.category];
        const sub = subMap[`${q.category}:${q.subcategory}`];
        const createdQ = await Question.create({
          category_id: cat.id,
          subcategory_id: sub ? sub.id : null,
          difficulty: q.difficulty,
          question_text: q.question_text,
          explanation: q.explanation,
          reference_source: q.reference_source,
          tags: q.tags,
          is_active: true,
          review_status: 'APPROVED',
          created_by: superAdmin.id,
        }, { transaction: tx });

        await QuestionOption.bulkCreate(
          q.options.map((opt) => ({
            question_id: createdQ.id,
            option_label: opt.label,
            option_text: opt.text,
            is_correct: opt.is_correct,
            weight: opt.weight,
          })),
          { transaction: tx }
        );
      }
    }

    console.log('Seeding Exam Period & 7 daily Batches...');
    const today = new Date();
    const formatDate = (d) => d.toISOString().slice(0, 10);
    const tomorrow = new Date(today.getTime() + 86400000);
    const endPeriod = new Date(today.getTime() + 30 * 86400000);

    const [period] = await ExamPeriod.findOrCreate({
      where: { name: 'Tryout Akbar SKD CPNS 2026 Gelombang 1' },
      defaults: {
        name: 'Tryout Akbar SKD CPNS 2026 Gelombang 1',
        year: 2026,
        start_date: formatDate(today),
        end_date: formatDate(endPeriod),
        twk_count: 30,
        tiu_count: 35,
        tkp_count: 45,
        duration_minutes: 100,
        passing_grade_twk: 65,
        passing_grade_tiu: 80,
        passing_grade_tkp: 166,
        price: 25000,
        is_active: true,
      },
      transaction: tx,
    });

    const batchSlots = [
      { num: 1, start: '07:00:00', end: '08:40:00' },
      { num: 2, start: '09:00:00', end: '10:40:00' },
      { num: 3, start: '11:00:00', end: '12:40:00' },
      { num: 4, start: '13:00:00', end: '14:40:00' },
      { num: 5, start: '15:00:00', end: '16:40:00' },
      { num: 6, start: '17:00:00', end: '18:40:00' },
      { num: 7, start: '19:00:00', end: '20:40:00' },
    ];

    for (const dateStr of [formatDate(today), formatDate(tomorrow)]) {
      for (const slot of batchSlots) {
        await ExamBatch.findOrCreate({
          where: { exam_date: dateStr, batch_number: slot.num },
          defaults: {
            period_id: period.id,
            name: `Batch ${slot.num}`,
            batch_number: slot.num,
            exam_date: dateStr,
            start_time: slot.start,
            end_time: slot.end,
            duration_minutes: 100,
            max_participants: 100,
            registered_count: 0,
            registration_status: 'OPEN',
            exam_status: 'SCHEDULED',
            price: 25000,
          },
          transaction: tx,
        });
      }
    }

    await tx.commit();
    console.log('Seed completed successfully!');
    console.log('Demo Accounts:');
    console.log('  Super Admin : admin@tryoutcpns.id / Admin123!');
    console.log('  Verifikator : verifikator@tryoutcpns.id / Admin123!');
    console.log('  Peserta     : peserta@tryoutcpns.id / Peserta123!');
    process.exit(0);
  } catch (err) {
    await tx.rollback();
    console.error('Seed failed:', err);
    process.exit(1);
  }
}

seed();
