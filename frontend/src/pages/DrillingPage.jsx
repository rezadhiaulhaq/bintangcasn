import React, { useEffect, useState } from 'react';
import { Zap, Play, Clock, CheckCircle2, RotateCcw, Youtube } from 'lucide-react';
import DashboardLayout from '../layouts/DashboardLayout';
import Badge from '../components/Badge';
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
  const [currentIdx, setCurrentIdx] = useState(0);
  const [remainingSec, setRemainingSec] = useState(900);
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
      setCurrentIdx(0);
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
      setCurrentIdx(0);
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async () => {
    if (!activeData) return;
    setLoading(true);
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

    return (
      <DashboardLayout title="Latihan Drilling Subtes" navItems={participantNav}>
        <div className="space-y-5">
          <div className="bg-slate-900 text-white p-4 rounded-2xl flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-xs text-cyan-300 font-bold uppercase">
                Drilling {session.category_code}{session.subcategory ? ` • ${session.subcategory.name}` : ''}
              </p>
              <p className="text-sm font-bold">
                {isDone
                  ? `Selesai — Skor: ${session.score} / ${session.max_score} (${session.correct_count}/${questions.length} Poin Maksimal)`
                  : `Soal ${currentIdx + 1} dari ${questions.length}`}
              </p>
            </div>
            <div className="flex items-center gap-2">
              {!isDone ? (
                <>
                  <span className="px-3 py-1.5 rounded-lg bg-blue-700 font-mono text-sm font-bold flex items-center gap-1.5">
                    <Clock className="w-4 h-4" /> {formatSeconds(remainingSec)}
                  </span>
                  <button
                    onClick={handleSubmit}
                    disabled={loading}
                    className="px-4 py-1.5 rounded-lg bg-emerald-500 text-slate-950 text-xs font-bold hover:bg-emerald-400"
                  >
                    Selesai & Nilai
                  </button>
                </>
              ) : (
                <button
                  onClick={() => setActiveData(null)}
                  className="px-4 py-2 rounded-lg bg-white text-slate-900 text-xs font-bold flex items-center gap-1.5"
                >
                  <RotateCcw className="w-3.5 h-3.5" /> Latihan Baru
                </button>
              )}
            </div>
          </div>

          {!isDone && currentQ && (
            <div className="grid lg:grid-cols-4 gap-5">
              <div className="lg:col-span-3 bg-white p-6 rounded-2xl border border-slate-200 space-y-5">
                <div className="flex justify-between items-center border-b pb-3">
                  <Badge variant="blue">No. {currentQ.number} • {currentQ.category}</Badge>
                  <span className="text-xs text-slate-500">{currentQ.subcategory}</span>
                </div>
                <RichContent text={currentQ.question_text} className="text-slate-900 font-medium leading-relaxed" />
                {currentQ.image_url && (
                  <img
                    src={currentQ.image_url.startsWith('http') ? currentQ.image_url : `${BASE_ORIGIN}${currentQ.image_url}`}
                    alt="Gambar Soal"
                    className="max-h-64 object-contain rounded-xl border bg-slate-50"
                  />
                )}
                <div className="space-y-2.5">
                  {currentQ.options.map((o) => {
                    const selected = answers[currentQ.question_id] === o.option_label;
                    return (
                      <button
                        key={o.option_label}
                        type="button"
                        onClick={() => setAnswers((prev) => ({ ...prev, [currentQ.question_id]: o.option_label }))}
                        className={`w-full text-left p-3.5 rounded-xl border flex items-start gap-3 transition ${
                          selected ? 'border-blue-600 bg-blue-50 ring-2 ring-blue-200' : 'border-slate-200 hover:bg-slate-50'
                        }`}
                      >
                        <span className={`w-7 h-7 rounded-lg flex items-center justify-center text-sm font-bold shrink-0 ${
                          selected ? 'bg-blue-600 text-white' : 'bg-slate-100 text-slate-700'
                        }`}>
                          {o.option_label}
                        </span>
                        <div className="flex-1 space-y-1.5">
                          <div className="text-sm text-slate-800"><RichContent text={o.option_text} inline /></div>
                          {o.image_url && (
                            <img
                              src={o.image_url.startsWith('http') ? o.image_url : `${BASE_ORIGIN}${o.image_url}`}
                              alt={`Opsi ${o.option_label}`}
                              className="max-h-28 object-contain rounded border bg-white p-1"
                            />
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>
                <div className="flex justify-between pt-3 border-t">
                  <button
                    disabled={currentIdx === 0}
                    onClick={() => setCurrentIdx((i) => i - 1)}
                    className="px-4 py-2 rounded-lg border text-xs font-semibold disabled:opacity-40"
                  >
                    ← Sebelumnya
                  </button>
                  <button
                    disabled={currentIdx >= questions.length - 1}
                    onClick={() => setCurrentIdx((i) => i + 1)}
                    className="px-4 py-2 rounded-lg bg-blue-600 text-white text-xs font-bold disabled:opacity-40"
                  >
                    Berikutnya →
                  </button>
                </div>
              </div>

              <div className="bg-white p-4 rounded-2xl border border-slate-200 h-fit space-y-3">
                <h4 className="font-bold text-sm text-slate-900">Navigasi ({Object.keys(answers).length}/{questions.length})</h4>
                <div className="grid grid-cols-5 gap-1.5">
                  {questions.map((q, idx) => (
                    <button
                      key={q.question_id}
                      onClick={() => setCurrentIdx(idx)}
                      className={`h-9 rounded-lg text-xs font-bold border ${
                        answers[q.question_id]
                          ? 'bg-emerald-500 text-white border-emerald-600'
                          : 'bg-slate-100 text-slate-700 border-slate-200'
                      } ${idx === currentIdx ? 'ring-2 ring-blue-600' : ''}`}
                    >
                      {q.number}
                    </button>
                  ))}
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
                      {q.options.map((o) => (
                        <div key={o.option_label} className={`p-2 rounded-lg border ${o.is_correct ? 'bg-emerald-50 border-emerald-300 font-semibold text-emerald-900' : 'bg-slate-50 border-slate-200'}`}>
                          {o.option_label}. <RichContent text={o.option_text} inline /> {o.weight ? `(Bobot ${o.weight})` : ''}
                        </div>
                      ))}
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
            <label className="block text-xs font-semibold text-slate-600 mb-1">Kategori / Kompetensi</label>
            <select
              value={form.category_code}
              onChange={(e) => setForm({ ...form, category_code: e.target.value, subcategory_id: '' })}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
            >
              <option value="ALL">Campuran Semua Kategori</option>
              {options.filter((o) => o.question_count > 0).map((c) => (
                <option key={c.code} value={c.code}>{c.code} — {c.name} ({c.question_count} soal)</option>
              ))}
            </select>
          </div>
          {subList.length > 0 && (
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Fokus Subkategori (Opsional)</label>
              <select
                value={form.subcategory_id}
                onChange={(e) => setForm({ ...form, subcategory_id: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
              >
                <option value="">Semua Subkategori</option>
                {subList.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
              </select>
            </div>
          )}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Tingkat Kesulitan</label>
              <select
                value={form.difficulty}
                onChange={(e) => setForm({ ...form, difficulty: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
              >
                <option value="">Acak (Semua)</option>
                <option value="EASY">EASY</option>
                <option value="MEDIUM">MEDIUM</option>
                <option value="HARD">HARD</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Jumlah Soal</label>
              <select
                value={form.question_count}
                onChange={(e) => setForm({ ...form, question_count: Number(e.target.value) })}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
              >
                {[10, 15, 20, 30].map((n) => <option key={n} value={n}>{n} Soal</option>)}
              </select>
            </div>
          </div>
          <button
            type="submit"
            disabled={loading}
            className="w-full py-2.5 rounded-xl bg-blue-600 text-white text-sm font-bold hover:bg-blue-700 flex items-center justify-center gap-2"
          >
            <Play className="w-4 h-4" /> {loading ? 'Menyiapkan...' : 'Mulai Latihan Sekarang'}
          </button>
        </form>

        <div className="lg:col-span-2 bg-white p-6 rounded-2xl border border-slate-200 space-y-4">
          <h3 className="font-bold text-slate-900">Riwayat Latihan Drilling</h3>
          {history.length === 0 ? (
            <p className="text-sm text-slate-500 py-8 text-center">Belum ada sesi drilling yang dikerjakan.</p>
          ) : (
            <div className="space-y-2.5">
              {history.map((h) => (
                <div key={h.id} className="p-4 rounded-xl border border-slate-200 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <Badge variant={h.status === 'COMPLETED' ? 'green' : 'yellow'}>{h.status}</Badge>
                      <span className="font-bold text-slate-900 text-sm">
                        {h.category_code}{h.subcategory ? ` • ${h.subcategory.name}` : ''} ({h.question_count} soal)
                      </span>
                    </div>
                    <p className="text-xs text-slate-500 mt-1">
                      {new Date(h.created_at).toLocaleString('id-ID')}
                      {h.status === 'COMPLETED' ? ` • Skor: ${h.score}/${h.max_score}` : ''}
                    </p>
                  </div>
                  <button
                    onClick={() => handleOpenSession(h.id)}
                    className="px-3.5 py-1.5 rounded-lg bg-slate-900 text-white text-xs font-bold"
                  >
                    {h.status === 'COMPLETED' ? 'Lihat Pembahasan' : 'Lanjutkan'}
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </DashboardLayout>
  );
}
