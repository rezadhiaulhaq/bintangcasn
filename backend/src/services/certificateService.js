const PDFDocument = require('pdfkit');
const QRCode = require('qrcode');

/**
 * Generate a verified landscape A4 PDF certificate with an embedded QR verification code.
 */
async function generateCertificateBuffer({
  attempt,
  result,
  batch,
  user,
  categoryBreakdown = [],
  verificationCode,
  verificationUrl,
}) {
  const qrBuffer = await QRCode.toBuffer(verificationUrl, {
    width: 120,
    margin: 1,
    color: { dark: '#0f172a', light: '#ffffff' },
  });

  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({
      size: 'A4',
      layout: 'landscape',
      margin: 40,
    });
    const chunks = [];
    doc.on('data', (c) => chunks.push(c));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    const W = doc.page.width;
    const H = doc.page.height;

    // Frame borders
    doc.rect(20, 20, W - 40, H - 40).lineWidth(3).strokeColor('#1e3a8a').stroke();
    doc.rect(28, 28, W - 56, H - 56).lineWidth(1).strokeColor('#cbd5e1').stroke();

    // Header band
    doc.rect(28, 28, W - 56, 78).fill('#0f172a');
    doc.fillColor('#38bdf8').font('Helvetica-Bold').fontSize(11)
      .text('PLATFORM TRYOUT BINTANG CASN • SIMULASI CAT TERSTANDAR', 48, 46);
    doc.fillColor('#ffffff').font('Helvetica-Bold').fontSize(22)
      .text('SERTIFIKAT HASIL EVALUASI TRYOUT', 48, 66);

    // Body title & participant
    doc.fillColor('#475569').font('Helvetica').fontSize(11)
      .text('Diberikan kepada peserta simulasi:', 48, 128);
    doc.fillColor('#0f172a').font('Helvetica-Bold').fontSize(24)
      .text(String(user?.full_name || '-').toUpperCase(), 48, 148);
    doc.fillColor('#64748b').font('Helvetica').fontSize(10)
      .text(`${user?.email || '-'}  •  ${batch?.name || '-'} (${batch?.exam_date || '-'})  •  ${batch?.period?.name || ''}`, 48, 180);

    // Total Score highlight box
    doc.roundedRect(48, 210, 210, 120, 10).fill('#eff6ff').strokeColor('#93c5fd').lineWidth(1).stroke();
    doc.fillColor('#1e40af').font('Helvetica-Bold').fontSize(10)
      .text('TOTAL SKOR SIMULASI', 64, 226);
    doc.fillColor('#0f172a').font('Helvetica-Bold').fontSize(42)
      .text(String(result.total_score), 64, 245);
    doc.fillColor(result.passed_all ? '#047857' : '#b45309').font('Helvetica-Bold').fontSize(10)
      .text(result.passed_all ? 'MEMENUHI AMBANG BATAS' : 'BELUM MEMENUHI PG', 64, 302);

    // Breakdown boxes
    const items = categoryBreakdown.length > 0
      ? categoryBreakdown
      : [
          { category_code: 'TWK', score: result.twk_score, passing_grade: batch?.period?.passing_grade_twk ?? 65, passed: result.passed_twk },
          { category_code: 'TIU', score: result.tiu_score, passing_grade: batch?.period?.passing_grade_tiu ?? 80, passed: result.passed_tiu },
          { category_code: 'TKP', score: result.tkp_score, passing_grade: batch?.period?.passing_grade_tkp ?? 166, passed: result.passed_tkp },
        ];

    const startX = 280;
    const boxW = Math.min(155, Math.floor((W - 330) / Math.max(1, items.length)) - 10);
    items.slice(0, 4).forEach((it, idx) => {
      const bx = startX + idx * (boxW + 12);
      doc.roundedRect(bx, 210, boxW, 120, 10).fill('#ffffff').strokeColor('#e2e8f0').lineWidth(1).stroke();
      doc.fillColor('#1d4ed8').font('Helvetica-Bold').fontSize(12).text(it.category_code, bx + 14, 226);
      doc.fillColor('#0f172a').font('Helvetica-Bold').fontSize(28).text(String(it.score), bx + 14, 250);
      doc.fillColor('#64748b').font('Helvetica').fontSize(9).text(`PG: ${it.passing_grade ?? '-'}`, bx + 14, 290);
      doc.fillColor(it.passed ? '#059669' : '#e11d48').font('Helvetica-Bold').fontSize(9)
        .text(it.passed ? 'LULUS PG' : 'DI BAWAH PG', bx + 14, 306);
    });

    // Metadata & QR Verification
    const mins = Math.floor((result.completion_seconds || 0) / 60);
    const secs = (result.completion_seconds || 0) % 60;
    doc.fillColor('#334155').font('Helvetica').fontSize(10)
      .text(`Waktu Pengerjaan: ${mins} menit ${secs} detik   •   Benar: ${result.correct_count}   •   Salah: ${result.wrong_count}   •   Kosong: ${result.unanswered_count}`, 48, 358);
    doc.fillColor('#334155').font('Helvetica').fontSize(10)
      .text(`Tanggal Terbit: ${new Date(result.created_at || Date.now()).toLocaleDateString('id-ID', { dateStyle: 'long' })}   •   Kode Verifikasi: ${verificationCode}`, 48, 378);

    // QR Code bottom-right
    doc.image(qrBuffer, W - 165, H - 175, { width: 110, height: 110 });
    doc.fillColor('#475569').font('Helvetica').fontSize(8)
      .text('Scan QR untuk validasi keaslian skor', W - 185, H - 60, { width: 150, align: 'center' });

    // Disclaimer footer
    doc.fillColor('#64748b').font('Helvetica-Oblique').fontSize(8.5)
      .text(
        'Catatan: Sertifikat ini merupakan laporan evaluasi mandiri Platform Tryout Bintang CASN dan bukan dokumen resmi kelulusan seleksi ASN/BKN.',
        48,
        H - 65,
        { width: W - 260 }
      );

    doc.end();
  });
}

module.exports = { generateCertificateBuffer };
