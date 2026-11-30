import React, { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, ReferenceLine } from 'recharts';
import { Award, CheckCircle2, XCircle, ArrowLeft, Printer } from 'lucide-react';
import api from '../services/api';
import Badge from '../components/Badge';
import DashboardLayout from '../layouts/DashboardLayout';
import { participantNav } from './ParticipantDashboard';
import { useAuth } from '../contexts/AuthContext';

export default function ExamResultPage() {
  const { attemptId } = useParams();
  const { user } = useAuth();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [filterMode, setFilterMode] = useState('ALL');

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

  const { result, batch, reviewQuestions, showExplanation } = data;
  const period = batch?.period;
  const chartData = [
    { name: 'TWK', nilai: result.twk_score, pg: period?.passing_grade_twk ?? 65 },
    { name: 'TIU', nilai: result.tiu_score, pg: period?.passing_grade_tiu ?? 80 },
    { name: 'TKP', nilai: result.tkp_score, pg: period?.passing_grade_tkp ?? 166 },
  ];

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
          <button
            onClick={() => window.print()}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-bold hover:bg-slate-800"
          >
            <Printer className="w-4 h-4" /> Cetak Ringkasan / Sertifikat Skor
          </button>
        </div>

        {/* Printable Header */}
        <div className="bg-white p-6 rounded-2xl border border-slate-200 flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-blue-600">Ringkasan Hasil Simulasi SKD CPNS 2026–2027</p>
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

          {[
            { label: 'TWK', score: result.twk_score, max: 150, pg: period?.passing_grade_twk ?? 65, pass: result.passed_twk },
            { label: 'TIU', score: result.tiu_score, max: 175, pg: period?.passing_grade_tiu ?? 80, pass: result.passed_tiu },
            { label: 'TKP', score: result.tkp_score, max: 225, pg: period?.passing_grade_tkp ?? 166, pass: result.passed_tkp },
          ].map((item) => (
            <div key={item.label} className="bg-white p-6 rounded-2xl border border-slate-200">
              <div className="flex items-center justify-between">
                <span className="font-bold text-slate-700">{item.label}</span>
                {item.pass ? <CheckCircle2 className="w-5 h-5 text-emerald-500" /> : <XCircle className="w-5 h-5 text-rose-500" />}
              </div>
              <p className="text-3xl font-extrabold text-slate-900 mt-2">{item.score} <span className="text-sm font-normal text-slate-400">/ {item.max}</span></p>
              <p className="text-xs text-slate-500 mt-2">Ambang batas simulasi: {item.pg}</p>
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
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-blue-700 bg-blue-50 px-2.5 py-1 rounded-md">No. {q.number} • {q.category}</span>
                  <span className="text-xs font-semibold text-slate-600">
                    Jawaban Anda: <strong>{q.selected_option || '-'}</strong> • Poin: <strong>{q.score_awarded}</strong>
                  </span>
                </div>
                <p className="text-sm font-medium text-slate-900">{q.question_text}</p>
                <div className="grid sm:grid-cols-2 gap-1.5 text-xs pt-1">
                  {q.options.map((o) => (
                    <div key={o.option_label} className={`p-2 rounded-lg border ${o.is_correct ? 'bg-emerald-50 border-emerald-300 font-semibold text-emerald-900' : 'bg-slate-50 border-slate-200 text-slate-700'}`}>
                      {o.option_label}. {o.option_text} {q.category === 'TKP' ? `(Bobot ${o.weight})` : o.is_correct ? '(Kunci)' : ''}
                    </div>
                  ))}
                </div>
                {q.explanation && (
                  <div className="mt-2 p-3 rounded-lg bg-blue-50/60 text-xs text-slate-700">
                    <strong>Pembahasan:</strong> {q.explanation}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </DashboardLayout>
  );
}
