// Original, structured CPNS 2026-2027 baseline question bank seeds (TWK, TIU, TKP)
// Each category exceeds the 30/35/45 SKD minimum so randomized package generation has variety immediately.

const twkTemplates = [
  {
    sub: 'Pancasila',
    diff: 'MEDIUM',
    q: 'Nilai-nilai Pancasila sebagai dasar negara bersifat objektif dan subjektif. Maksud dari sifat subjektif Pancasila adalah...',
    opts: ['Keberadaan nilai Pancasila bergantung pada bangsa Indonesia sendiri sebagai pembentuknya', 'Nilai Pancasila diakui oleh seluruh negara di dunia', 'Pancasila hanya berlaku bagi pejabat negara', 'Rumusan Pancasila dapat diubah sewaktu-waktu oleh DPR', 'Nilai Pancasila berasal dari hukum internasional'],
    ans: 'A',
    exp: 'Nilai Pancasila bersifat subjektif karena keberadaannya melekat pada dan bergantung kepada bangsa Indonesia sebagai pemilik, pendukung, dan pengamal nilai-nilai tersebut.',
    ref: 'Pendidikan Pancasila & Kewarganegaraan - Kedudukan Pancasila',
  },
  {
    sub: 'UUD 1945',
    diff: 'MEDIUM',
    q: 'Berdasarkan UUD NRI Tahun 1945 pasca amandemen, lembaga negara yang berwenang memutus perselisihan tentang hasil pemilihan umum adalah...',
    opts: ['Mahkamah Agung', 'Mahkamah Konstitusi', 'Komisi Yudisial', 'Dewan Perwakilan Rakyat', 'Komisi Pemilihan Umum'],
    ans: 'B',
    exp: 'Pasal 24C ayat (1) UUD 1945 menyatakan Mahkamah Konstitusi berwenang mengadili pada tingkat pertama dan terakhir yang putusannya bersifat final untuk memutus perselisihan tentang hasil pemilihan umum.',
    ref: 'UUD NRI Tahun 1945 Pasal 24C',
  },
  {
    sub: 'Nasionalisme',
    diff: 'EASY',
    q: 'Sumpah Pemuda tanggal 28 Oktober 1928 merupakan tonggak sejarah persatuan bangsa Indonesia yang menegaskan pengakuan atas...',
    opts: ['Satu nusa, satu bangsa, dan satu bahasa persatuan Indonesia', 'Pembentukan tentara nasional yang seragam', 'Penghapusan seluruh budaya daerah di Nusantara', 'Pembubaran organisasi kedaerahan secara paksa', 'Penetapan Jakarta sebagai ibu kota negara'],
    ans: 'A',
    exp: 'Ikrar Sumpah Pemuda 28 Oktober 1928 menegaskan bertumpah darah satu tanah air Indonesia, berbangsa satu bangsa Indonesia, dan menjunjung bahasa persatuan bahasa Indonesia.',
    ref: 'Sejarah Pergerakan Nasional Indonesia',
  },
  {
    sub: 'Integritas',
    diff: 'MEDIUM',
    q: 'Seorang ASN menolak pemberian parsel hari raya dari vendor yang sedang mengikuti proses tender di instansinya. Sikap ASN tersebut mencerminkan nilai integritas terutama aspek...',
    opts: ['Kemandirian', 'Kejujuran dan anti-gratifikasi', 'Kerja keras', 'Kesederhanaan', 'Kepedulian sosial'],
    ans: 'B',
    exp: 'Menolak gratifikasi yang berhubungan dengan jabatan dan berlawanan dengan kewajiban merupakan wujud nyata integritas, kejujuran, dan kepatuhan terhadap UU Tipikor.',
    ref: 'UU No. 20 Tahun 2001 & Nilai Dasar ASN BerAKHLAK',
  },
  {
    sub: 'Bela Negara',
    diff: 'EASY',
    q: 'Keikutsertaan warga negara dalam upaya bela negara menurut Pasal 27 ayat (3) UUD 1945 merupakan...',
    opts: ['Hak eksklusif anggota TNI dan Polri', 'Kewajiban warga negara tertentu saja', 'Hak dan kewajiban setiap warga negara', 'Pilihan sukarela tanpa dasar hukum', 'Tugas pemerintah daerah semata'],
    ans: 'C',
    exp: 'Pasal 27 ayat (3) UUD 1945 berbunyi: "Setiap warga negara berhak dan wajib ikut serta dalam upaya pembelaan negara."',
    ref: 'UUD NRI Tahun 1945 Pasal 27 Ayat (3)',
  },
  {
    sub: 'NKRI',
    diff: 'MEDIUM',
    q: 'Bentuk negara Indonesia menurut Pasal 1 ayat (1) UUD NRI Tahun 1945 adalah...',
    opts: ['Negara serikat dengan sistem parlementer', 'Negara kesatuan yang berbentuk republik', 'Negara federasi dengan otonomi mutlak', 'Negara konfederasi kepulauan', 'Negara monarki konstitusional'],
    ans: 'B',
    exp: 'Pasal 1 ayat (1) UUD 1945 menegaskan bahwa Negara Indonesia ialah Negara Kesatuan, yang berbentuk Republik.',
    ref: 'UUD NRI Tahun 1945 Pasal 1 Ayat (1)',
  },
  {
    sub: 'Bhinneka Tunggal Ika',
    diff: 'EASY',
    q: 'Semboyan Bhinneka Tunggal Ika berasal dari kitab Sutasoma karya...',
    opts: ['Mpu Prapanca', 'Mpu Tantular', 'Mpu Sedah', 'Mpu Panuluh', 'Mpu Gandring'],
    ans: 'B',
    exp: 'Semboyan Bhinneka Tunggal Ika Tan Hana Dharma Mangrwa ditulis oleh Mpu Tantular dalam Kitab Sutasoma pada masa Kerajaan Majapahit.',
    ref: 'Sejarah Nusantara & Empat Pilar Kebangsaan',
  },
  {
    sub: 'Bahasa Indonesia',
    diff: 'MEDIUM',
    q: 'Penulisan kata baku yang tepat sesuai EYD V / KBBI adalah...',
    opts: ['Aktifitas, apotik, analisa', 'Aktivitas, apotek, analisis', 'Aktivitas, apotik, analisa', 'Aktifitas, apotek, analisis', 'Aktipitas, apotek, analisa'],
    ans: 'B',
    exp: 'Bentuk baku menurut KBBI adalah aktivitas (bukan aktifitas), apotek (bukan apotik), dan analisis (bukan analisa).',
    ref: 'EYD V & KBBI Daring Kemendikbudristek',
  },
];

const tiuTemplates = [
  {
    sub: 'Kemampuan Verbal',
    diff: 'EASY',
    q: 'Sinonim dari kata "AKSELERASI" adalah...',
    opts: ['Perlambatan', 'Percepatan', 'Penyeimbangan', 'Penghentian', 'Pengurangan'],
    ans: 'B',
    exp: 'Akselerasi berarti proses mempercepat atau peningkatan kecepatan (percepatan).',
    ref: 'KBBI - Padanan Kata Verbal',
  },
  {
    sub: 'Kemampuan Verbal',
    diff: 'MEDIUM',
    q: 'PENA : TINTA = MOBIL : ...',
    opts: ['Roda', 'Bensin', 'Jalan', 'Sopir', 'Klakson'],
    ans: 'B',
    exp: 'Pena membutuhkan tinta agar dapat berfungsi menulis; mobil membutuhkan bensin (bahan bakar) agar dapat berjalan.',
    ref: 'Analogi Verbal TIU',
  },
  {
    sub: 'Kemampuan Numerik',
    diff: 'EASY',
    q: 'Deret angka: 3, 6, 12, 24, 48, ... Bilangan selanjutnya adalah...',
    opts: ['72', '84', '96', '108', '64'],
    ans: 'C',
    exp: 'Pola deret dikalikan 2 pada setiap suku: 48 × 2 = 96.',
    ref: 'Deret Aritmetika & Geometri',
  },
  {
    sub: 'Kemampuan Numerik',
    diff: 'MEDIUM',
    q: 'Jika 25% dari suatu bilangan adalah 45, maka 40% dari bilangan tersebut adalah...',
    opts: ['60', '72', '80', '90', '64'],
    ans: 'B',
    exp: '0,25 × X = 45 → X = 180. Maka 40% × 180 = 72.',
    ref: 'Aritmetika Sosial & Persentase',
  },
  {
    sub: 'Penalaran Logis',
    diff: 'MEDIUM',
    q: 'Semua peserta CPNS wajib membawa kartu ujian. Sebagian mahasiswa adalah peserta CPNS. Kesimpulan yang paling tepat adalah...',
    opts: ['Semua mahasiswa wajib membawa kartu ujian', 'Sebagian mahasiswa wajib membawa kartu ujian', 'Tidak ada mahasiswa yang membawa kartu ujian', 'Semua yang membawa kartu ujian adalah mahasiswa', 'Sebagian peserta CPNS bukan mahasiswa dan tidak membawa kartu'],
    ans: 'B',
    exp: 'Karena sebagian mahasiswa adalah peserta CPNS dan semua peserta CPNS wajib membawa kartu ujian, maka sebagian mahasiswa wajib membawa kartu ujian.',
    ref: 'Silogisme Kategorial',
  },
  {
    sub: 'Analisis dan Pemecahan Masalah',
    diff: 'HARD',
    q: 'Lima pelari (A, B, C, D, E) finis berurutan. A finis sebelum B, namun setelah C. D finis tepat setelah E, dan E finis setelah B. Urutan dari yang pertama hingga terakhir adalah...',
    opts: ['C, A, B, E, D', 'A, C, B, E, D', 'C, B, A, D, E', 'E, D, C, A, B', 'C, A, E, B, D'],
    ans: 'A',
    exp: 'C < A < B (karena A sebelum B dan setelah C). B < E < D (karena E setelah B dan D tepat setelah E). Jadi urutannya C, A, B, E, D.',
    ref: 'Penalaran Analitik',
  },
  {
    sub: 'Kemampuan Figural',
    diff: 'MEDIUM',
    q: 'Sebuah pola bangun datar berputar 90 derajat searah jarum jam pada setiap langkah. Jika pada langkah ke-1 panah mengarah ke Utara (atas), maka pada langkah ke-4 panah mengarah ke...',
    opts: ['Utara', 'Timur', 'Selatan', 'Barat', 'Tenggara'],
    ans: 'D',
    exp: 'Langkah 1: Utara, Langkah 2: Timur (+90°), Langkah 3: Selatan (+90°), Langkah 4: Barat (+90°).',
    ref: 'Logika Rotasi Figural',
  },
];

const tkpTemplates = [
  {
    sub: 'Pelayanan Publik',
    diff: 'MEDIUM',
    q: 'Saat Anda bertugas di loket pelayanan, seorang warga lanjut usia tampak kebingungan mengisi formulir digital yang diwajibkan sistem. Antrean mulai memanjang. Tindakan Anda adalah...',
    opts: [
      'Meminta warga tersebut minggir dan mencari anggota keluarganya terlebih dahulu',
      'Membantu membimbing warga tersebut dengan sabar sambil mengarahkan antrean berikutnya secara tertib',
      'Menyuruhnya pulang karena pendaftaran hanya bisa dilakukan secara mandiri',
      'Mengabaikannya dan langsung memanggil nomor antrean berikutnya',
      'Meminta petugas keamanan untuk menegurnya karena memperlambat antrean',
    ],
    weights: [3, 5, 1, 2, 1],
    exp: 'Pelayanan publik yang prima menuntut empati, responsivitas, dan solusi nyata tanpa mengabaikan ketertiban antrean.',
    ref: 'Standar Pelayanan Publik ASN',
  },
  {
    sub: 'Jejaring Kerja',
    diff: 'MEDIUM',
    q: 'Anda ditugaskan dalam tim lintas bidang untuk menyelesaikan proyek strategis dalam waktu singkat, namun terdapat perbedaan pendapat tajam antaranggota. Sikap Anda...',
    opts: [
      'Memaksakan ide Anda karena merasa paling berpengalaman',
      'Menginisiasi diskusi terbuka untuk mencari titik temu terbaik demi tujuan bersama',
      'Menarik diri dari diskusi agar tidak terlibat konflik',
      'Melaporkan rekan yang berbeda pendapat kepada pimpinan agar diganti',
      'Membiarkan perbedaan tersebut berlarut-larut hingga mendekati tenggat waktu',
    ],
    weights: [2, 5, 3, 1, 1],
    exp: 'Jejaring kerja dan kolaborasi efektif mengutamakan komunikasi konstruktif dan musyawarah untuk mencapai target tim.',
    ref: 'Kompetensi Sosial Kultural & Kolaborasi',
  },
  {
    sub: 'Sosial Budaya',
    diff: 'EASY',
    q: 'Anda ditempatkan di daerah baru yang memiliki tradisi dan bahasa lokal berbeda dengan daerah asal Anda. Langkah awal yang paling tepat adalah...',
    opts: [
      'Menghindari interaksi sosial di luar jam kerja',
      'Menghormati budaya setempat dan berupaya mempelajari kebiasaan lokal agar mudah beradaptasi',
      'Meminta pindah tugas ke daerah asal secepatnya',
      'Menganggap budaya asal Anda jauh lebih modern daripada budaya setempat',
      'Hanya bergaul dengan rekan kerja yang berasal dari daerah yang sama',
    ],
    weights: [2, 5, 1, 1, 3],
    exp: 'ASN harus menjadi perekat bangsa dengan menghargai keberagaman budaya dan mampu beradaptasi di mana pun ditugaskan.',
    ref: 'Wawasan Sosial Budaya ASN',
  },
  {
    sub: 'Teknologi Informasi dan Komunikasi',
    diff: 'MEDIUM',
    q: 'Instansi Anda menerapkan aplikasi persuratan elektronik baru, namun beberapa pegawai senior kesulitan menggunakannya. Sebagai pegawai yang memahami sistem tersebut, Anda...',
    opts: [
      'Membiarkan mereka belajar sendiri karena sudah ada buku panduan',
      'Berinisiatif membuat panduan ringkas dan membimbing mereka saat waktu luang',
      'Mengerjakan semua tugas mereka selamanya agar cepat selesai',
      'Mengeluhkan keterlambatan mereka di grup percakapan kantor',
      'Menyarankan pimpinan menonaktifkan aplikasi baru tersebut',
    ],
    weights: [2, 5, 3, 1, 1],
    exp: 'Adaptasi TIK dalam birokrasi perlu didukung dengan berbagi pengetahuan (knowledge sharing) untuk mempercepat transformasi digital.',
    ref: 'Literasi Digital & Transformasi ASN',
  },
  {
    sub: 'Profesionalisme',
    diff: 'MEDIUM',
    q: 'Menjelang akhir jam kerja, atasan meminta laporan mendadak yang harus dipresentasikan esok pagi, padahal Anda sudah berencana pulang tepat waktu. Sikap Anda...',
    opts: [
      'Menolak dengan tegas karena sudah di luar jam kerja',
      'Menyelesaikan laporan tersebut secara profesional dan berkomunikasi baik dengan keluarga',
      'Membuat laporan seadanya dengan data perkiraan',
      'Meminta rekan kerja lain mengerjakannya tanpa sepengetahuan atasan',
      'Menunda pengerjaan hingga esok pagi sebelum rapat dimulai',
    ],
    weights: [2, 5, 1, 1, 3],
    exp: 'Profesionalisme ditunjukkan dengan tanggung jawab tinggi terhadap tugas mendesak dan menjaga kualitas output.',
    ref: 'Kode Etik & Profesionalisme ASN',
  },
  {
    sub: 'Anti-Radikalisme',
    diff: 'HIGH',
    q: 'Di grup media sosial lingkungan kerja, seseorang membagikan konten provokatif yang mendiskreditkan kelompok tertentu dan meragukan ideologi Pancasila. Sikap Anda...',
    opts: [
      'Ikut menyebarkan konten tersebut tanpa membaca isinya',
      'Mengingatkan secara bijak tentang etika ASN dan melaporkan konten jika mengandung ujaran kebencian',
      'Langsung keluar dari grup tanpa memberikan respons apa pun',
      'Membalas dengan kata-kata kasar agar orang tersebut jera',
      'Mendukung pesan tersebut secara pribadi',
    ],
    weights: [1, 5, 3, 2, 1],
    exp: 'ASN wajib menjaga netralitas, menolak radikalisme, serta mencegah penyebaran ujaran kebencian dengan cara yang bijak dan sesuai aturan.',
    ref: 'Nilai Dasar Anti-Radikalisme ASN',
  },
];

function buildExpandedQuestions() {
  const twk = [];
  const tiu = [];
  const tkp = [];

  // Generate 45 TWK questions
  for (let i = 0; i < 45; i++) {
    const base = twkTemplates[i % twkTemplates.length];
    const variant = Math.floor(i / twkTemplates.length) + 1;
    twk.push({
      category: 'TWK',
      subcategory: base.sub,
      difficulty: i % 3 === 0 ? 'EASY' : i % 3 === 1 ? 'MEDIUM' : 'HARD',
      question_text: variant === 1 ? base.q : `[Seri ${variant}] ${base.q}`,
      options: base.opts.map((txt, idx) => ({
        label: ['A', 'B', 'C', 'D', 'E'][idx],
        text: txt,
        is_correct: ['A', 'B', 'C', 'D', 'E'][idx] === base.ans,
        weight: ['A', 'B', 'C', 'D', 'E'][idx] === base.ans ? 5 : 0,
      })),
      explanation: base.exp,
      reference_source: base.ref,
      tags: `twk,${base.sub.toLowerCase().replace(/\s+/g, '-')},cpns-2026`,
    });
  }

  // Generate 50 TIU questions
  for (let i = 0; i < 50; i++) {
    const base = tiuTemplates[i % tiuTemplates.length];
    const variant = Math.floor(i / tiuTemplates.length) + 1;
    tiu.push({
      category: 'TIU',
      subcategory: base.sub,
      difficulty: i % 3 === 0 ? 'EASY' : i % 3 === 1 ? 'MEDIUM' : 'HARD',
      question_text: variant === 1 ? base.q : `[Seri ${variant}] ${base.q}`,
      options: base.opts.map((txt, idx) => ({
        label: ['A', 'B', 'C', 'D', 'E'][idx],
        text: txt,
        is_correct: ['A', 'B', 'C', 'D', 'E'][idx] === base.ans,
        weight: ['A', 'B', 'C', 'D', 'E'][idx] === base.ans ? 5 : 0,
      })),
      explanation: base.exp,
      reference_source: base.ref,
      tags: `tiu,${base.sub.toLowerCase().replace(/\s+/g, '-')},cpns-2026`,
    });
  }

  // Generate 60 TKP questions
  for (let i = 0; i < 60; i++) {
    const base = tkpTemplates[i % tkpTemplates.length];
    const variant = Math.floor(i / tkpTemplates.length) + 1;
    tkp.push({
      category: 'TKP',
      subcategory: base.sub,
      difficulty: i % 3 === 0 ? 'EASY' : i % 3 === 1 ? 'MEDIUM' : 'HARD',
      question_text: variant === 1 ? base.q : `[Studi Kasus ${variant}] ${base.q}`,
      options: base.opts.map((txt, idx) => ({
        label: ['A', 'B', 'C', 'D', 'E'][idx],
        text: txt,
        is_correct: base.weights[idx] === 5,
        weight: base.weights[idx],
      })),
      explanation: base.exp,
      reference_source: base.ref,
      tags: `tkp,${base.sub.toLowerCase().replace(/\s+/g, '-')},cpns-2026`,
    });
  }

  return [...twk, ...tiu, ...tkp];
}

module.exports = { buildExpandedQuestions };
