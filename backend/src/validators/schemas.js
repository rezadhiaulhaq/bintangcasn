const { z } = require('zod');

const createPeriodSchema = z.object({
  name: z.string().min(3, 'Nama periode minimal 3 karakter').max(150),
  year: z.coerce.number().int().min(2024).max(2035).optional(),
  start_date: z.string().min(8),
  end_date: z.string().min(8),
  twk_count: z.coerce.number().int().min(0).max(200).optional(),
  tiu_count: z.coerce.number().int().min(0).max(200).optional(),
  tkp_count: z.coerce.number().int().min(0).max(200).optional(),
  duration_minutes: z.coerce.number().int().min(1).max(300).optional(),
  passing_grade_twk: z.coerce.number().int().min(0).max(500).optional(),
  passing_grade_tiu: z.coerce.number().int().min(0).max(500).optional(),
  passing_grade_tkp: z.coerce.number().int().min(0).max(500).optional(),
  price: z.coerce.number().int().min(0).optional(),
  is_free: z.boolean().optional(),
  is_active: z.boolean().optional(),
  exam_type: z.enum(['CPNS_SKD', 'CPNS_SKB', 'PPPK']).optional(),
  ranking_method: z.enum(['BEST_SCORE', 'LATEST_SCORE', 'AVERAGE_SCORE']).optional(),
  category_configs_json: z.any().optional(),
  formation_tracks_json: z.any().optional(),
}).passthrough();

const updatePeriodSchema = createPeriodSchema.partial();

const createBatchSchema = z.object({
  period_id: z.string().min(10, 'Periode wajib dipilih'),
  name: z.string().min(2, 'Nama batch wajib diisi').max(100),
  batch_number: z.coerce.number().int().min(1).max(10000),
  exam_date: z.string().min(8),
  start_time: z.string().min(4),
  end_time: z.string().min(4),
  duration_minutes: z.coerce.number().int().min(1).max(300),
  max_participants: z.coerce.number().int().min(1).max(100),
  dummy_seats: z.coerce.number().int().min(0).max(100).optional().default(0),
  price: z.coerce.number().int().min(0).nullable().optional(),
  is_free: z.boolean().optional(),
  schedule_mode: z.enum(['FIXED', 'FLEXIBLE']).optional(),
}).passthrough();

const updateBatchSchema = createBatchSchema.partial().extend({
  registration_status: z.enum(['OPEN', 'FULL', 'CLOSED']).optional(),
  exam_status: z.enum(['SCHEDULED', 'ONGOING', 'COMPLETED', 'CANCELLED']).optional(),
});

const verifyPaymentSchema = z.object({
  decision: z.enum(['APPROVED', 'REJECTED', 'REFUNDED', 'WAITING_VERIFICATION', 'PENDING']),
  notes: z.string().max(1000).nullable().optional(),
});

const saveAnswerSchema = z.object({
  question_id: z.string().uuid('ID soal tidak valid'),
  selected_option: z.enum(['A', 'B', 'C', 'D', 'E']).nullable().optional(),
  is_doubtful: z.boolean().optional(),
  time_spent_seconds: z.coerce.number().int().min(0).max(86400).optional(),
});

const broadcastAnnouncementSchema = z.object({
  title: z.string().min(3, 'Judul minimal 3 karakter').max(150),
  message: z.string().min(5, 'Isi pengumuman minimal 5 karakter').max(2000),
  level: z.enum(['INFO', 'SUCCESS', 'WARNING']).optional().default('INFO'),
  link_url: z.string().max(255).nullable().optional(),
  show_banner: z.boolean().optional().default(true),
  send_notification: z.boolean().optional().default(true),
});

const updateBundleModuleSchema = z.object({
  gdrive_url: z
    .string()
    .trim()
    .max(500, 'URL maksimal 500 karakter')
    .refine((val) => !val || /^https:\/\/.+/i.test(val), 'Link Google Drive harus diawali dengan https://'),
  title: z.string().trim().min(3, 'Judul modul minimal 3 karakter').max(150),
  notes: z.string().trim().max(600).optional().default(''),
  is_active: z.boolean().optional().default(true),
});

module.exports = {
  createPeriodSchema,
  updatePeriodSchema,
  createBatchSchema,
  updateBatchSchema,
  verifyPaymentSchema,
  saveAnswerSchema,
  broadcastAnnouncementSchema,
  updateBundleModuleSchema,
};
