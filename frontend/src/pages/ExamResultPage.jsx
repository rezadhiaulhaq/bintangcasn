import React, { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, ReferenceLine } from 'recharts';
import { Award, CheckCircle2, XCircle, ArrowLeft, Printer, Flag, Clock, Target, FileDown, Youtube } from 'lucide-react';
import api, { BASE_ORIGIN } from '../services/api';
import Badge from '../components/Badge';
import DashboardLayout from '../layouts/DashboardLayout';
import RichContent from '../components/RichContent';
import { participantNav } from './ParticipantDashboard';
import { useAuth } from '../contexts/AuthContext';

export default function ExamResultPage() {
  const { attemptId } = useParams();
  const { user } = useAuth();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [filterMode, setFilterMode] = useState('ALL');
  const [reportModal, setReportModal] = useState(null);
  const [submittingReport, setSubmittingReport] = useState(false);

  useEffect(() => {
    api.get(`/exams/${attemptId}/result`)
      .then((res) => setData(res.data.data))
      .finally(() => setLoading(false));
  }, [attemptId]);

  if (loading) {
    return <DashboardLayout title="Hasil Ujian" navItems={participantNav}><p className="text-slate-500">Memuat hasil...</p></DashboardLayout>;
  }
  if (!data) {
    return <DashboardLayout title="Hasil Ujian" navItems={participantNav}><p className="text-rose-600">Hasil ujian tidak ditemukan.</p></DashboardLayout>;
  }

  const {
    result,
    categoryBreakdown = [],
    batch,
    formationTrack = 'UMUM',
    thresholds,
    subcategoryAnalytics = [],
    categoryTimeStats = [],
    reviewQuestions,
    showExplanation,
  } = data;
  const period = batch?.period;
  const isSkd = !period?.exam_type || period.exam_type === 'CPNS_SKD';
  const pgTwk = thresholds?.twk ?? period?.passing_grade_twk ?? 65;
  const pgTiu = thresholds?.tiu ?? period?.passing_grade_tiu ?? 80;
  const pgTkp = thresholds?.tkp ?? period?.passing_grade_tkp ?? 166;
  const chartData = !isSkd && categoryBreakdown.length > 0
    ? categoryBreakdown.map((c) => ({ name: c.category_code, nilai: c.score, pg: c.passing_grade }))
    : [
        { name: 'TWK', nilai: result.twk_score, pg: pgTwk },
        { name: 'TIU', nilai: result.tiu_score, pg: pgTiu },
        { name: 'TKP', nilai: result.tkp_score, pg: pgTkp },
      ];

  const handleDownloadPdf = async () => {
    try {
      const res = await api.get(`/exams/${attemptId}/certificate.pdf`, { responseType: 'blob' });
      const url = window.URL.createObjectURL(new Blob([res.data], { type: 'application/pdf' }));
      const a = document.createElement('a');
      a.href = url;
      a.setAttribute('download', `sertifikat_cat_${attemptId.slice(0, 8)}.pdf`);
      document.body.appendChild(a);
      a.click();
      a.remove();
    } catch {
      alert('Gagal mengunduh sertifikat PDF.');
    }
  };

  const handleReportSubmit = async (e) => {
    e.preventDefault();
    if (!reportModal) return;
    setSubmittingReport(true);
    try {
      const res = await api.post(`/exams/questions/${reportModal.question_id}/report`, {
        attempt_id: attemptId,
        reason: reportModal.reason,
        description: reportModal.description,
      });
      setReportModal(null);
      alert(res.data.message || 'Laporan berhasil dikirim.');
    } catch (err) {
      alert(err.response?.data?.message || 'Gagal mengirim laporan soal.');
    } finally {
      setSubmittingReport(false);
    }
  };

  const filteredQuestions = (reviewQuestions || []).filter((q) => {
    if (filterMode === 'WRONG') return q.score_awarded < 5;
    if (filterMode === 'CORRECT') return q.score_awarded === 5;
    if (['TWK', 'TIU', 'TKP'].includes(filterMode)) return q.category === filterMode;
    return true;
  });

  return (
    <DashboardLayout title="Hasil & Pembahasan Tryout" navItems={participantNav}>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3 no-print">
          <Link to="/dashboard/history" className="inline-flex items-center gap-1.5 text-sm font-semibold text-blue-600 hover:underline">
            <ArrowLeft className="w-4 h-4" /> Kembali ke Riwayat
          </Link>
          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={handleDownloadPdf}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-blue-600 text-white text-xs font-bold hover:bg-blue-700"
            >
              <FileDown className="w-4 h-4" /> Unduh Sertifikat PDF (QR)
            </button>
            <button
              onClick={() => window.print()}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-bold hover:bg-slate-800"
            >
              <Printer className="w-4 h-4" /> Cetak Ringkasan
            </button>
          </div>
        </div>

        {/* Printable Header */}
        <div className="bg-white p-6 rounded-2xl border border-slate-200 flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <p className="text-xs font-bold uppercase tracking-wider text-blue-600">Ringkasan Hasil Simulasi SKD CPNS 2026–2027</p>
              <Badge variant="blue">Jalur: {formationTrack}</Badge>
            </div>
            <h2 className="text-xl font-extrabold text-slate-900 mt-1">{user?.full_name}</h2>
            <p className="text-xs text-slate-500 mt-0.5">{batch?.name} ({batch?.exam_date}) • {period?.name}</p>
          </div>
          <div className="text-right">
            <p className="text-xs text-slate-500">Benar: <strong>{result.correct_count}</strong> • Salah: <strong>{result.wrong_count}</strong> • Kosong: <strong>{result.unanswered_count}</strong></p>
            <p className="text-xs text-slate-500 mt-0.5">Waktu Pengerjaan: <strong>{Math.floor(result.completion_seconds / 60)} menit {result.completion_seconds % 60} detik</strong></p>
          </div>
        </div>

        {/* Score Summary */}
        <div className="grid md:grid-cols-4 gap-4">
          <div className="bg-slate-900 text-white p-6 rounded-2xl flex flex-col justify-between">
            <div className="flex items-center justify-between">
              <span className="text-xs text-cyan-300 font-bold uppercase">Total Skor SKD</span>
              <Award className="w-5 h-5 text-cyan-400" />
            </div>
            <p className="text-4xl font-extrabold mt-2">{result.total_score}</p>
            <Badge variant={result.passed_all ? 'green' : 'yellow'} className="mt-3 w-fit">
              {result.passed_all ? 'Memenuhi Ambang Batas Simulasi' : 'Belum Memenuhi Ambang Batas'}
            </Badge>
          </div>

          {(!isSkd && categoryBreakdown.length > 0
            ? categoryBreakdown.map((c) => ({
                label: c.category_code,
                score: c.score,
                max: c.max_score,
                pg: c.passing_grade,
                pass: c.passed,
              }))
            : [
                { label: 'TWK', score: result.twk_score, max: 150, pg: pgTwk, pass: result.passed_twk },
                { label: 'TIU', score: result.tiu_score, max: 175, pg: pgTiu, pass: result.passed_tiu },
                { label: 'TKP', score: result.tkp_score, max: 225, pg: pgTkp, pass: result.passed_tkp },
              ]
          ).map((item) => (
            <div key={item.label} className="bg-white p-6 rounded-2xl border border-slate-200">
              <div className="flex items-center justify-between">
                <span className="font-bold text-slate-700">{item.label}</span>
                {item.pass ? <CheckCircle2 className="w-5 h-5 text-emerald-500" /> : <XCircle className="w-5 h-5 text-rose-500" />}
              </div>
              <p className="text-3xl font-extrabold text-slate-900 mt-2">{item.score} <span className="text-sm font-normal text-slate-400">/ {item.max}</span></p>
              <p className="text-xs text-slate-500 mt-2">
                Ambang batas simulasi: {item.pg > 0 ? item.pg : 'Ikut Total'}
                {thresholds?.min_total > 0 && item.label === 'TKP' ? ` (Total ≥ ${thresholds.min_total})` : ''}
              </p>
            </div>
          ))}
        </div>

        {/* Chart */}
        <div className="bg-white p-6 rounded-2xl border border-slate-200">
          <h3 className="font-bold text-slate-900 mb-4">Grafik Perbandingan Nilai vs Ambang Batas</h3>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData}>
                <XAxis dataKey="name" />
                <YAxis />
                <Tooltip />
                <ReferenceLine y={0} stroke="#cbd5e1" />
                <Bar dataKey="nilai" name="Nilai Anda" fill="#2563eb" radius={[6, 6, 0, 0]} />
                <Bar dataKey="pg" name="Ambang Batas" fill="#94a3b8" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
          <p className="text-xs text-slate-500 mt-3">
            * Hasil tryout ini merupakan simulasi evaluasi mandiri dan bukan merupakan kelulusan resmi CPNS.
          </p>
        </div>

        {/* Subcategory & Time Analytics */}
        {subcategoryAnalytics.length > 0 && (
          <div className="grid lg:grid-cols-3 gap-6 no-print">
            <div className="lg:col-span-2 bg-white p-6 rounded-2xl border border-slate-200 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="font-bold text-slate-900 flex items-center gap-2">
                  <Target className="w-5 h-5 text-blue-600" /> Analisis Penguasaan per Subkategori
                </h3>
                <span className="text-xs text-slate-500">Diurutkan dari yang paling perlu ditingkatkan</span>
              </div>
              <div className="space-y-3 max-h-96 overflow-y-auto pr-1">
                {subcategoryAnalytics.map((s) => {
                  const barColor =
                    s.accuracy_pct >= 75 ? 'bg-emerald-500' : s.accuracy_pct >= 50 ? 'bg-amber-500' : 'bg-rose-500';
                  return (
                    <div key={`${s.category_code}-${s.subcategory_name}`} className="space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold text-slate-800">
                          <span className="text-blue-700 font-bold mr-1.5">[{s.category_code}]</span>
                          {s.subcategory_name}
                        </span>
                        <span className="text-slate-600">
                          <strong>{s.accuracy_pct}%</strong> ({s.earned_points}/{s.max_points} poin • {s.total_questions} soal • ~{s.avg_time_seconds}d/soal)
                        </span>
                      </div>
                      <div className="w-full h-2.5 bg-slate-100 rounded-full overflow-hidden">
                        <div className={`h-full ${barColor} transition-all`} style={{ width: `${s.accuracy_pct}%` }} />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="bg-white p-6 rounded-2xl border border-slate-200 space-y-4 h-fit">
              <h3 className="font-bold text-slate-900 flex items-center gap-2">
                <Clock className="w-5 h-5 text-blue-600" /> Kecepatan Pengerjaan
              </h3>
              <div className="space-y-3">
                {categoryTimeStats.map((c) => (
                  <div key={c.category} className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between">
                    <div>
                      <p className="text-xs font-bold text-blue-700">{c.category}</p>
                      <p className="text-xs text-slate-500">{c.total_questions} soal</p>
                    </div>
                    <div className="text-right">
                      <p className="text-lg font-extrabold text-slate-900">{c.avg_time_seconds} dtk</p>
                      <p className="text-[11px] text-slate-500">rata-rata per soal</p>
                    </div>
                  </div>
                ))}
              </div>
              {subcategoryAnalytics.slice(0, 3).length > 0 && (
                <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900 space-y-1">
                  <p className="font-bold">Prioritas Belajar Berikutnya:</p>
                  <ul className="list-disc pl-4 space-y-0.5">
                    {subcategoryAnalytics.slice(0, 3).map((w) => (
                      <li key={w.subcategory_name}>{w.subcategory_name} ({w.accuracy_pct}%)</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Pembahasan */}
        {showExplanation && reviewQuestions.length > 0 && (
          <div className="bg-white p-6 rounded-2xl border border-slate-200 space-y-5 no-print">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h3 className="font-bold text-lg text-slate-900">Pembahasan Soal ({filteredQuestions.length} Soal)</h3>
              <div className="flex flex-wrap gap-1.5">
                {[
                  { k: 'ALL', l: 'Semua' },
                  { k: 'WRONG', l: 'Belum Maksimal' },
                  { k: 'CORRECT', l: 'Poin Penuh' },
                  { k: 'TWK', l: 'TWK' },
                  { k: 'TIU', l: 'TIU' },
                  { k: 'TKP', l: 'TKP' },
                ].map((f) => (
                  <button
                    key={f.k}
                    onClick={() => setFilterMode(f.k)}
                    className={`px-3 py-1 rounded-lg text-xs font-semibold ${filterMode === f.k ? 'bg-blue-600 text-white' : 'bg-slate-100 text-slate-700'}`}
                  >
                    {f.l}
                  </button>
                ))}
              </div>
            </div>
            {filteredQuestions.map((q) => (
              <div key={q.number} className="p-4 rounded-xl border border-slate-200 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-xs font-bold text-blue-700 bg-blue-50 px-2.5 py-1 rounded-md">
                      No. {q.number} • {q.category}{q.subcategory ? ` (${q.subcategory})` : ''}
                    </span>
                    {q.time_spent_seconds > 0 && (
                      <span className="text-[11px] text-slate-500 bg-slate-100 px-2 py-0.5 rounded">
                        ⏱ {q.time_spent_seconds} dtk
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="text-xs font-semibold text-slate-600">
                      Jawaban Anda: <strong>{q.selected_option || '-'}</strong> • Poin: <strong>{q.score_awarded}</strong>
                    </span>
                    <button
                      type="button"
                      onClick={() => setReportModal({ question_id: q.question_id, number: q.number, reason: 'KUNCI_SALAH', description: '' })}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-rose-200 bg-rose-50 text-rose-700 text-[11px] font-semibold hover:bg-rose-100"
                    >
                      <Flag className="w-3 h-3" /> Laporkan Soal
                    </button>
                  </div>
                </div>
                <RichContent text={q.question_text} className="text-sm font-medium text-slate-900" />
                {q.image_url && (
                  <img
                    src={q.image_url.startsWith('http') ? q.image_url : `${BASE_ORIGIN}${q.image_url}`}
                    alt={`Gambar Soal ${q.number}`}
                    className="max-h-56 object-contain rounded-lg border border-slate-200 bg-slate-50"
                  />
                )}
                <div className="grid sm:grid-cols-2 gap-1.5 text-xs pt-1">
                  {q.options.map((o) => (
                    <div key={o.option_label} className={`p-2 rounded-lg border ${o.is_correct ? 'bg-emerald-50 border-emerald-300 font-semibold text-emerald-900' : 'bg-slate-50 border-slate-200 text-slate-700'}`}>
                      <div>{o.option_label}. <RichContent text={o.option_text} inline /> {q.category === 'TKP' ? `(Bobot ${o.weight})` : o.is_correct ? '(Kunci)' : ''}</div>
                      {o.image_url && (
                        <img
                          src={o.image_url.startsWith('http') ? o.image_url : `${BASE_ORIGIN}${o.image_url}`}
                          alt={`Opsi ${o.option_label}`}
                          className="mt-1.5 max-h-24 object-contain rounded border border-slate-200 bg-white p-0.5"
                        />
                      )}
                    </div>
                  ))}
                </div>
                {q.explanation && (
                  <div className="mt-2 p-3 rounded-lg bg-blue-50/60 text-xs text-slate-700 space-y-1">
                    <strong>Pembahasan:</strong>
                    <RichContent text={q.explanation} />
                  </div>
                )}
                {q.video_url && (
                  <div className="mt-1.5">
                    <a
                      href={q.video_url}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-rose-50 text-rose-700 border border-rose-200 text-xs font-bold hover:bg-rose-100"
                    >
                      <Youtube className="w-3.5 h-3.5" /> Tonton Video Pembahasan
                    </a>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
        {reportModal && (
          <div className="fixed inset-0 bg-slate-900/60 z-50 flex items-center justify-center p-4 no-print">
            <form onSubmit={handleReportSubmit} className="bg-white rounded-2xl p-6 max-w-md w-full space-y-4 shadow-xl">
              <h3 className="font-bold text-lg text-slate-900">Laporkan Soal No. {reportModal.number}</h3>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Kategori Masalah</label>
                <select
                  value={reportModal.reason}
                  onChange={(e) => setReportModal((m) => ({ ...m, reason: e.target.value }))}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                >
                  <option value="KUNCI_SALAH">Kunci Jawaban / Bobot Salah</option>
                  <option value="TYPO_SOAL">Salah Ketik / Kalimat Tidak Jelas</option>
                  <option value="GAMBAR_RUSAK">Gambar Tidak Tampil / Buram</option>
                  <option value="PEMBAHASAN_KURANG">Pembahasan Perlu Diperbaiki</option>
                  <option value="LAINNYA">Lainnya</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Detail Laporan</label>
                <textarea
                  required
                  minLength={5}
                  rows={3}
                  value={reportModal.description}
                  onChange={(e) => setReportModal((m) => ({ ...m, description: e.target.value }))}
                  placeholder="Jelaskan letak kesalahan kunci atau soal..."
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                />
              </div>
              <div className="flex justify-end gap-2">
                <button type="button" onClick={() => setReportModal(null)} className="px-4 py-2 rounded-lg border text-sm">Batal</button>
                <button type="submit" disabled={submittingReport} className="px-4 py-2 rounded-lg bg-rose-600 text-white text-sm font-bold disabled:opacity-60">
                  {submittingReport ? 'Mengirim...' : 'Kirim Laporan'}
                </button>
              </div>
            </form>
          </div>
        )}
      </div>
    </DashboardLayout>
  );
}
