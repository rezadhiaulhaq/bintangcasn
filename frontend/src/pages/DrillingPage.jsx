import React, { useEffect, useState } from 'react';
import {
  Zap, Play, Clock, RotateCcw, Youtube, Send, Flag, ChevronLeft, ChevronRight, X, ShieldAlert
} from 'lucide-react';
import DashboardLayout from '../layouts/DashboardLayout';
import Badge from '../components/Badge';
import CustomSelect from '../components/CustomSelect';
import RichContent from '../components/RichContent';
import api, { BASE_ORIGIN } from '../services/api';
import { participantNav } from './ParticipantDashboard';
import { formatSeconds } from '../utils/formatters';

function getVideoEmbedUrl(url) {
  if (!url) return null;
  const yt = url.match(/(?:youtube\.com\/watch\?v=|youtu\.be\/)([A-Za-z0-9_-]{6,})/);
  if (yt) return `https://www.youtube.com/embed/${yt[1]}`;
  return null;
}

export default function DrillingPage() {
  const [options, setOptions] = useState([]);
  const [history, setHistory] = useState([]);
  const [form, setForm] = useState({
    category_code: 'TWK',
    subcategory_id: '',
    difficulty: '',
    question_count: 15,
  });
  const [activeData, setActiveData] = useState(null); // { session, questions }
  const [answers, setAnswers] = useState({});
  const [doubtfulMap, setDoubtfulMap] = useState({});
  const [currentIdx, setCurrentIdx] = useState(0);
  const [remainingSec, setRemainingSec] = useState(900);
  const [fontSize, setFontSize] = useState('base');
  const [confirmModalOpen, setConfirmModalOpen] = useState(false);
  const [loading, setLoading] = useState(false);

  const loadInit = async () => {
    const [oRes, hRes] = await Promise.all([
      api.get('/drilling/options'),
      api.get('/drilling/my'),
    ]);
    setOptions(oRes.data.data || []);
    setHistory(hRes.data.data || []);
  };

  useEffect(() => {
    loadInit().catch(() => {});
  }, []);

  useEffect(() => {
    if (!activeData || activeData.session.status === 'COMPLETED') return;
    const t = setInterval(() => {
      setRemainingSec((s) => (s > 0 ? s - 1 : 0));
    }, 1000);
    return () => clearInterval(t);
  }, [activeData]);

  const handleStart = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      const startRes = await api.post('/drilling/start', {
        ...form,
        subcategory_id: form.subcategory_id ? Number(form.subcategory_id) : null,
      });
      const sessRes = await api.get(`/drilling/${startRes.data.data.id}`);
      setActiveData(sessRes.data.data);
      setAnswers({});
      setDoubtfulMap({});
      setCurrentIdx(0);
      setConfirmModalOpen(false);
      setRemainingSec((sessRes.data.data.session.duration_minutes || 15) * 60);
    } catch (err) {
      alert(err.response?.data?.message || 'Gagal memulai sesi drilling.');
    } finally {
      setLoading(false);
    }
  };

  const handleOpenSession = async (id) => {
    setLoading(true);
    try {
      const res = await api.get(`/drilling/${id}`);
      setActiveData(res.data.data);
      setAnswers(res.data.data.session.answers_json || {});
      setDoubtfulMap({});
      setCurrentIdx(0);
      setConfirmModalOpen(false);
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async () => {
    if (!activeData) return;
    setLoading(true);
    setConfirmModalOpen(false);
    try {
      await api.post(`/drilling/${activeData.session.id}/submit`, { answers });
      const res = await api.get(`/drilling/${activeData.session.id}`);
      setActiveData(res.data.data);
      loadInit();
    } catch (err) {
      alert(err.response?.data?.message || 'Gagal mensubmit drilling.');
    } finally {
      setLoading(false);
    }
  };

  const selectedCat = options.find((c) => c.code === form.category_code);
  const subList = selectedCat?.subcategories || [];

  if (activeData) {
    const { session, questions } = activeData;
    const isDone = session.status === 'COMPLETED';
    const currentQ = questions[currentIdx];
    const answeredCount = questions.filter((q) => Boolean(answers[q.question_id])).length;
    const doubtfulCount = questions.filter((q) => Boolean(doubtfulMap[q.question_id])).length;
    const emptyCount = questions.length - answeredCount;
    const progressPct = questions.length > 0 ? Math.round((answeredCount / questions.length) * 100) : 0;
    const textClass = fontSize === 'sm' ? 'text-sm' : fontSize === 'lg' ? 'text-lg sm:text-xl' : 'text-base sm:text-[17px]';

    const toggleDoubtful = () => {
      if (!currentQ) return;
      setDoubtfulMap((prev) => ({ ...prev, [currentQ.question_id]: !prev[currentQ.question_id] }));
    };

    const clearAnswer = () => {
      if (!currentQ) return;
      setAnswers((prev) => {
        const next = { ...prev };
        delete next[currentQ.question_id];
        return next;
      });
    };

    const emptyHasWarning = doubtfulCount > 0 || emptyCount > 0;
    let warningDetail = '';
    if (doubtfulCount > 0 && emptyCount > 0) {
      warningDetail = `Masih terdapat ${doubtfulCount} soal Ragu-Ragu dan ${emptyCount} soal Kosong. Silakan cek kembali sebelum mengumpulkan jawaban.`;
    } else if (doubtfulCount > 0) {
      warningDetail = `Masih terdapat ${doubtfulCount} soal bertanda Ragu-Ragu. Silakan cek kembali sebelum mengumpulkan jawaban.`;
    } else if (emptyCount > 0) {
      warningDetail = `Masih terdapat ${emptyCount} soal Kosong (belum dijawab). Silakan cek kembali sebelum mengumpulkan jawaban.`;
    }

    return (
      <DashboardLayout title="Latihan Drilling Subtes" navItems={participantNav}>
        <div className="space-y-5">
          {/* Clean White Header (No Nama/Token/Rules) */}
          <div className="bg-white border border-slate-200 p-4 rounded-2xl space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-[11px] text-[#2563EB] font-bold uppercase tracking-wider">
                  Drilling {session.category_code}{session.subcategory ? ` · ${session.subcategory.name}` : ''}
                </p>
                <p className="text-sm font-extrabold text-[#1E2030] font-telemetry mt-0.5">
                  {isDone
                    ? `Selesai · Skor: ${session.score} / ${session.max_score} (${session.correct_count}/${questions.length} Poin Maksimal)`
                    : `Soal ${currentIdx + 1} dari ${questions.length}`}
                </p>
              </div>
              <div className="flex items-center gap-2.5">
                {!isDone ? (
                  <>
                    <div className={`px-3.5 py-1.5 rounded-full font-telemetry font-extrabold text-sm flex items-center gap-2 text-white ${
                      remainingSec < 120 ? 'bg-[#DC2626] animate-pulse' : 'bg-[#2563EB]'
                    }`}>
                      <Clock className="w-4 h-4" />
                      <span>{formatSeconds(remainingSec)}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setConfirmModalOpen(true)}
                      disabled={loading}
                      className="min-h-[38px] px-4 rounded-full bg-[#15803D] hover:bg-[#166534] text-white text-xs sm:text-sm font-bold inline-flex items-center gap-1.5 transition-colors disabled:opacity-60"
                    >
                      <Send className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Kumpulkan</span>
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    onClick={() => setActiveData(null)}
                    className="min-h-[38px] px-4 rounded-full bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-bold flex items-center gap-1.5 transition-colors"
                  >
                    <RotateCcw className="w-3.5 h-3.5" /> Latihan Baru
                  </button>
                )}
              </div>
            </div>

            {!isDone && (
              <div className="pt-2.5 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2 text-xs text-[#525866]">
                  <span>Progres: <strong className="text-[#1E2030] font-telemetry">{progressPct}%</strong></span>
                  <div className="w-28 h-2 bg-slate-200 rounded-full overflow-hidden">
                    <div className="h-full bg-[#2563EB] transition-all" style={{ width: `${progressPct}%` }} />
                  </div>
                </div>
                <div className="inline-flex items-center border border-slate-200 rounded-full overflow-hidden text-xs bg-white">
                  {[{ k: 'sm', l: 'A-' }, { k: 'base', l: 'A' }, { k: 'lg', l: 'A+' }].map((f) => (
                    <button
                      key={f.k}
                      type="button"
                      onClick={() => setFontSize(f.k)}
                      className={`px-3 py-1 font-bold transition-colors ${
                        fontSize === f.k ? 'bg-[#1E2030] text-white' : 'bg-white text-[#525866] hover:text-[#1E2030]'
                      }`}
                    >
                      {f.l}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          {!isDone && currentQ && (
            <div className="grid lg:grid-cols-4 gap-5 items-start">
              {/* Question Card (Matches CatExamPage) */}
              <div className="lg:col-span-3 bg-white rounded-3xl border border-slate-200/80 p-5 sm:p-7 h-fit">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3.5 mb-5">
                  <span className="px-3 py-1 rounded-full bg-[#EFF6FF] text-[#1D4ED8] font-extrabold text-xs sm:text-sm font-telemetry">
                    Soal No. {currentQ.number} · {currentQ.category}
                  </span>
                  <span className="text-xs font-semibold text-[#525866]">{currentQ.subcategory}</span>
                </div>

                <RichContent
                  text={currentQ.question_text}
                  className={`text-[#1E2030] leading-relaxed font-medium ${textClass}`}
                />

                {currentQ.image_url && (
                  <img
                    src={currentQ.image_url.startsWith('http') ? currentQ.image_url : `${BASE_ORIGIN}${currentQ.image_url}`}
                    alt="Gambar Soal"
                    className="mt-4 max-h-64 object-contain rounded-2xl border border-slate-200 bg-[#F4F8FF] p-2"
                  />
                )}

                <div className="mt-6 space-y-2.5">
                  {currentQ.options.map((o) => {
                    const selected = answers[currentQ.question_id] === o.option_label;
                    return (
                      <button
                        key={o.option_label}
                        type="button"
                        onClick={() => setAnswers((prev) => ({ ...prev, [currentQ.question_id]: o.option_label }))}
                        className={`w-full text-left p-3.5 sm:p-4 rounded-2xl border flex items-start gap-3 transition-colors ${
                          selected
                            ? 'border-[#2563EB] bg-[#EFF6FF] ring-2 ring-[#93C5FD]/60'
                            : 'border-slate-200 hover:bg-[#F4F8FF]/60 hover:border-slate-300'
                        }`}
                      >
                        <span className={`w-8 h-8 rounded-full flex items-center justify-center text-xs sm:text-sm font-extrabold font-telemetry shrink-0 transition-colors ${
                          selected ? 'bg-[#2563EB] text-white' : 'bg-slate-100 text-[#1E2030]'
                        }`}>
                          {o.option_label}
                        </span>
                        <div className="flex-1 space-y-1.5 pt-0.5">
                          <div className={`text-[#1E2030] leading-relaxed ${textClass}`}>
                            <RichContent text={o.option_text} inline />
                          </div>
                          {o.image_url && (
                            <img
                              src={o.image_url.startsWith('http') ? o.image_url : `${BASE_ORIGIN}${o.image_url}`}
                              alt={`Opsi ${o.option_label}`}
                              className="max-h-28 object-contain rounded-xl border border-slate-200 bg-white p-1"
                            />
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>

                {/* Bottom Navigation (Matches CatExamPage) */}
                <div className="mt-6 pt-5 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2.5">
                  <button
                    type="button"
                    disabled={currentIdx === 0}
                    onClick={() => setCurrentIdx((i) => Math.max(0, i - 1))}
                    className="min-h-[44px] px-4 rounded-full border border-slate-200 bg-white text-xs sm:text-sm font-bold text-[#1E2030] hover:bg-slate-50 disabled:opacity-40 inline-flex items-center gap-1.5"
                  >
                    <ChevronLeft className="w-4 h-4" aria-hidden="true" />
                    <span>Sebelumnya</span>
                  </button>

                  <div className="flex items-center gap-2">
                    {answers[currentQ.question_id] && (
                      <button
                        type="button"
                        onClick={clearAnswer}
                        className="min-h-[44px] px-3.5 rounded-full border border-slate-200 bg-white text-xs font-bold text-[#525866] hover:bg-slate-50 inline-flex items-center gap-1.5"
                      >
                        <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Kosongkan</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={toggleDoubtful}
                      className={`min-h-[44px] px-4 rounded-full text-xs sm:text-sm font-bold inline-flex items-center gap-1.5 border transition-colors ${
                        doubtfulMap[currentQ.question_id]
                          ? 'bg-[#F59E0B] text-white border-[#F59E0B]'
                          : 'bg-[#FEF9C3] text-[#854D0E] border-[#FDE047] hover:bg-[#FEF08A]'
                      }`}
                    >
                      <Flag className="w-4 h-4" aria-hidden="true" />
                      <span>Ragu-Ragu</span>
                    </button>
                  </div>

                  {currentIdx >= questions.length - 1 ? (
                    <button
                      type="button"
                      disabled={loading}
                      onClick={() => setConfirmModalOpen(true)}
                      className="min-h-[44px] px-5 rounded-full bg-[#15803D] hover:bg-[#166534] text-white text-xs sm:text-sm font-bold shadow-[0_8px_20px_-4px_rgba(21,128,61,0.5)] inline-flex items-center gap-1.5 transition-colors disabled:opacity-60"
                    >
                      <Send className="w-4 h-4" aria-hidden="true" />
                      <span>Kumpulkan</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setCurrentIdx((i) => Math.min(questions.length - 1, i + 1))}
                      className="min-h-[44px] px-5 rounded-full bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs sm:text-sm font-bold inline-flex items-center gap-1.5 transition-colors"
                    >
                      <span>Berikutnya</span>
                      <ChevronRight className="w-4 h-4" aria-hidden="true" />
                    </button>
                  )}
                </div>
              </div>

              {/* Navigation Sidebar (Soft Pastel Colors Matching CatExamPage) */}
              <aside className="bg-white rounded-3xl border border-slate-200/80 p-5 h-fit sticky top-6 space-y-3.5">
                <div className="flex items-center justify-between">
                  <h4 className="font-extrabold text-sm text-[#1E2030]">Navigasi Soal</h4>
                  <span className="text-xs font-bold font-telemetry text-[#2563EB]">{answeredCount}/{questions.length}</span>
                </div>
                <div className="grid grid-cols-5 gap-2 p-1 max-h-[340px] overflow-y-auto">
                  {questions.map((q, idx) => {
                    let cls = 'bg-slate-100 text-[#1E2030] border-slate-200 hover:bg-slate-200/70';
                    if (doubtfulMap[q.question_id]) {
                      cls = 'bg-[#FEF9C3] text-[#854D0E] border-[#FDE047] hover:bg-[#FEF08A]';
                    } else if (answers[q.question_id]) {
                      cls = 'bg-[#ECFDF5] text-[#15803D] border-[#A7F3D0] hover:bg-[#D1FAE5]';
                    }
                    if (idx === currentIdx) cls += ' ring-2 ring-[#2563EB] ring-offset-1';

                    return (
                      <button
                        key={q.question_id}
                        type="button"
                        onClick={() => setCurrentIdx(idx)}
                        className={`h-9 rounded-xl text-xs font-bold font-telemetry border transition ${cls}`}
                      >
                        {q.number}
                      </button>
                    );
                  })}
                </div>
                <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-2 text-[11px] font-semibold text-[#525866] whitespace-nowrap">
                  <span className="flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-[#16A34A] shrink-0" aria-hidden="true" />
                    <span className="font-telemetry">Isi: {answeredCount}</span>
                  </span>
                  <span className="flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-[#FBBF24] shrink-0" aria-hidden="true" />
                    <span className="font-telemetry">Ragu: {doubtfulCount}</span>
                  </span>
                  <span className="flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-slate-300 shrink-0" aria-hidden="true" />
                    <span className="font-telemetry">Kosong: {emptyCount}</span>
                  </span>
                </div>
              </aside>
            </div>
          )}

          {/* Confirmation Modal (Matches CatExamPage) */}
          {confirmModalOpen && (
            <div className="fixed inset-0 bg-[#1E2030]/70 backdrop-blur-[2px] z-50 flex items-center justify-center p-4" role="dialog" aria-modal="true">
              <div className="bg-white rounded-3xl max-w-md w-full p-6 space-y-5 shadow-[0_24px_60px_-18px_rgba(30,64,175,0.35)] border border-slate-200">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-[11px] font-bold uppercase tracking-wider text-[#2563EB]">Konfirmasi Pengumpulan</p>
                    <h3 className="text-lg font-extrabold text-[#1E2030] mt-0.5">
                      {emptyHasWarning ? 'Kumpulkan Jawaban Latihan?' : 'Apakah Anda Yakin Ingin Mengumpulkan?'}
                    </h3>
                  </div>
                  <button
                    type="button"
                    disabled={loading}
                    onClick={() => setConfirmModalOpen(false)}
                    aria-label="Tutup modal konfirmasi"
                    className="inline-flex items-center justify-center w-9 h-9 rounded-full bg-slate-100 text-[#525866] hover:bg-slate-200"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <div className="grid grid-cols-3 gap-2.5 text-center">
                  <div className="p-3 rounded-2xl bg-[#ECFDF5] border border-[#A7F3D0]">
                    <p className="text-xs text-[#15803D] font-bold">Terjawab</p>
                    <p className="text-xl font-extrabold font-telemetry text-[#15803D] mt-0.5">{answeredCount}</p>
                  </div>
                  <div className="p-3 rounded-2xl bg-[#FEF9C3] border border-[#FDE047]">
                    <p className="text-xs text-[#854D0E] font-bold">Ragu-Ragu</p>
                    <p className="text-xl font-extrabold font-telemetry text-[#854D0E] mt-0.5">{doubtfulCount}</p>
                  </div>
                  <div className="p-3 rounded-2xl bg-slate-100 border border-slate-200">
                    <p className="text-xs text-[#525866] font-bold">Kosong</p>
                    <p className="text-xl font-extrabold font-telemetry text-[#1E2030] mt-0.5">{emptyCount}</p>
                  </div>
                </div>

                {emptyHasWarning && (
                  <div className="p-3.5 rounded-2xl bg-[#FEE2E2] border border-[#FECACA] text-[#B91C1C] text-xs font-semibold flex items-start gap-2.5 leading-relaxed">
                    <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                    <span>{warningDetail}</span>
                  </div>
                )}

                <div className="grid grid-cols-2 gap-2.5 pt-1">
                  {emptyHasWarning ? (
                    <>
                      <button
                        type="button"
                        disabled={loading}
                        onClick={() => setConfirmModalOpen(false)}
                        className="min-h-[44px] px-4 rounded-full bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs sm:text-sm font-bold shadow-[0_8px_20px_-4px_rgba(37,99,235,0.45)] transition-colors"
                      >
                        Cek Kembali
                      </button>
                      <button
                        type="button"
                        disabled={loading}
                        onClick={handleSubmit}
                        className="min-h-[44px] px-4 rounded-full border border-slate-200 bg-white text-[#525866] text-xs sm:text-sm font-bold hover:bg-slate-50 disabled:opacity-60 inline-flex items-center justify-center gap-1.5 transition-colors"
                      >
                        <Send className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>{loading ? 'Memproses...' : 'Ya, Kumpulkan'}</span>
                      </button>
                    </>
                  ) : (
                    <>
                      <button
                        type="button"
                        disabled={loading}
                        onClick={() => setConfirmModalOpen(false)}
                        className="min-h-[44px] px-4 rounded-full border border-slate-200 bg-white text-xs sm:text-sm font-bold text-[#1E2030] hover:bg-slate-50 transition-colors"
                      >
                        Cek Kembali
                      </button>
                      <button
                        type="button"
                        disabled={loading}
                        onClick={handleSubmit}
                        className="min-h-[44px] px-4 rounded-full bg-[#15803D] text-white text-xs sm:text-sm font-bold hover:bg-[#166534] shadow-[0_8px_20px_-4px_rgba(21,128,61,0.45)] disabled:opacity-60 inline-flex items-center justify-center gap-1.5 transition-colors"
                      >
                        <Send className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>{loading ? 'Memproses...' : 'Ya, Kumpulkan'}</span>
                      </button>
                    </>
                  )}
                </div>
              </div>
            </div>
          )}

          {isDone && (
            <div className="space-y-4">
              {questions.map((q) => {
                const embedUrl = getVideoEmbedUrl(q.video_url);
                return (
                  <div key={q.question_id} className="bg-white p-5 rounded-2xl border border-slate-200 space-y-2.5">
                    <div className="flex items-center justify-between">
                      <Badge variant="blue">No. {q.number} • {q.category}</Badge>
                      <span className="text-xs font-semibold text-slate-600">
                        Jawaban Anda: <strong>{q.selected_option || '-'}</strong>
                      </span>
                    </div>
                    <RichContent text={q.question_text} className="text-sm font-medium text-slate-900" />
                    <div className="grid sm:grid-cols-2 gap-1.5 text-xs">
                      {q.options.map((o) => {
                        const isSelected = q.selected_option === o.option_label;
                        const isSelectedWrong = isSelected && !o.is_correct;
                        const optCls = o.is_correct
                          ? 'bg-[#ECFDF5] border-[#A7F3D0] font-semibold text-[#15803D]'
                          : isSelectedWrong
                          ? 'bg-[#FEE2E2] border-[#FECACA] font-semibold text-[#B91C1C]'
                          : 'bg-[#F8FAFC] border-slate-200 text-[#525866]';
                        return (
                          <div key={o.option_label} className={`p-2.5 rounded-xl border ${optCls}`}>
                            {o.option_label}. <RichContent text={o.option_text} inline />{' '}
                            {o.weight ? `(Bobot ${o.weight})` : o.is_correct ? '(Kunci)' : isSelectedWrong ? '(Jawaban Anda · Salah)' : ''}
                          </div>
                        );
                      })}
                    </div>
                    {q.explanation && (
                      <div className="p-3 rounded-lg bg-blue-50 text-xs text-slate-700 space-y-1">
                        <strong>Pembahasan:</strong>
                        <RichContent text={q.explanation} />
                      </div>
                    )}
                    {q.video_url && (
                      <div className="pt-1">
                        {embedUrl ? (
                          <iframe src={embedUrl} title={`Video ${q.number}`} className="w-full max-w-md h-52 rounded-xl border" allowFullScreen />
                        ) : (
                          <a href={q.video_url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 text-xs font-bold text-rose-600 hover:underline">
                            <Youtube className="w-4 h-4" /> Tonton Video Pembahasan
                          </a>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout title="Latihan Drilling Subtes (Non-Batch)" navItems={participantNav}>
      <div className="grid lg:grid-cols-3 gap-6">
        <form onSubmit={handleStart} className="bg-white p-6 rounded-2xl border border-slate-200 space-y-4 h-fit">
          <div className="flex items-center gap-2 text-blue-700 font-bold">
            <Zap className="w-5 h-5" /> Mulai Latihan Cepat
          </div>
          <p className="text-xs text-slate-500">
            Latihan fleksibel kapan saja per subtes/subkategori tanpa harus menunggu jadwal batch 100 peserta.
          </p>
          <div>
            <label htmlFor="drilling-cat" className="block text-xs font-bold text-[#1E2030] mb-1.5">
              Kategori / Kompetensi
            </label>
            <CustomSelect
              id="drilling-cat"
              ariaLabel="Pilih Kategori atau Kompetensi"
              value={form.category_code}
              onChange={(val) => setForm({ ...form, category_code: val, subcategory_id: '' })}
              options={[
                { value: 'ALL', label: 'Campuran Semua Kategori' },
                ...options
                  .filter((o) => o.question_count > 0)
                  .map((c) => ({ value: c.code, label: `${c.code} - ${c.name}` })),
              ]}
            />
          </div>
          {subList.length > 0 && (
            <div>
              <label htmlFor="drilling-subcat" className="block text-xs font-bold text-[#1E2030] mb-1.5">
                Fokus Subkategori (Opsional)
              </label>
              <CustomSelect
                id="drilling-subcat"
                ariaLabel="Pilih Fokus Subkategori"
                value={String(form.subcategory_id)}
                onChange={(val) => setForm({ ...form, subcategory_id: val })}
                options={[
                  { value: '', label: 'Semua Subkategori' },
                  ...subList.map((s) => ({
                    value: String(s.id),
                    label: s.name,
                  })),
                ]}
              />
            </div>
          )}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="drilling-diff" className="block text-xs font-bold text-[#1E2030] mb-1.5">
                Tingkat Kesulitan
              </label>
              <CustomSelect
                id="drilling-diff"
                ariaLabel="Pilih Tingkat Kesulitan"
                value={form.difficulty}
                onChange={(val) => setForm({ ...form, difficulty: val })}
                options={[
                  { value: '', label: 'Acak (Semua)' },
                  { value: 'EASY', label: 'Mudah' },
                  { value: 'MEDIUM', label: 'Sedang' },
                  { value: 'HARD', label: 'Sulit' },
                ]}
              />
            </div>
            <div>
              <label htmlFor="drilling-count" className="block text-xs font-bold text-[#1E2030] mb-1.5">
                Jumlah Soal
              </label>
              <CustomSelect
                id="drilling-count"
                ariaLabel="Pilih Jumlah Soal"
                value={String(form.question_count)}
                onChange={(val) => setForm({ ...form, question_count: Number(val) })}
                options={[10, 15, 20, 30].map((n) => ({ value: String(n), label: `${n} Soal` }))}
              />
            </div>
          </div>
          <button
            type="submit"
            disabled={loading}
            className="w-full min-h-[44px] rounded-full bg-[#2563EB] text-white text-sm font-bold hover:bg-[#1D4ED8] flex items-center justify-center gap-2 transition-colors disabled:opacity-60"
          >
            <Play className="w-4 h-4" /> {loading ? 'Menyiapkan...' : 'Mulai Latihan Sekarang'}
          </button>
        </form>

        <div className="lg:col-span-2 bg-white p-6 rounded-2xl border border-slate-200 space-y-4">
          <h3 className="font-extrabold text-[#1E2030]">Riwayat Latihan Drilling</h3>
          {history.length === 0 ? (
            <p className="text-sm text-[#525866] py-8 text-center">Belum ada sesi drilling yang dikerjakan.</p>
          ) : (
            <div className="space-y-2.5">
              {history.map((h) => {
                const isCompleted = h.status === 'COMPLETED';
                return (
                  <div key={h.id} className="p-4 rounded-2xl border border-slate-200 flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${
                            isCompleted
                              ? 'bg-[#ECFDF5] text-[#15803D] border-[#A7F3D0]'
                              : 'bg-[#FEF9C3] text-[#854D0E] border-[#FDE047]'
                          }`}
                        >
                          {isCompleted ? 'Selesai' : 'Sedang Berlangsung'}
                        </span>
                        <span className="font-extrabold text-[#1E2030] text-sm">
                          {h.category_code}{h.subcategory ? ` · ${h.subcategory.name}` : ''} ({h.question_count} soal)
                        </span>
                      </div>
                      <p className="text-xs text-[#525866] font-telemetry mt-1">
                        {new Date(h.created_at).toLocaleString('id-ID')}
                        {isCompleted ? ` · Skor: ${h.score}/${h.max_score}` : ''}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleOpenSession(h.id)}
                      className={`min-h-[38px] px-4 rounded-full text-xs font-bold transition-colors ${
                        isCompleted
                          ? 'border border-slate-200 bg-white text-[#1E2030] hover:bg-slate-50'
                          : 'bg-[#2563EB] text-white hover:bg-[#1D4ED8]'
                      }`}
                    >
                      {isCompleted ? 'Lihat Pembahasan' : 'Lanjutkan'}
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </DashboardLayout>
  );
}
