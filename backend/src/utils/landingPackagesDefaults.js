const DEFAULT_LANDING_PACKAGES = [
  {
    key: 'REGULER',
    name: 'Paket Tryout Reguler',
    badge: 'Simulasi CAT',
    right_label: 'QRIS + Voucher',
    price: 25000,
    original_price: 50000,
    unit: '/ batch reguler',
    description: 'Simulasi CAT serentak 110 soal dengan timer sinkron server dan evaluasi skor langsung.',
    features: [
      'Simulasi CAT serentak 110 soal (TWK, TIU, TKP) dalam 100 menit',
      'Timer sinkron server dengan simpan jawaban otomatis',
      'Evaluasi skor otomatis vs ambang batas jalur formasi',
      'Pembahasan soal & peringkat peserta per batch',
    ],
    cta_label: 'Pilih Paket Reguler',
    is_featured: false,
  },
  {
    key: 'MODUL_SERTIFIKAT',
    name: 'Paket Tryout + Modul & Sertifikat',
    badge: 'Modul & Sertifikat',
    right_label: 'QRIS + Voucher',
    price: 30000,
    original_price: 60000,
    unit: '/ batch lengkap',
    description: 'Semua fasilitas tryout serentak ditambah modul materi SKD dan sertifikat skor PDF ber-QR.',
    features: [
      'Semua fasilitas Simulasi CAT Serentak 110 soal (100 menit)',
      'Akses Modul Materi & Latihan Drilling SKD per subtes',
      'Pembahasan lengkap, filter jawaban salah & analisis waktu per soal',
      'Peringkat batch per jalur formasi (Umum, Cumlaude, Disabilitas/Papua)',
      'Sertifikat ringkasan skor PDF dengan kode verifikasi QR',
    ],
    cta_label: 'Pilih Paket 30K (Modul & Sertifikat)',
    is_featured: true,
  },
];

function parseLandingPackages(rawValue) {
  if (!rawValue) return DEFAULT_LANDING_PACKAGES;
  try {
    const parsed = typeof rawValue === 'string' ? JSON.parse(rawValue) : rawValue;
    if (Array.isArray(parsed) && parsed.length > 0) return parsed;
  } catch {
    // fallback to defaults
  }
  return DEFAULT_LANDING_PACKAGES;
}

module.exports = {
  DEFAULT_LANDING_PACKAGES,
  parseLandingPackages,
};
