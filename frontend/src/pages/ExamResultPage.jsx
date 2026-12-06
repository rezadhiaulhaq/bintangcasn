import React, { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, ReferenceLine, CartesianGrid, Legend } from 'recharts';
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
  const [analyticsTab, setAnalyticsTab] = useState('ALL');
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

  const handlePrintSummary = () => {
    if (filterMode !== 'ALL') {
      setFilterMode('ALL');
      requestAnimationFrame(() => {
        setTimeout(() => window.print(), 60);
      });
    } else {
      window.print();
    }
  };

  return (
    <DashboardLayout title="Hasil & Pembahasan Tryout" navItems={participantNav}>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3 no-print">
          <Link to="/dashboard/history" className="inline-flex items-center gap-1.5 text-sm font-bold text-[#2563EB] hover:underline">
            <ArrowLeft className="w-4 h-4" /> Kembali ke Riwayat
          </Link>
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={handleDownloadPdf}
              className="inline-flex items-center gap-2 min-h-[42px] px-5 rounded-full bg-[#2563EB] text-white text-xs font-bold hover:bg-[#1D4ED8] transition-colors"
            >
              <FileDown className="w-4 h-4" /> Unduh Sertifikat PDF (QR)
            </button>
            <button
              type="button"
              onClick={handlePrintSummary}
              className="inline-flex items-center gap-2 min-h-[42px] px-5 rounded-full bg-white border border-slate-200 text-[#1E2030] text-xs font-bold hover:bg-slate-50 transition-colors"
            >
              <Printer className="w-4 h-4" /> Cetak Ringkasan
            </button>
          </div>
        </div>

        {/* Printable Header */}
        <div className="bg-white p-6 rounded-2xl border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <p className="text-[11px] font-bold uppercase tracking-wider text-[#2563EB]">
                Ringkasan Hasil Simulasi SKD CPNS 2026–2027
              </p>
              <span className="px-2.5 py-0.5 rounded-full bg-[#EFF6FF] text-[#1D4ED8] border border-[#DBEAFE] text-[11px] font-bold">
                Jalur: {formationTrack}
              </span>
            </div>
            <h2 className="text-xl font-extrabold text-[#1E2030] mt-1.5">{user?.full_name}</h2>
            <p className="text-xs text-[#525866] mt-0.5">
              {batch?.name} ({batch?.exam_date}) · {period?.name}
            </p>
          </div>
          <div className="sm:text-right space-y-1 text-xs text-[#525866] font-telemetry bg-[#F8FAFC] border border-slate-200 rounded-xl px-4 py-3">
            <p>
              Benar: <strong className="text-[#15803D]">{result.correct_count}</strong> · Salah:{' '}
              <strong className="text-[#B91C1C]">{result.wrong_count}</strong> · Kosong:{' '}
              <strong className="text-[#1E2030]">{result.unanswered_count}</strong>
            </p>
            <p>
              Waktu Pengerjaan:{' '}
              <strong className="text-[#1E2030]">
                {Math.floor(result.completion_seconds / 60)} menit {result.completion_seconds % 60} detik
              </strong>
            </p>
          </div>
        </div>

        {/* Score Summary */}
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-[#2563EB] text-white p-6 rounded-2xl shadow-[0_14px_30px_-14px_rgba(37,99,235,0.45)] flex flex-col justify-between">
            <div className="flex items-center justify-between">
              <span className="text-[11px] text-[#DBEAFE] font-bold uppercase tracking-wider">Total Skor SKD</span>
              <Award className="w-5 h-5 text-[#DBEAFE]" />
            </div>
            <p className="text-4xl font-extrabold font-telemetry mt-2">{result.total_score}</p>
            <span
              className={`mt-3 w-fit px-3 py-1 rounded-full text-[11px] font-bold ${
                result.passed_all
                  ? 'bg-[#ECFDF5] text-[#15803D]'
                  : 'bg-[#FEF9C3] text-[#854D0E]'
              }`}
            >
              {result.passed_all ? 'Memenuhi Ambang Batas' : 'Belum Memenuhi Ambang Batas'}
            </span>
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
            <div key={item.label} className="bg-white p-6 rounded-2xl border border-slate-200 flex flex-col justify-between">
              <div className="flex items-center justify-between">
                <span className="font-extrabold text-sm text-[#1E2030]">{item.label}</span>
                <span
                  className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${
                    item.pass
                      ? 'bg-[#ECFDF5] text-[#15803D] border-[#A7F3D0]'
                      : 'bg-[#FEE2E2] text-[#B91C1C] border-[#FECACA]'
                  }`}
                >
                  {item.pass ? <CheckCircle2 className="w-3 h-3" /> : <XCircle className="w-3 h-3" />}
                  <span>{item.pass ? 'Lulus PG' : 'Di Bawah PG'}</span>
                </span>
              </div>
              <p className="text-3xl font-extrabold font-telemetry text-[#1E2030] mt-2">
                {item.score} <span className="text-sm font-normal text-[#525866]">/ {item.max}</span>
              </p>
              <p className="text-xs text-[#525866] font-telemetry mt-3">
                Ambang batas: {item.pg > 0 ? item.pg : 'Ikut Total'}
                {thresholds?.min_total > 0 && item.label === 'TKP' ? ` (Total ≥ ${thresholds.min_total})` : ''}
              </p>
            </div>
          ))}
        </div>

        {/* Chart */}
        <div className="bg-white p-6 rounded-2xl border border-slate-200">
          <h3 className="font-extrabold text-[#1E2030] mb-4">Grafik Perbandingan Nilai vs Ambang Batas</h3>
          <div className="h-52">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData} barGap={8}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E2E8F0" />
                <XAxis dataKey="name" tick={{ fill: '#1E2030', fontSize: 12, fontWeight: 700 }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fill: '#525866', fontSize: 11 }} axisLine={false} tickLine={false} />
                <Tooltip
                  contentStyle={{ borderRadius: '12px', borderColor: '#E2E8F0', fontSize: '12px' }}
                />
                <Legend wrapperStyle={{ fontSize: '12px', paddingTop: '8px' }} />
                <ReferenceLine y={0} stroke="#CBD5E1" />
                <Bar dataKey="nilai" name="Nilai Anda" fill="#2563EB" radius={[6, 6, 0, 0]} maxBarSize={52} />
                <Bar dataKey="pg" name="Ambang Batas" fill="#CBD5E1" radius={[6, 6, 0, 0]} maxBarSize={52} />
              </BarChart>
            </ResponsiveContainer>
          </div>
          <p className="text-[11px] text-[#525866] mt-3">
            * Hasil tryout ini merupakan simulasi evaluasi mandiri dan bukan merupakan kelulusan resmi CPNS.
          </p>
        </div>

        {/* Subcategory & Time Analytics (Clean Tabbed Table) */}
        {subcategoryAnalytics.length > 0 && (
          <div className="grid lg:grid-cols-3 gap-5 no-print items-start">
            <div className="lg:col-span-2 bg-white p-6 rounded-2xl border border-slate-200 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="font-extrabold text-[#1E2030] flex items-center gap-2">
                    <Target className="w-4 h-4 text-[#2563EB]" /> Ringkasan Penguasaan Materi
                  </h3>
                  <p className="text-xs text-[#525866] mt-0.5">Diurutkan dari materi yang paling perlu latihan.</p>
                </div>
                <div className="flex items-center gap-1.5">
                  {['ALL', 'TWK', 'TIU', 'TKP'].map((tab) => (
                    <button
                      key={tab}
                      type="button"
                      onClick={() => setAnalyticsTab(tab)}
                      className={`px-3 py-1 rounded-full text-xs font-bold border transition-colors ${
                        analyticsTab === tab
                          ? 'bg-[#2563EB] text-white border-[#2563EB]'
                          : 'bg-[#F8FAFC] text-[#525866] border-slate-200 hover:text-[#1E2030]'
                      }`}
                    >
                      {tab === 'ALL' ? 'Semua' : tab}
                    </button>
                  ))}
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 text-[#525866]">
                      <th className="py-2.5 pr-3 font-bold">Materi</th>
                      <th className="py-2.5 px-3 font-bold text-center">Soal</th>
                      <th className="py-2.5 px-3 font-bold text-right">Poin</th>
                      <th className="py-2.5 pl-3 font-bold text-right">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {subcategoryAnalytics
                      .filter((s) => analyticsTab === 'ALL' || s.category_code === analyticsTab)
                      .map((s) => {
                        const status =
                          s.accuracy_pct >= 75
                            ? { text: `${s.accuracy_pct}% · Kuasai`, cls: 'bg-[#ECFDF5] text-[#15803D] border-[#A7F3D0]' }
                            : s.accuracy_pct >= 50
                            ? { text: `${s.accuracy_pct}% · Cukup`, cls: 'bg-[#FEF9C3] text-[#854D0E] border-[#FDE047]' }
                            : { text: `${s.accuracy_pct}% · Latih Lagi`, cls: 'bg-[#FEE2E2] text-[#B91C1C] border-[#FECACA]' };
                        return (
                          <tr key={`${s.category_code}-${s.subcategory_name}`}>
                            <td className="py-2.5 pr-3 font-semibold text-[#1E2030]">
                              <span className="text-[#2563EB] font-bold font-telemetry mr-1.5">[{s.category_code}]</span>
                              {s.subcategory_name}
                            </td>
                            <td className="py-2.5 px-3 text-center font-telemetry text-[#525866]">{s.total_questions}</td>
                            <td className="py-2.5 px-3 text-right font-telemetry font-bold text-[#1E2030]">
                              {s.earned_points}/{s.max_points}
                            </td>
                            <td className="py-2.5 pl-3 text-right">
                              <span className={`inline-block px-2.5 py-0.5 rounded-full text-[11px] font-bold border font-telemetry ${status.cls}`}>
                                {status.text}
                              </span>
                            </td>
                          </tr>
                        );
                      })}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="bg-white p-6 rounded-2xl border border-slate-200 space-y-5">
              <div>
                <h3 className="font-extrabold text-[#1E2030] flex items-center gap-2">
                  <Clock className="w-4 h-4 text-[#2563EB]" /> Waktu per Subtes
                </h3>
                <div className="mt-3 divide-y divide-slate-100 text-xs">
                  {categoryTimeStats.map((c) => (
                    <div key={c.category} className="py-2.5 flex items-center justify-between">
                      <div>
                        <span className="font-bold text-[#1E2030]">{c.category}</span>
                        <span className="text-[#525866] ml-2 font-telemetry">({c.total_questions} soal)</span>
                      </div>
                      <span className="font-extrabold font-telemetry text-[#1E2030]">
                        {c.avg_time_seconds > 0 ? `${c.avg_time_seconds} dtk/soal` : '< 1 dtk/soal'}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              {subcategoryAnalytics.slice(0, 3).length > 0 && (
                <div className="pt-4 border-t border-slate-100 space-y-2">
                  <p className="text-xs font-extrabold text-[#1E2030]">Fokus Latihan Berikutnya</p>
                  <ul className="space-y-1.5 text-xs text-[#525866]">
                    {subcategoryAnalytics.slice(0, 3).map((w) => (
                      <li key={`${w.category_code}-${w.subcategory_name}`} className="flex items-center justify-between gap-2">
                        <span className="truncate">{w.subcategory_name}</span>
                        <span className="font-bold font-telemetry text-[#B91C1C] shrink-0">{w.accuracy_pct}%</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Pembahasan */}
        {showExplanation && reviewQuestions.length > 0 && (
          <div className="bg-white p-6 rounded-2xl border border-slate-200 space-y-5 print:border-none print:p-0">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h3 className="font-extrabold text-lg text-[#1E2030]">Pembahasan Soal ({filteredQuestions.length} Soal)</h3>
              <div className="flex flex-wrap gap-1.5 no-print">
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
                    type="button"
                    onClick={() => setFilterMode(f.k)}
                    className={`min-h-[34px] px-3.5 rounded-full text-xs font-bold border transition-colors ${
                      filterMode === f.k
                        ? 'bg-[#2563EB] text-white border-[#2563EB]'
                        : 'bg-[#F4F8FF] text-[#525866] border-slate-200 hover:text-[#1E2030]'
                    }`}
                  >
                    {f.l}
                  </button>
                ))}
              </div>
            </div>

            {filteredQuestions.map((q) => {
              const isFullPoint = q.score_awarded === 5;
              const isEmpty = !q.selected_option;
              const statusBadge = isEmpty
                ? { label: 'Kosong', cls: 'bg-slate-100 text-[#525866] border-slate-200' }
                : isFullPoint
                ? { label: q.category === 'TKP' ? 'Poin 5' : 'Benar', cls: 'bg-[#ECFDF5] text-[#15803D] border-[#A7F3D0]' }
                : { label: q.category === 'TKP' ? `Poin ${q.score_awarded}` : 'Salah', cls: 'bg-[#FEE2E2] text-[#B91C1C] border-[#FECACA]' };

              return (
                <div key={q.number} className="p-5 rounded-2xl border border-slate-200/90 space-y-3 print:break-inside-avoid print:border-slate-300">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-xs font-bold text-[#1D4ED8] bg-[#EFF6FF] border border-[#DBEAFE] px-3 py-1 rounded-full font-telemetry">
                        No. {q.number} · {q.category}{q.subcategory ? ` (${q.subcategory})` : ''}
                      </span>
                      <span className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full border ${statusBadge.cls}`}>
                        {statusBadge.label}
                      </span>
                      {q.time_spent_seconds > 0 && (
                        <span className="text-[11px] text-[#525866] bg-slate-100 px-2.5 py-0.5 rounded-full font-telemetry">
                          {q.time_spent_seconds} dtk
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="text-xs font-semibold text-[#525866] font-telemetry">
                        Jawaban Anda:{' '}
                        <strong className={isEmpty ? 'text-[#525866]' : isFullPoint ? 'text-[#15803D]' : 'text-[#B91C1C]'}>
                          {q.selected_option || '-'}
                        </strong>{' '}
                        · Poin: <strong className="text-[#1E2030]">{q.score_awarded}</strong>
                      </span>
                      <button
                        type="button"
                        onClick={() => setReportModal({ question_id: q.question_id, number: q.number, reason: 'KUNCI_SALAH', description: '' })}
                        className="no-print inline-flex items-center gap-1 px-3 py-1 rounded-full border border-[#FECACA] bg-[#FEE2E2] text-[#B91C1C] text-[11px] font-bold hover:bg-[#FECACA]/60 transition-colors"
                      >
                        <Flag className="w-3 h-3" /> Laporkan Soal
                      </button>
                    </div>
                  </div>

                  <RichContent text={q.question_text} className="text-sm font-medium text-[#1E2030] leading-relaxed" />

                  {q.image_url && (
                    <img
                      src={q.image_url.startsWith('http') ? q.image_url : `${BASE_ORIGIN}${q.image_url}`}
                      alt={`Gambar Soal ${q.number}`}
                      className="max-h-56 object-contain rounded-xl border border-slate-200 bg-slate-50"
                    />
                  )}

                  <div className="grid sm:grid-cols-2 gap-2 text-xs pt-1">
                    {q.options.map((o) => {
                      const isSelected = q.selected_option === o.option_label;
                      const isSelectedWrong = isSelected && !o.is_correct;

                      let optionCls = 'bg-[#F8FAFC] border-slate-200/80 text-[#525866]';
                      if (o.is_correct) {
                        optionCls = 'bg-[#ECFDF5] border-[#A7F3D0] font-semibold text-[#15803D]';
                      } else if (isSelectedWrong) {
                        optionCls = 'bg-[#FEE2E2] border-[#FECACA] font-semibold text-[#B91C1C]';
                      }

                      let suffix = '';
                      if (q.category === 'TKP') {
                        suffix = isSelected ? `(Jawaban Anda · Bobot ${o.weight})` : `(Bobot ${o.weight})`;
                      } else if (o.is_correct && isSelected) {
                        suffix = '(Jawaban Anda · Benar)';
                      } else if (o.is_correct) {
                        suffix = '(Kunci)';
                      } else if (isSelectedWrong) {
                        suffix = '(Jawaban Anda · Salah)';
                      }

                      return (
                        <div key={o.option_label} className={`p-3 rounded-xl border ${optionCls}`}>
                          <div>
                            <span className="font-bold mr-1">{o.option_label}.</span>
                            <RichContent text={o.option_text} inline />{' '}
                            {suffix && <span className="font-bold ml-1">{suffix}</span>}
                          </div>
                          {o.image_url && (
                            <img
                              src={o.image_url.startsWith('http') ? o.image_url : `${BASE_ORIGIN}${o.image_url}`}
                              alt={`Opsi ${o.option_label}`}
                              className="mt-1.5 max-h-24 object-contain rounded-lg border border-slate-200 bg-white p-0.5"
                            />
                          )}
                        </div>
                      );
                    })}
                  </div>

                  {q.explanation && (
                    <div className="mt-2 p-3.5 rounded-2xl bg-[#F4F8FF] border border-[#DBEAFE]/80 text-xs text-[#1E2030] space-y-1 leading-relaxed">
                      <strong className="text-[#1D4ED8]">Pembahasan:</strong>
                      <RichContent text={q.explanation} />
                    </div>
                  )}

                  {q.video_url && (
                    <div className="mt-1.5 no-print">
                      <a
                        href={q.video_url}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#FEE2E2] text-[#B91C1C] border border-[#FECACA] text-xs font-bold hover:bg-[#FECACA]/60 transition-colors"
                      >
                        <Youtube className="w-3.5 h-3.5" /> Tonton Video Pembahasan
                      </a>
                    </div>
                  )}
                </div>
              );
            })}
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
