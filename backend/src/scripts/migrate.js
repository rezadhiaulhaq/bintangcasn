const { DataTypes } = require('sequelize');
const { sequelize, QuestionCategory, SystemSetting, DummyParticipant } = require('../models');
const { ensureMasterDummyParticipants } = require('../utils/dummyParticipants');

async function ensureColumn(queryInterface, tableName, columnName, definition) {
  const desc = await queryInterface.describeTable(tableName);
  if (!desc[columnName]) {
    await queryInterface.addColumn(tableName, columnName, definition);
    console.log(`Added column ${tableName}.${columnName}`);
  }
}

async function migrate() {
  try {
    console.log('Connecting to MySQL...');
    await sequelize.authenticate();
    console.log('Syncing all models to database...');
    await sequelize.sync({ alter: false });

    const qi = sequelize.getQueryInterface();
    await ensureColumn(qi, 'questions', 'image_url', {
      type: DataTypes.STRING(255),
      allowNull: true,
    });
    await ensureColumn(qi, 'questions', 'video_url', {
      type: DataTypes.STRING(255),
      allowNull: true,
    });
    await ensureColumn(qi, 'question_options', 'image_url', {
      type: DataTypes.STRING(255),
      allowNull: true,
    });
    await ensureColumn(qi, 'exam_answers', 'time_spent_seconds', {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 0,
    });
    await ensureColumn(qi, 'notifications', 'link_url', {
      type: DataTypes.STRING(255),
      allowNull: true,
    });
    await ensureColumn(qi, 'exam_periods', 'is_free', {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: false,
    });
    await ensureColumn(qi, 'exam_periods', 'exam_type', {
      type: DataTypes.ENUM('CPNS_SKD', 'CPNS_SKB', 'PPPK'),
      allowNull: false,
      defaultValue: 'CPNS_SKD',
    });
    await ensureColumn(qi, 'exam_periods', 'category_configs_json', {
      type: DataTypes.JSON,
      allowNull: true,
    });
    await ensureColumn(qi, 'exam_periods', 'formation_tracks_json', {
      type: DataTypes.JSON,
      allowNull: true,
    });
    await ensureColumn(qi, 'exam_batches', 'dummy_seats', {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 0,
    });
    await ensureColumn(qi, 'exam_batches', 'is_free', {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: false,
    });
    await ensureColumn(qi, 'exam_batches', 'schedule_mode', {
      type: DataTypes.ENUM('FIXED', 'FLEXIBLE'),
      allowNull: false,
      defaultValue: 'FIXED',
    });
    await ensureColumn(qi, 'exam_batches', 'reminder_sent', {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: false,
    });
    await ensureColumn(qi, 'exam_batches', 'access_code', {
      type: DataTypes.STRING(24),
      allowNull: true,
    });
    await ensureColumn(qi, 'exam_batches', 'rules_json', {
      type: DataTypes.JSON,
      allowNull: true,
    });
    await ensureColumn(qi, 'batch_registrations', 'participant_token', {
      type: DataTypes.STRING(24),
      allowNull: true,
    });
    await ensureColumn(qi, 'batch_registrations', 'formation_track', {
      type: DataTypes.STRING(40),
      allowNull: false,
      defaultValue: 'UMUM',
    });
    await ensureColumn(qi, 'batch_registrations', 'package_plan', {
      type: DataTypes.STRING(40),
      allowNull: false,
      defaultValue: 'REGULER',
    });
    await ensureColumn(qi, 'payments', 'package_plan', {
      type: DataTypes.STRING(40),
      allowNull: false,
      defaultValue: 'REGULER',
    });
    await ensureColumn(qi, 'payments', 'discount_amount', {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 0,
    });
    await ensureColumn(qi, 'payments', 'voucher_id', {
      type: DataTypes.UUID,
      allowNull: true,
    });
    await ensureColumn(qi, 'payments', 'voucher_code', {
      type: DataTypes.STRING(40),
      allowNull: true,
    });
    await ensureColumn(qi, 'users', 'referred_by_code', {
      type: DataTypes.STRING(40),
      allowNull: true,
    });
    await ensureColumn(qi, 'payments', 'referral_id', {
      type: DataTypes.UUID,
      allowNull: true,
    });
    await ensureColumn(qi, 'payments', 'referral_code', {
      type: DataTypes.STRING(40),
      allowNull: true,
    });
    await ensureColumn(qi, 'referrals', 'commission_percent', {
      type: DataTypes.DECIMAL(5, 2),
      allowNull: false,
      defaultValue: 0,
    });
    await ensureColumn(qi, 'payments', 'payment_method', {
      type: DataTypes.STRING(30),
      allowNull: false,
      defaultValue: 'MANUAL_QRIS',
    });
    await ensureColumn(qi, 'payments', 'gateway_provider', {
      type: DataTypes.STRING(30),
      allowNull: true,
    });
    await ensureColumn(qi, 'payments', 'gateway_reference', {
      type: DataTypes.STRING(120),
      allowNull: true,
    });
    await ensureColumn(qi, 'payments', 'gateway_checkout_url', {
      type: DataTypes.STRING(255),
      allowNull: true,
    });
    await ensureColumn(qi, 'payments', 'gateway_raw_json', {
      type: DataTypes.JSON,
      allowNull: true,
    });

    // Generalize question_categories.code from ENUM to VARCHAR(30) for Full CASN (PPPK & SKB)
    const qCatDesc = await qi.describeTable('question_categories');
    if (qCatDesc.code && String(qCatDesc.code.type || '').toLowerCase().includes('enum')) {
      await sequelize.query('ALTER TABLE question_categories MODIFY COLUMN code VARCHAR(30) NOT NULL');
      console.log('Expanded question_categories.code to VARCHAR(30)');
    }

    // Expand payment_verifications.decision from ENUM to VARCHAR(40) so admin can revert/change payment status safely
    const pvDesc = await qi.describeTable('payment_verifications');
    if (pvDesc.decision && String(pvDesc.decision.type || '').toLowerCase().includes('enum')) {
      await sequelize.query('ALTER TABLE payment_verifications MODIFY COLUMN decision VARCHAR(40) NOT NULL');
      console.log('Expanded payment_verifications.decision to VARCHAR(40)');
    }

    const extraCategories = [
      { code: 'TEKNIS', name: 'Kompetensi Teknis (PPPK)', description: 'Uji kompetensi bidang teknis jabatan PPPK' },
      { code: 'MANAJERIAL', name: 'Kompetensi Manajerial (PPPK)', description: 'Integritas, kerjasama, komunikasi, dan pengambilan keputusan (bobot 1-4)' },
      { code: 'SOSIOKULTURAL', name: 'Kompetensi Sosial Kultural (PPPK)', description: 'Kepekaan terhadap keberagaman dan perekat bangsa (bobot 1-4)' },
      { code: 'WAWANCARA', name: 'Wawancara Berbasis Komputer (PPPK)', description: 'Penilaian integritas dan moralitas (bobot 1-4)' },
      { code: 'SKB', name: 'Seleksi Kompetensi Bidang (SKB CPNS)', description: 'Materi substansi jabatan fungsional/pelaksana CPNS' },
    ];
    for (const c of extraCategories) {
      await QuestionCategory.findOrCreate({ where: { code: c.code }, defaults: c });
    }

    const defaultP3Settings = [
      ['payment_gateway_enabled', 'true', 'Aktifkan pembayaran otomatis via Payment Gateway'],
      ['payment_gateway_provider', 'SANDBOX_SIMULATOR', 'Provider Payment Gateway: SANDBOX_SIMULATOR, MIDTRANS, TRIPAY, XENDIT'],
      ['payment_gateway_webhook_secret', 'dev_gateway_webhook_secret', 'Webhook signature secret'],
      ['wa_gateway_enabled', 'false', 'Aktifkan pengiriman pesan WhatsApp otomatis'],
      ['wa_gateway_provider', 'LOG_ONLY', 'Provider WA Gateway: LOG_ONLY, FONNTE, WABLAS, CUSTOM_WEBHOOK'],
      ['wa_gateway_url', '', 'Endpoint URL API WA Gateway'],
      ['wa_gateway_token', '', 'API Token WA Gateway'],
      ['admin_whatsapp', '6281234567890', 'Nomor WhatsApp Admin untuk konfirmasi transfer peserta'],
      [
        'bundle_module_config_json',
        JSON.stringify({
          gdrive_url: '',
          title: 'Modul Materi & Bank Soal SKD CPNS 2026–2027',
          notes: 'Klik tombol di bawah untuk membuka folder modul Google Drive. Anda dapat menyimpan atau menyalin materi ke Drive pribadi.',
          is_active: true,
        }),
        'Konfigurasi tautan Google Drive modul untuk peserta paket bundle',
      ],
    ];
    for (const [k, v, d] of defaultP3Settings) {
      await SystemSetting.findOrCreate({
        where: { setting_key: k },
        defaults: { setting_key: k, setting_value: v, description: d },
      });
    }

    // Versioned migration ledger table
    await sequelize.query(`
      CREATE TABLE IF NOT EXISTS schema_migrations (
        version VARCHAR(80) PRIMARY KEY,
        applied_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
      )
    `);
    for (const ver of ['001_initial_and_phase1', '002_phase2_evaluation_ops', '003_phase3_casn_gateways']) {
      await sequelize.query('INSERT IGNORE INTO schema_migrations (version) VALUES (?)', { replacements: [ver] });
    }

    const [hotsApplied] = await sequelize.query(
      "SELECT version FROM schema_migrations WHERE version = '009_200_png_image_questions' LIMIT 1"
    );
    if (!hotsApplied || hotsApplied.length === 0) {
      const { seedHotsQuestions } = require('./seedHotsQuestions');
      await seedHotsQuestions();
      await sequelize.query(
        "INSERT IGNORE INTO schema_migrations (version) VALUES ('004_hots_and_figural_questions'), ('005_mental_rotation_block_questions'), ('006_png_image_questions'), ('007_full_figural_png_proportion'), ('009_200_png_image_questions')"
      );
    }

    const [prefixCleaned] = await sequelize.query(
      "SELECT version FROM schema_migrations WHERE version = '008_strip_question_prefixes' LIMIT 1"
    );
    if (!prefixCleaned || prefixCleaned.length === 0) {
      const { Op } = require('sequelize');
      const { Question } = require('../models');
      const prefixed = await Question.findAll({
        where: { question_text: { [Op.like]: '[%' } },
        attributes: ['id', 'question_text'],
      });
      let cleanedCount = 0;
      const prefixRe = /^\[(?:Bank\s+TWK|Situasi\s+TKP|Seri|Studi\s+Kasus)[^\]]*\]\s*/i;
      for (const q of prefixed) {
        if (prefixRe.test(q.question_text)) {
          await q.update({ question_text: q.question_text.replace(prefixRe, '').trim() });
          cleanedCount++;
        }
      }
      console.log(`Stripped bracket prefixes from ${cleanedCount} legacy questions.`);
      await sequelize.query(
        "INSERT IGNORE INTO schema_migrations (version) VALUES ('008_strip_question_prefixes')"
      );
    }

    const [svgCleaned] = await sequelize.query(
      "SELECT version FROM schema_migrations WHERE version = '010_cleanup_legacy_svg_urls' LIMIT 1"
    );
    if (!svgCleaned || svgCleaned.length === 0) {
      await sequelize.query(
        "UPDATE questions SET image_url = REPLACE(image_url, '.svg', '.png') WHERE image_url LIKE '/api/question-assets/%.svg'"
      );
      await sequelize.query(
        "INSERT IGNORE INTO schema_migrations (version) VALUES ('010_cleanup_legacy_svg_urls')"
      );
    }

    const dummyMasterCount = await ensureMasterDummyParticipants(DummyParticipant);
    console.log(`Migration completed successfully (all tables, CASN categories, ${dummyMasterCount} dummy profiles, and version ledger verified).`);
    process.exit(0);
  } catch (err) {
    console.error('Migration failed:', err);
    process.exit(1);
  }
}

migrate();
