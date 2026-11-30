import React, { useEffect, useState, useRef, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  Clock, Wifi, WifiOff, ShieldAlert, Maximize, ChevronLeft,
  ChevronRight, Flag, Send, Grid, X, RotateCcw
} from 'lucide-react';
import api from '../services/api';
import { getSocket } from '../services/socket';
import { useAuth } from '../contexts/AuthContext';
import { formatSeconds } from '../utils/formatters';

export default function CatExamPage() {
  const { attemptId } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();

  const [loading, setLoading] = useState(true);
  const [questions, setQuestions] = useState([]);
  const [attemptInfo, setAttemptInfo] = useState(null);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [remainingSec, setRemainingSec] = useState(6000);
  const [online, setOnline] = useState(navigator.onLine);
  const [savingStatus, setSavingStatus] = useState('Tersimpan');
  const [policyAccepted, setPolicyAccepted] = useState(false);
  const [warningMsg, setWarningMsg] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [fontSize, setFontSize] = useState('base'); // sm | base | lg
  const [mobileGridOpen, setMobileGridOpen] = useState(false);

  const offlineStorageKey = `cpns_offline_answers_${attemptId}`;
  const offlineQueueRef = useRef((() => {
    try {
      const saved = localStorage.getItem(`cpns_offline_answers_${attemptId}`);
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  })());
  const serverOffsetMsRef = useRef(0);

  const loadExam = useCallback(async () => {
    try {
      const res = await api.get(`/exams/${attemptId}/questions`);
      const { attempt, serverNow, questions: qs } = res.data.data;
      setAttemptInfo(attempt);
      setQuestions(qs);
      serverOffsetMsRef.current = new Date(serverNow).getTime() - Date.now();
      const endMs = new Date(attempt.server_end_at).getTime();
      setRemainingSec(Math.max(0, Math.floor((endMs - (Date.now() + serverOffsetMsRef.current)) / 1000)));
    } catch (err) {
      alert(err.response?.data?.message || 'Gagal memuat sesi ujian.');
      navigate('/dashboard');
    } finally {
      setLoading(false);
    }
  }, [attemptId, navigate]);

  useEffect(() => {
    loadExam();
  }, [loadExam]);

  const handleSubmitExam = useCallback(async (auto = false) => {
    if (submitting) return;
    setSubmitting(true);
    try {
      await api.post(`/exams/${attemptId}/submit`, { auto });
      localStorage.removeItem(offlineStorageKey);
      if (document.fullscreenElement) {
        document.exitFullscreen().catch(() => {});
      }
      navigate(`/exam/result/${attemptId}`);
    } catch (err) {
      alert(err.response?.data?.message || 'Gagal mensubmit ujian.');
      setSubmitting(false);
    }
  }, [attemptId, navigate, submitting, offlineStorageKey]);

  // Server-synced countdown timer
  useEffect(() => {
    if (!attemptInfo) return;
    const timer = setInterval(() => {
      const serverNow = Date.now() + serverOffsetMsRef.current;
      const endMs = new Date(attemptInfo.server_end_at).getTime();
      const left = Math.max(0, Math.floor((endMs - serverNow) / 1000));
      setRemainingSec(left);
      if (left <= 0) {
        clearInterval(timer);
        handleSubmitExam(true);
      }
    }, 1000);
    return () => clearInterval(timer);
  }, [attemptInfo, handleSubmitExam]);

  // Socket heartbeat & online/offline sync
  useEffect(() => {
    const socket = getSocket();
    const hb = setInterval(() => {
      if (navigator.onLine) socket.emit('exam:heartbeat', { attemptId });
    }, 15000);

    const onOnline = async () => {
      setOnline(true);
      if (offlineQueueRef.current.length > 0) {
        try {
          await api.post(`/exams/${attemptId}/answers/sync`, { answers: offlineQueueRef.current });
          offlineQueueRef.current = [];
          localStorage.removeItem(offlineStorageKey);
          setSavingStatus('Tersinkronisasi');
        } catch {
          // retry next cycle
        }
      }
    };
    const onOffline = () => setOnline(false);

    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      clearInterval(hb);
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, [attemptId, offlineStorageKey]);

  // Anti-cheating layered monitoring
  useEffect(() => {
    if (!policyAccepted) return;

    const reportViolation = async (type, details) => {
      try {
        const res = await api.post(`/exams/${attemptId}/violation`, { violation_type: type, details });
        const { violation_count, warning_limit, auto_submitted } = res.data.data;
        setWarningMsg(`Peringatan Pelanggaran (${violation_count}/${warning_limit}): ${details}`);
        if (auto_submitted) {
          alert('Batas pelanggaran terlampaui. Ujian Anda otomatis disubmit untuk review admin.');
          navigate(`/exam/result/${attemptId}`);
        }
      } catch {
        // ignore
      }
    };

    const onVisibilityChange = () => {
      if (document.hidden) reportViolation('TAB_SWITCH', 'Peserta berpindah tab atau meminimalkan browser.');
    };
    const onBlur = () => {
      reportViolation('WINDOW_BLUR', 'Fokus jendela ujian hilang.');
    };
    const onFullscreenChange = () => {
      if (!document.fullscreenElement) {
        reportViolation('FULLSCREEN_EXIT', 'Peserta keluar dari mode layar penuh (Fullscreen).');
      }
    };
    const onCopy = (e) => {
      e.preventDefault();
      reportViolation('COPY_PASTE', 'Percobaan copy/paste diblokir.');
    };
    const onContext = (e) => e.preventDefault();

    document.addEventListener('visibilitychange', onVisibilityChange);
    window.addEventListener('blur', onBlur);
    document.addEventListener('fullscreenchange', onFullscreenChange);
    document.addEventListener('copy', onCopy);
    document.addEventListener('contextmenu', onContext);

    return () => {
      document.removeEventListener('visibilitychange', onVisibilityChange);
      window.removeEventListener('blur', onBlur);
      document.removeEventListener('fullscreenchange', onFullscreenChange);
      document.removeEventListener('copy', onCopy);
      document.removeEventListener('contextmenu', onContext);
    };
  }, [policyAccepted, attemptId, navigate]);

  const selectOption = useCallback(async (optionLabel) => {
    const q = questions[currentIdx];
    if (!q) return;
    const updated = [...questions];
    updated[currentIdx] = { ...q, selected_option: optionLabel };
    setQuestions(updated);
    setSavingStatus('Menyimpan...');

    const payload = { question_id: q.question_id, selected_option: optionLabel, is_doubtful: q.is_doubtful };
    if (!navigator.onLine) {
      offlineQueueRef.current.push(payload);
      localStorage.setItem(offlineStorageKey, JSON.stringify(offlineQueueRef.current));
      setSavingStatus('Antrean Offline');
      return;
    }

    try {
      await api.post(`/exams/${attemptId}/answer`, payload);
      setSavingStatus('Tersimpan');
    } catch {
      offlineQueueRef.current.push(payload);
      localStorage.setItem(offlineStorageKey, JSON.stringify(offlineQueueRef.current));
      setSavingStatus('Menunggu Koneksi');
    }
  }, [questions, currentIdx, attemptId, offlineStorageKey]);

  const toggleDoubtful = useCallback(async () => {
    const q = questions[currentIdx];
    if (!q) return;
    const nextDoubtful = !q.is_doubtful;
    const updated = [...questions];
    updated[currentIdx] = { ...q, is_doubtful: nextDoubtful };
    setQuestions(updated);
    try {
      await api.post(`/exams/${attemptId}/answer`, {
        question_id: q.question_id,
        selected_option: q.selected_option,
        is_doubtful: nextDoubtful,
      });
    } catch {
      // ignore
    }
  }, [questions, currentIdx, attemptId]);

  // Keyboard shortcuts (ArrowLeft/Right, A-E, R)
  useEffect(() => {
    if (!policyAccepted || questions.length === 0) return;
    const onKey = (e) => {
      if (['INPUT', 'TEXTAREA'].includes(e.target.tagName)) return;
      if (e.key === 'ArrowRight') setCurrentIdx((i) => Math.min(questions.length - 1, i + 1));
      else if (e.key === 'ArrowLeft') setCurrentIdx((i) => Math.max(0, i - 1));
      else if (e.key.toUpperCase() === 'R') toggleDoubtful();
      else {
        const idx = ['A', 'B', 'C', 'D', 'E'].indexOf(e.key.toUpperCase());
        if (idx !== -1 && questions[currentIdx]?.options[idx]) {
          selectOption(questions[currentIdx].options[idx].option_label);
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [policyAccepted, questions, currentIdx, selectOption, toggleDoubtful]);

  const enterFullscreenAndStart = () => {
    const el = document.documentElement;
    if (el.requestFullscreen) {
      el.requestFullscreen().catch(() => {});
    }
    setPolicyAccepted(true);
  };

  if (loading) {
    return <div className="min-h-screen flex items-center justify-center bg-slate-100 text-slate-600">Memuat ruang ujian CAT...</div>;
  }

  if (!policyAccepted) {
    return (
      <div className="min-h-screen bg-slate-900 flex items-center justify-center p-4">
        <div className="max-w-lg w-full bg-white rounded-2xl p-7 shadow-xl space-y-4">
          <div className="flex items-center gap-2 text-blue-700 font-bold text-lg">
            <ShieldAlert className="w-6 h-6" /> Tata Tertib & Kebijakan Anti-Cheating CAT
          </div>
          <ul className="text-sm text-slate-600 space-y-2 list-disc pl-5">
            <li>Ujian wajib dijalankan dalam <strong>Mode Layar Penuh (Fullscreen)</strong>.</li>
            <li>Dilarang berpindah tab, membuka aplikasi lain, menyalin teks (copy-paste), atau mencetak halaman ujian.</li>
            <li>Setiap pelanggaran dicatat otomatis oleh sistem dan dikirim ke dashboard pengawas.</li>
            <li>Melebihi batas peringatan dapat menyebabkan ujian <strong>otomatis disubmit</strong>.</li>
          </ul>
          <div className="p-3 rounded-xl bg-blue-50 text-xs text-blue-800">
            <strong>Shortcut Keyboard:</strong> Tombol <code>A–E</code> untuk memilih jawaban, <code>← / →</code> untuk pindah soal, <code>R</code> untuk Ragu-Ragu.
          </div>
          <button
            onClick={enterFullscreenAndStart}
            className="w-full py-3 rounded-xl bg-blue-600 text-white font-bold hover:bg-blue-700 flex items-center justify-center gap-2"
          >
            <Maximize className="w-4 h-4" /> Masuk Fullscreen & Mulai Mengerjakan
          </button>
        </div>
      </div>
    );
  }

  const currentQ = questions[currentIdx];
  const answeredCount = questions.filter((q) => q.selected_option).length;
  const doubtfulCount = questions.filter((q) => q.is_doubtful).length;
  const progressPct = questions.length ? Math.round((answeredCount / questions.length) * 100) : 0;

  const sectionStarts = {
    TWK: questions.findIndex((q) => q.category === 'TWK'),
    TIU: questions.findIndex((q) => q.category === 'TIU'),
    TKP: questions.findIndex((q) => q.category === 'TKP'),
  };

  const textClass = fontSize === 'sm' ? 'text-sm' : fontSize === 'lg' ? 'text-lg sm:text-xl' : 'text-base sm:text-lg';

  const renderGrid = (onPick) => (
    <div className="grid grid-cols-5 sm:grid-cols-10 lg:grid-cols-5 gap-1.5 max-h-[420px] overflow-y-auto pr-1">
      {questions.map((q, idx) => {
        let cls = 'bg-slate-100 text-slate-700 border-slate-200';
        if (q.is_doubtful) cls = 'bg-amber-400 text-slate-950 border-amber-500';
        else if (q.selected_option) cls = 'bg-emerald-500 text-white border-emerald-600';
        if (idx === currentIdx) cls += ' ring-2 ring-blue-600 ring-offset-1';

        return (
          <button
            key={q.question_id}
            onClick={() => { setCurrentIdx(idx); if (onPick) onPick(); }}
            className={`h-9 rounded-lg text-xs font-bold border transition ${cls}`}
          >
            {q.number}
          </button>
        );
      })}
    </div>
  );

  return (
    <div className="min-h-screen bg-slate-100 flex flex-col select-none">
      {/* CAT Header */}
      <header className="bg-slate-900 text-white px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-3 sticky top-0 z-30 shadow">
        <div>
          <p className="text-xs text-cyan-300 font-semibold">{attemptInfo?.batch_name || 'CAT SKD CPNS 2026'}</p>
          <h1 className="text-sm sm:text-base font-bold">{user?.full_name}</h1>
        </div>
        <div className="flex items-center gap-2 sm:gap-4">
          <span className={`hidden sm:inline-flex items-center gap-1 text-xs px-2.5 py-1 rounded-full ${online ? 'bg-emerald-500/20 text-emerald-300' : 'bg-rose-500/20 text-rose-300'}`}>
            {online ? <Wifi className="w-3.5 h-3.5" /> : <WifiOff className="w-3.5 h-3.5" />}
            {savingStatus}
          </span>
          <div className={`px-3.5 py-1.5 rounded-lg font-mono font-bold text-base sm:text-lg flex items-center gap-2 ${remainingSec < 300 ? 'bg-rose-600 animate-pulse' : 'bg-blue-700'}`}>
            <Clock className="w-4 h-4" /> {formatSeconds(remainingSec)}
          </div>
          <button
            onClick={() => setMobileGridOpen(true)}
            className="lg:hidden px-3 py-1.5 rounded-lg bg-slate-800 text-white text-xs font-bold flex items-center gap-1"
          >
            <Grid className="w-4 h-4" /> {answeredCount}/{questions.length}
          </button>
          <button
            onClick={() => {
              if (window.confirm(`Yakin ingin mengakhiri ujian? (${answeredCount}/${questions.length} soal terjawab)`)) {
                handleSubmitExam(false);
              }
            }}
            disabled={submitting}
            className="px-4 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs sm:text-sm flex items-center gap-1.5"
          >
            <Send className="w-3.5 h-3.5" /> Selesai
          </button>
        </div>
      </header>

      {/* Progress & Section Tabs Bar */}
      <div className="bg-white border-b border-slate-200 px-4 sm:px-6 py-2.5">
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            {['TWK', 'TIU', 'TKP'].map((cat) => {
              const startIdx = sectionStarts[cat];
              if (startIdx < 0) return null;
              const isActive = currentQ?.category === cat;
              const catQs = questions.filter((q) => q.category === cat);
              const catDone = catQs.filter((q) => q.selected_option).length;
              return (
                <button
                  key={cat}
                  onClick={() => setCurrentIdx(startIdx)}
                  className={`px-3 py-1 rounded-lg text-xs font-bold border transition ${
                    isActive ? 'bg-blue-600 text-white border-blue-600' : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  {cat} ({catDone}/{catQs.length})
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-3">
            <div className="hidden sm:flex items-center gap-2 text-xs text-slate-500">
              <span>Progres: <strong>{progressPct}%</strong></span>
              <div className="w-28 h-2 bg-slate-100 rounded-full overflow-hidden">
                <div className="h-full bg-emerald-500 transition-all" style={{ width: `${progressPct}%` }} />
              </div>
            </div>
            <div className="flex items-center border border-slate-200 rounded-lg overflow-hidden text-xs">
              {[{ k: 'sm', l: 'A-' }, { k: 'base', l: 'A' }, { k: 'lg', l: 'A+' }].map((f) => (
                <button
                  key={f.k}
                  onClick={() => setFontSize(f.k)}
                  className={`px-2.5 py-1 font-bold ${fontSize === f.k ? 'bg-slate-900 text-white' : 'bg-white text-slate-600'}`}
                >
                  {f.l}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      {warningMsg && (
        <div className="bg-rose-600 text-white px-4 py-2 text-xs sm:text-sm font-semibold flex items-center justify-between">
          <span>{warningMsg}</span>
          <button onClick={() => setWarningMsg('')} className="underline text-xs">Tutup</button>
        </div>
      )}

      {/* Main Layout */}
      <div className="flex-1 max-w-7xl w-full mx-auto p-3 sm:p-6 grid lg:grid-cols-4 gap-5">
        {/* Question Area */}
        <div className="lg:col-span-3 bg-white rounded-2xl border border-slate-200 p-5 sm:p-7 flex flex-col justify-between">
          {currentQ && (
            <div>
              <div className="flex items-center justify-between border-b border-slate-100 pb-3 mb-5">
                <span className="px-3 py-1 rounded-lg bg-blue-50 text-blue-700 font-bold text-sm">
                  Soal No. {currentQ.number} • {currentQ.category}
                </span>
                <span className="text-xs text-slate-500">{currentQ.subcategory}</span>
              </div>

              <p className={`text-slate-900 leading-relaxed whitespace-pre-line font-medium ${textClass}`}>
                {currentQ.question_text}
              </p>

              <div className="mt-6 space-y-3">
                {currentQ.options.map((opt) => {
                  const selected = currentQ.selected_option === opt.option_label;
                  return (
                    <button
                      key={opt.option_label}
                      onClick={() => selectOption(opt.option_label)}
                      className={`w-full text-left p-4 rounded-xl border transition flex items-start gap-3 ${
                        selected
                          ? 'border-blue-600 bg-blue-50/80 ring-2 ring-blue-200'
                          : 'border-slate-200 hover:border-slate-300 hover:bg-slate-50'
                      }`}
                    >
                      <span className={`w-7 h-7 rounded-lg flex items-center justify-center font-bold text-sm shrink-0 ${
                        selected ? 'bg-blue-600 text-white' : 'bg-slate-100 text-slate-700'
                      }`}>
                        {opt.display_label}
                      </span>
                      <span className={`text-slate-800 pt-0.5 ${fontSize === 'lg' ? 'text-base sm:text-lg' : 'text-sm sm:text-base'}`}>{opt.option_text}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Navigation Buttons */}
          <div className="mt-8 pt-4 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2.5">
            <button
              disabled={currentIdx === 0}
              onClick={() => setCurrentIdx((i) => Math.max(0, i - 1))}
              className="px-4 py-2.5 rounded-xl border border-slate-300 text-sm font-semibold text-slate-700 disabled:opacity-40 flex items-center gap-1"
            >
              <ChevronLeft className="w-4 h-4" /> Sebelumnya
            </button>

            <div className="flex items-center gap-2">
              {currentQ?.selected_option && (
                <button
                  onClick={() => selectOption(null)}
                  className="px-3 py-2.5 rounded-xl border border-slate-200 text-xs font-semibold text-slate-600 hover:bg-slate-50 flex items-center gap-1"
                >
                  <RotateCcw className="w-3.5 h-3.5" /> Kosongkan
                </button>
              )}
              <button
                onClick={toggleDoubtful}
                className={`px-4 py-2.5 rounded-xl text-sm font-semibold flex items-center gap-1.5 border ${
                  currentQ?.is_doubtful
                    ? 'bg-amber-500 text-white border-amber-500'
                    : 'bg-amber-50 text-amber-700 border-amber-200'
                }`}
              >
                <Flag className="w-4 h-4" /> Ragu-Ragu
              </button>
            </div>

            <button
              disabled={currentIdx >= questions.length - 1}
              onClick={() => setCurrentIdx((i) => Math.min(questions.length - 1, i + 1))}
              className="px-4 py-2.5 rounded-xl bg-blue-600 text-white text-sm font-semibold disabled:opacity-40 flex items-center gap-1"
            >
              Berikutnya <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Desktop Sidebar */}
        <div className="hidden lg:block bg-white rounded-2xl border border-slate-200 p-4 h-fit">
          <div className="flex items-center justify-between mb-3">
            <h3 className="font-bold text-sm text-slate-900">Navigasi Soal</h3>
            <span className="text-xs font-semibold text-blue-600">{answeredCount}/{questions.length}</span>
          </div>
          {renderGrid(null)}
          <div className="mt-4 pt-3 border-t border-slate-100 grid grid-cols-3 gap-1 text-[11px] text-slate-600">
            <span className="flex items-center gap-1"><span className="w-3 h-3 rounded bg-emerald-500 inline-block" /> {answeredCount}</span>
            <span className="flex items-center gap-1"><span className="w-3 h-3 rounded bg-amber-400 inline-block" /> {doubtfulCount}</span>
            <span className="flex items-center gap-1"><span className="w-3 h-3 rounded bg-slate-200 inline-block" /> {questions.length - answeredCount}</span>
          </div>
        </div>
      </div>

      {/* Mobile Navigation Drawer */}
      {mobileGridOpen && (
        <div className="fixed inset-0 bg-slate-900/60 z-50 lg:hidden flex items-end">
          <div className="bg-white w-full rounded-t-2xl p-5 max-h-[80vh] overflow-y-auto space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-slate-900">Navigasi Soal ({answeredCount}/{questions.length})</h3>
              <button onClick={() => setMobileGridOpen(false)} className="p-1.5 rounded-lg bg-slate-100"><X className="w-4 h-4" /></button>
            </div>
            {renderGrid(() => setMobileGridOpen(false))}
          </div>
        </div>
      )}
    </div>
  );
}
