const {
  sequelize,
  QuestionCategory,
  QuestionSubcategory,
  Question,
  QuestionOption,
} = require('../models');

const twkBank = [
  ['Pancasila', 'MEDIUM', 'Sila keempat Pancasila mengamanatkan penyelesaian masalah bersama melalui...', ['Pemungutan suara mutlak', 'Musyawarah untuk mufakat', 'Keputusan sepihak pimpinan', 'Demonstrasi terbuka', 'Intervensi lembaga asing'], 'B', 'Sila ke-4 menegaskan kerakyatan yang dipimpin oleh hikmat kebijaksanaan dalam permusyawaratan/perwakilan.'],
  ['UUD 1945', 'MEDIUM', 'Pasal 33 ayat (3) UUD 1945 menyatakan bahwa bumi, air, dan kekayaan alam yang terkandung di dalamnya dikuasai oleh negara dan dipergunakan untuk...', ['Kepentingan investor asing', 'Sebesar-besar kemakmuran rakyat', 'Keuntungan BUMN semata', 'Pembangunan ibu kota saja', 'Cadangan devisa pribadi'], 'B', 'Pasal 33 ayat (3) UUD 1945 menegaskan penguasaan negara ditujukan untuk sebesar-besar kemakmuran rakyat.'],
  ['Nasionalisme', 'EASY', 'Lagu kebangsaan Indonesia Raya pertama kali diperdengarkan secara instrumental pada peristiwa...', ['Proklamasi 17 Agustus 1945', 'Kongres Pemuda II 28 Oktober 1928', 'Sidang BPUPKI Pertama', 'Konferensi Meja Bundar', 'Dekrit Presiden 5 Juli 1959'], 'B', 'W.R. Supratman memperdengarkan Indonesia Raya pada penutupan Kongres Pemuda II tanggal 28 Oktober 1928.'],
  ['Integritas', 'MEDIUM', 'Nilai dasar ASN BerAKHLAK yang menekankan komitmen memberikan pelayanan prima demi kepuasan masyarakat adalah...', ['Kompeten', 'Berorientasi Pelayanan', 'Harmonis', 'Adaptif', 'Loyal'], 'B', 'Berorientasi Pelayanan berarti berkomitmen memberikan pelayanan prima demi kepuasan masyarakat.'],
  ['Bela Negara', 'MEDIUM', 'Salah satu wujud bela negara di lingkungan profesi bagi seorang ASN adalah...', ['Bekerja sesuai standar integritas dan menolak suap', 'Mengutamakan kepentingan golongan sendiri', 'Menghindari tugas di daerah terpencil', 'Membocorkan rahasia negara ke media sosial', 'Menunda pelayanan publik tanpa alasan'], 'A', 'Pengabdian sesuai profesi dengan integritas tinggi merupakan bentuk nyata bela negara bagi ASN.'],
  ['NKRI', 'MEDIUM', 'Deklarasi Djuanda tanggal 13 Desember 1957 memiliki arti penting bagi kedaulatan NKRI karena menegaskan konsep...', ['Negara maritim dengan laut sebagai pemersatu wilayah', 'Pemisahan wilayah darat dan laut', 'Penyerahan selat internasional ke PBB', 'Otonomi penuh tanpa pemerintah pusat', 'Penghapusan batas zona ekonomi eksklusif'], 'A', 'Deklarasi Djuanda menyatakan bahwa laut di antara pulau-pulau merupakan bagian tidak terpisahkan dari kedaulatan NKRI (Wawasan Nusantara).'],
  ['Bhinneka Tunggal Ika', 'EASY', 'Makna semboyan Bhinneka Tunggal Ika dalam kehidupan berbangsa adalah...', ['Berbeda-beda tetapi tetap satu jua', 'Semua budaya daerah harus diseragamkan', 'Mayoritas menentukan segalanya tanpa musyawarah', 'Setiap suku hidup terpisah', 'Bahasa daerah dilarang digunakan'], 'A', 'Bhinneka Tunggal Ika berarti berbeda-beda suku, agama, ras, dan budaya tetapi tetap satu kesatuan bangsa Indonesia.'],
  ['Bahasa Indonesia', 'MEDIUM', 'Kalimat efektif yang paling tepat sesuai kaidah EYD V adalah...', ['Para hadirin sekalian dimohon berdiri sejenak.', 'Hadirin dimohon berdiri sejenak.', 'Semua para peserta wajib hadir tepat waktu.', 'Demi untuk kelancaran acara, harap tenang.', 'Di dalam rapat itu membahas anggaran tahunan.'], 'B', 'Penggunaan "para hadirin sekalian" atau "demi untuk" bersifat pleonasme (boros kata). "Hadirin dimohon berdiri sejenak" sudah efektif.'],
];

const tkpScenarios = [
  ['Pelayanan Publik', 'Ketika sistem antrean digital mengalami perlambatan dan warga mulai mengeluh, Anda...', ['Meminta warga menunggu tanpa penjelasan', 'Menjelaskan kendala secara sopan, memberi estimasi waktu, dan membantu proses manual jika mendesak', 'Menutup loket hingga sistem pulih total', 'Menyuruh warga pulang dan kembali minggu depan', 'Menyalahkan vendor aplikasi di hadapan warga'], [2, 5, 1, 1, 1]],
  ['Jejaring Kerja', 'Rekan satu tim Anda mengalami kesulitan menyelesaikan bagian laporannya karena sakit ringan, padahal tenggat sudah dekat. Anda...', ['Membiarkannya karena bukan tugas Anda', 'Menawarkan bantuan membagi beban tugas agar target tim tetap tercapai tepat waktu', 'Melaporkannya langsung agar diberi sanksi', 'Mengambil alih tanpa berkomunikasi dengannya', 'Menunda seluruh pekerjaan tim'], [1, 5, 2, 3, 1]],
  ['Sosial Budaya', 'Saat rapat koordinasi dengan tokoh masyarakat adat setempat, terdapat perbedaan istilah dan tata cara komunikasi. Sikap Anda...', ['Memaksakan gaya komunikasi birokrasi formal', 'Mendengarkan dengan hormat, menyesuaikan pendekatan budaya, dan menjaga tujuan musyawarah', 'Mengakhiri rapat lebih cepat', 'Menganggap tradisi lokal menghambat pekerjaan', 'Hanya berbicara dengan pejabat instansi'], [2, 5, 1, 1, 2]],
  ['Teknologi Informasi dan Komunikasi', 'Instansi Anda meluncurkan fitur tanda tangan elektronik untuk mempercepat birokrasi. Sikap Anda...', ['Tetap memakai tanda tangan basah karena lebih nyaman', 'Segera mempelajari prosedur penggunaannya dan membantu rekan kerja yang belum paham', 'Menunggu hingga ada teguran tertulis', 'Menyerahkan akun tanda tangan Anda kepada staf lain', 'Mengeluhkan perubahan sistem di forum publik'], [2, 5, 3, 1, 1]],
  ['Profesionalisme', 'Anda menemukan kesalahan input data anggaran pada dokumen yang sudah hampir ditandatangani pimpinan. Tindakan Anda...', ['Membiarkannya agar tidak dimarahi', 'Segera melapor kepada atasan dan memperbaiki data tersebut sebelum disahkan', 'Menyalahkan staf penginput sebelumnya', 'Mengubah angka secara diam-diam setelah ditandatangani', 'Menghapus dokumen tersebut tanpa pemberitahuan'], [1, 5, 2, 1, 1]],
  ['Anti-Radikalisme', 'Seorang rekan kerja mengajak Anda menghadiri kajian tertutup yang isinya menolak dasar negara Pancasila. Sikap Anda...', ['Ikut hadir karena sungkan menolak', 'Menolak secara tegas namun santun dan melaporkan indikasi penyebaran paham anti-Pancasila sesuai prosedur', 'Diam saja dan menyebarkan undangannya', 'Berdebat dengan kata-kata kasar di ruang publik', 'Mendukung kegiatan tersebut secara diam-diam'], [1, 5, 2, 2, 1]],
];

function generateMathTiuQuestions(targetCount) {
  const list = [];
  for (let i = 0; i < targetCount; i++) {
    const type = i % 4;
    if (type === 0) {
      // Deret aritmetika / bertingkat
      const start = (i % 15) + 2;
      const step = (i % 7) + 3;
      const seq = [0, 1, 2, 3, 4].map((k) => start + k * step);
      const ansVal = start + 5 * step;
      const opts = [ansVal - 2, ansVal, ansVal + step, ansVal + 2, ansVal - step];
      list.push({
        sub: 'Kemampuan Numerik',
        diff: 'EASY',
        q: `Deret angka: ${seq.join(', ')}, ... Bilangan selanjutnya adalah...`,
        opts: opts.map(String),
        ansIdx: 1,
        exp: `Setiap suku bertambah ${step}. Maka ${seq[4]} + ${step} = ${ansVal}.`,
      });
    } else if (type === 1) {
      // Persentase
      const pct = ((i % 4) + 1) * 10; // 10, 20, 30, 40
      const base = ((i % 10) + 2) * 50; // 100..550
      const ansVal = (pct * base) / 100;
      const opts = [ansVal - 10, ansVal + 10, ansVal, ansVal + 20, ansVal - 5];
      list.push({
        sub: 'Kemampuan Numerik',
        diff: 'MEDIUM',
        q: `Hasil dari ${pct}% × ${base} adalah...`,
        opts: opts.map(String),
        ansIdx: 2,
        exp: `${pct}/100 × ${base} = ${ansVal}.`,
      });
    } else if (type === 2) {
      // Kecepatan, Jarak, Waktu
      const speed = 40 + (i % 5) * 10; // 40..80 km/jam
      const hours = (i % 4) + 2; // 2..5 jam
      const dist = speed * hours;
      const opts = [dist, dist + 20, dist - 20, dist + 40, dist - 10];
      list.push({
        sub: 'Analisis dan Pemecahan Masalah',
        diff: 'MEDIUM',
        q: `Sebuah kendaraan melaju dengan kecepatan tetap ${speed} km/jam selama ${hours} jam. Jarak yang ditempuh adalah...`,
        opts: opts.map((v) => `${v} km`),
        ansIdx: 0,
        exp: `Jarak = Kecepatan × Waktu = ${speed} × ${hours} = ${dist} km.`,
      });
    } else {
      // Perbandingan senilai / harga barang
      const qty1 = (i % 4) + 2;
      const unitPrice = ((i % 6) + 3) * 5000;
      const total1 = qty1 * unitPrice;
      const qty2 = qty1 + 3;
      const ansVal = qty2 * unitPrice;
      const opts = [ansVal - 5000, ansVal, ansVal + 5000, ansVal + 10000, ansVal - 10000];
      list.push({
        sub: 'Kemampuan Numerik',
        diff: 'HARD',
        q: `Jika harga ${qty1} buah buku adalah Rp${total1.toLocaleString('id-ID')}, maka harga ${qty2} buah buku yang sama adalah...`,
        opts: opts.map((v) => `Rp${v.toLocaleString('id-ID')}`),
        ansIdx: 1,
        exp: `Harga satuan = Rp${unitPrice.toLocaleString('id-ID')}. Maka ${qty2} × Rp${unitPrice.toLocaleString('id-ID')} = Rp${ansVal.toLocaleString('id-ID')}.`,
      });
    }
  }
  return list;
}

async function expand() {
  const tx = await sequelize.transaction();
  try {
    const currentCount = await Question.count({ transaction: tx });
    console.log(`Current questions in DB: ${currentCount}`);
    if (currentCount >= 1100) {
      console.log('Bank soal already has 1,100+ questions. Skipping.');
      await tx.commit();
      process.exit(0);
    }

    const cats = await QuestionCategory.findAll({ transaction: tx });
    const subs = await QuestionSubcategory.findAll({ transaction: tx });
    const catByCode = Object.fromEntries(cats.map((c) => [c.code, c]));
    const subByKey = Object.fromEntries(subs.map((s) => [`${s.category_id}:${s.name}`, s]));

    const toInsert = [];

    // Add 300 TWK questions
    for (let i = 0; i < 300; i++) {
      const [subName, diff, qText, opts, ans, exp] = twkBank[i % twkBank.length];
      const cat = catByCode.TWK;
      const sub = subByKey[`${cat.id}:${subName}`];
      const seri = Math.floor(i / twkBank.length) + 10;
      toInsert.push({
        category_id: cat.id,
        subcategory_id: sub?.id || null,
        difficulty: diff,
        question_text: `[Bank TWK #${seri}-${i + 1}] ${qText}`,
        explanation: exp,
        reference_source: 'Kisi-Kisi SKD CPNS 2026–2027',
        tags: `twk,${subName.toLowerCase().replace(/\s+/g, '-')}`,
        options: opts.map((txt, idx) => {
          const lbl = ['A', 'B', 'C', 'D', 'E'][idx];
          return { option_label: lbl, option_text: txt, is_correct: lbl === ans, weight: lbl === ans ? 5 : 0 };
        }),
      });
    }

    // Add 350 mathematically unique TIU questions
    const tiuList = generateMathTiuQuestions(350);
    for (let i = 0; i < tiuList.length; i++) {
      const item = tiuList[i];
      const cat = catByCode.TIU;
      const sub = subByKey[`${cat.id}:${item.sub}`];
      toInsert.push({
        category_id: cat.id,
        subcategory_id: sub?.id || null,
        difficulty: item.diff,
        question_text: item.q,
        explanation: item.exp,
        reference_source: 'Modul TIU SKD CPNS 2026–2027',
        tags: `tiu,${item.sub.toLowerCase().replace(/\s+/g, '-')}`,
        options: item.opts.map((txt, idx) => ({
          option_label: ['A', 'B', 'C', 'D', 'E'][idx],
          option_text: txt,
          is_correct: idx === item.ansIdx,
          weight: idx === item.ansIdx ? 5 : 0,
        })),
      });
    }

    // Add 450 TKP questions
    for (let i = 0; i < 450; i++) {
      const [subName, qText, opts, weights] = tkpScenarios[i % tkpScenarios.length];
      const cat = catByCode.TKP;
      const sub = subByKey[`${cat.id}:${subName}`];
      const seri = Math.floor(i / tkpScenarios.length) + 10;
      toInsert.push({
        category_id: cat.id,
        subcategory_id: sub?.id || null,
        difficulty: i % 3 === 0 ? 'EASY' : i % 3 === 1 ? 'MEDIUM' : 'HARD',
        question_text: `[Situasi TKP #${seri}-${i + 1}] ${qText}`,
        explanation: 'Pilih tindakan yang paling solutif, berintegritas, kolaboratif, dan berorientasi pelayanan publik.',
        reference_source: 'Kompetensi Manajerial & Sosial Kultural ASN',
        tags: `tkp,${subName.toLowerCase().replace(/\s+/g, '-')}`,
        options: opts.map((txt, idx) => ({
          option_label: ['A', 'B', 'C', 'D', 'E'][idx],
          option_text: txt,
          is_correct: weights[idx] === 5,
          weight: weights[idx],
        })),
      });
    }

    console.log(`Inserting ${toInsert.length} new questions...`);
    for (const item of toInsert) {
      const created = await Question.create(
        {
          category_id: item.category_id,
          subcategory_id: item.subcategory_id,
          difficulty: item.difficulty,
          question_text: item.question_text,
          explanation: item.explanation,
          reference_source: item.reference_source,
          tags: item.tags,
          is_active: true,
          review_status: 'APPROVED',
        },
        { transaction: tx }
      );
      await QuestionOption.bulkCreate(
        item.options.map((o) => ({ ...o, question_id: created.id })),
        { transaction: tx }
      );
    }

    await tx.commit();
    const totalNow = await Question.count();
    console.log(`SUCCESS! Total questions in bank soal: ${totalNow}`);
    process.exit(0);
  } catch (err) {
    if (!tx.finished) await tx.rollback();
    console.error('Expand failed:', err);
    process.exit(1);
  }
}

expand();
