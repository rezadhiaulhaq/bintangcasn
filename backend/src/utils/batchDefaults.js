const crypto = require('crypto');

const DEFAULT_BATCH_RULES = [
  'Ujian dijalankan dalam mode Layar Penuh (Fullscreen) selama sesi berlangsung.',
  'Dilarang berpindah tab, membuka aplikasi lain, menyalin teks (copy-paste), atau mencetak halaman ujian.',
  'Waktu ujian berjalan sinkron dengan server sesuai durasi yang ditetapkan.',
  'Jawaban tersimpan otomatis ke server dan ditampung sementara jika koneksi terputus.',
  'Melebihi batas peringatan pelanggaran dapat menyebabkan ujian otomatis disubmit.',
];

function generateBatchAccessCode() {
  return `BC-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
}

function normalizeRulesInput(rulesInput, mode = 'AUTO') {
  if (mode === 'AUTO') {
    return [...DEFAULT_BATCH_RULES];
  }
  if (Array.isArray(rulesInput)) {
    const cleaned = rulesInput.map((r) => String(r || '').trim()).filter(Boolean);
    return cleaned.length > 0 ? cleaned : [...DEFAULT_BATCH_RULES];
  }
  if (typeof rulesInput === 'string') {
    const cleaned = rulesInput
      .split(/\r?\n/)
      .map((r) => r.trim())
      .filter(Boolean);
    return cleaned.length > 0 ? cleaned : [...DEFAULT_BATCH_RULES];
  }
  return [...DEFAULT_BATCH_RULES];
}

module.exports = {
  DEFAULT_BATCH_RULES,
  generateBatchAccessCode,
  normalizeRulesInput,
};
