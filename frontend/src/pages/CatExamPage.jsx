import React, { useEffect, useState, useRef, useCallback, useMemo } from 'react';
import { useParams, useNavigate, useLocation } from 'react-router-dom';
import {
  Clock, Wifi, WifiOff, ShieldAlert, AlertTriangle, Maximize, ChevronLeft,
  ChevronRight, Flag, Send, Grid, X, RotateCcw, ZoomIn, ChevronDown
} from 'lucide-react';
import api, { BASE_ORIGIN } from '../services/api';
import { getSocket } from '../services/socket';
import { useAuth } from '../contexts/AuthContext';
import { formatSeconds } from '../utils/formatters';
import RichContent from '../components/RichContent';

function resolveImg(url) {
  if (!url) return '';
  if (url.startsWith('http://') || url.startsWith('https://')) return url;
  return `${BASE_ORIGIN}${url}`;
}

export default function CatExamPage() {
  const { attemptId } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const { user } = useAuth();

  const [loading, setLoading] = useState(true);
  const [questions, setQuestions] = useState([]);
  const [attemptInfo, setAttemptInfo] = useState(null);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [remainingSec, setRemainingSec] = useState(6000);
  const [online, setOnline] = useState(navigator.onLine);
  const [savingStatus, setSavingStatus] = useState('Tersimpan');
  const [policyAccepted, setPolicyAccepted] = useState(false);
  const [violationModal, setViolationModal] = useState(null);
  const [screenshotShield, setScreenshotShield] = useState(false);
  const [infoNotice, setInfoNotice] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [confirmModalOpen, setConfirmModalOpen] = useState(false);
  const [zoomImgUrl, setZoomImgUrl] = useState(null);
  const [fontSize, setFontSize] = useState('base'); // sm | base | lg
  const [mobileGridOpen, setMobileGridOpen] = useState(false);
  const [rulesOpen, setRulesOpen] = useState(false);

  const tokenStorageKey = `cpns_exam_token_${attemptId}`;
  const examTokenRef = useRef(location.state?.examToken || sessionStorage.getItem(tokenStorageKey) || '');
  const lastViolationAtRef = useRef(0);
  const takeoverHandledRef = useRef(false);
  const questionTimeRef = useRef({});
  const dirtyTimeIdsRef = useRef(new Set());
  const sirenRef = useRef({ ctx: null, osc: null, gain: null, timer: null, active: false });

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

  const isMobileDevice = useMemo(() => {
    if (typeof window === 'undefined') return false;
    const coarse = window.matchMedia?.('(pointer: coarse)')?.matches;
    const uaMobile = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent || '');
    const noFullscreenApi = !document.documentElement?.requestFullscreen;
    return Boolean(coarse || uaMobile || noFullscreenApi);
  }, []);

  const unlockSirenAudio = useCallback(() => {
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      if (!sirenRef.current.ctx) {
        sirenRef.current.ctx = new AudioCtx();
      }
      if (sirenRef.current.ctx.state === 'suspended') {
        sirenRef.current.ctx.resume().catch(() => {});
      }
      return sirenRef.current.ctx;
    } catch {
      return null;
    }
  }, []);

  const stopSiren = useCallback(() => {
    const s = sirenRef.current;
    if (s.timer) {
      clearInterval(s.timer);
      s.timer = null;
    }
    if (s.osc) {
      try {
        s.osc.stop();
        s.osc.disconnect();
      } catch {
        // ignore if already stopped
      }
      s.osc = null;
    }
    if (s.gain) {
      try {
        s.gain.disconnect();
      } catch {
        // ignore
      }
      s.gain = null;
    }
    s.active = false;
  }, []);

  const startSiren = useCallback(() => {
    if (sirenRef.current.active) return;
    const ctx = unlockSirenAudio();
    if (!ctx) return;

    try {
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.8, ctx.currentTime); // Fixed 80% volume, cannot be lowered
      gain.connect(ctx.destination);

      const osc = ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(720, ctx.currentTime);
      osc.connect(gain);
      osc.start();

      const sweep = () => {
        const now = ctx.currentTime;
        osc.frequency.cancelScheduledValues(now);
        osc.frequency.setValueAtTime(720, now);
        osc.frequency.linearRampToValueAtTime(1180, now + 0.45);
        osc.frequency.linearRampToValueAtTime(720, now + 0.9);
      };
      sweep();
      const timer = setInterval(sweep, 900);

      sirenRef.current.osc = osc;
      sirenRef.current.gain = gain;
      sirenRef.current.timer = timer;
      sirenRef.current.active = true;
    } catch {
      // ignore Web Audio failure
    }
  }, [unlockSirenAudio]);

  useEffect(() => () => stopSiren(), [stopSiren]);

  const getExamHeaders = useCallback(() => (
    examTokenRef.current ? { 'x-exam-token': examTokenRef.current } : {}
  ), []);

  const handleSessionTakeover = useCallback((err) => {
    if (err?.response?.status === 409 && !takeoverHandledRef.current) {
      takeoverHandledRef.current = true;
      alert(err.response?.data?.message || 'Sesi ujian diambil alih oleh tab atau perangkat lain.');
      navigate('/dashboard');
      return true;
    }
    return false;
  }, [navigate]);

  const loadExam = useCallback(async () => {
    try {
      const res = await api.get(`/exams/${attemptId}/questions`, { headers: getExamHeaders() });
      const { attempt, serverNow, questions: qs } = res.data.data;
      if (attempt.exam_token) {
        examTokenRef.current = attempt.exam_token;
        sessionStorage.setItem(tokenStorageKey, attempt.exam_token);
      }
      setAttemptInfo(attempt);
      setQuestions(qs);
      const tMap = {};
      qs.forEach((q) => {
        tMap[q.question_id] = q.time_spent_seconds || 0;
      });
      questionTimeRef.current = tMap;
      serverOffsetMsRef.current = new Date(serverNow).getTime() - Date.now();
      const endMs = new Date(attempt.server_end_at).getTime();
      setRemainingSec(Math.max(0, Math.floor((endMs - (Date.now() + serverOffsetMsRef.current)) / 1000)));
    } catch (err) {
      if (!handleSessionTakeover(err)) {
        alert(err.response?.data?.message || 'Gagal memuat sesi ujian.');
        navigate('/dashboard');
      }
    } finally {
      setLoading(false);
    }
  }, [attemptId, navigate, getExamHeaders, handleSessionTakeover, tokenStorageKey]);

  useEffect(() => {
    loadExam();
  }, [loadExam]);

  const handleSubmitExam = useCallback(async (auto = false) => {
    if (submitting) return;
    setSubmitting(true);
    setConfirmModalOpen(false);
    try {
      const mergedSyncMap = new Map();
      for (const item of offlineQueueRef.current) {
        if (item?.question_id) {
          mergedSyncMap.set(item.question_id, {
            ...item,
            time_spent_seconds: questionTimeRef.current[item.question_id] ?? item.time_spent_seconds ?? 0,
          });
        }
      }
      for (const qid of dirtyTimeIdsRef.current) {
        if (!mergedSyncMap.has(qid)) {
          const qObj = questions.find((x) => x.question_id === qid);
          if (qObj) {
            mergedSyncMap.set(qid, {
              question_id: qid,
              selected_option: qObj.selected_option,
              is_doubtful: qObj.is_doubtful,
              time_spent_seconds: questionTimeRef.current[qid] || 0,
            });
          }
        }
      }

      const pendingSync = Array.from(mergedSyncMap.values());
      if (pendingSync.length > 0) {
        try {
          await api.post(
            `/exams/${attemptId}/answers/sync`,
            { answers: pendingSync },
            { headers: getExamHeaders() }
          );
          offlineQueueRef.current = [];
          dirtyTimeIdsRef.current.clear();
          localStorage.removeItem(offlineStorageKey);
        } catch (syncErr) {
          if (handleSessionTakeover(syncErr)) return;
          if (!auto) {
            alert('Sebagian jawaban offline belum tersinkronisasi karena gangguan koneksi. Silakan periksa koneksi Anda dan coba lagi.');
            setSubmitting(false);
            return;
          }
        }
      }

      await api.post(`/exams/${attemptId}/submit`, { auto }, { headers: getExamHeaders() });
      localStorage.removeItem(offlineStorageKey);
      sessionStorage.removeItem(tokenStorageKey);
      if (document.fullscreenElement) {
        document.exitFullscreen().catch(() => {});
      }
      navigate(`/exam/result/${attemptId}`);
    } catch (err) {
      if (!handleSessionTakeover(err)) {
        alert(err.response?.data?.message || 'Gagal mensubmit ujian.');
        setSubmitting(false);
      }
    }
  }, [attemptId, navigate, submitting, offlineStorageKey, tokenStorageKey, getExamHeaders, handleSessionTakeover, questions]);

  // Track time spent on active question (seconds)
  useEffect(() => {
    if (!policyAccepted || submitting || questions.length === 0) return;
    const activeQ = questions[currentIdx];
    if (!activeQ) return;
    const t = setInterval(() => {
      const qid = activeQ.question_id;
      questionTimeRef.current[qid] = (questionTimeRef.current[qid] || 0) + 1;
      dirtyTimeIdsRef.current.add(qid);
    }, 1000);
    return () => clearInterval(t);
  }, [policyAccepted, submitting, currentIdx, questions]);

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

  // Socket heartbeat, time_sync, auto_submitted & online/offline sync
  useEffect(() => {
    const socket = getSocket();
    const hb = setInterval(() => {
      if (navigator.onLine) socket.emit('exam:heartbeat', { attemptId });
    }, 15000);

    const onTimeSync = ({ serverNow }) => {
      if (serverNow) {
        serverOffsetMsRef.current = new Date(serverNow).getTime() - Date.now();
      }
    };

    const onAutoSubmitted = (payload) => {
      if (!payload?.attemptId || payload.attemptId === attemptId) {
        localStorage.removeItem(offlineStorageKey);
        sessionStorage.removeItem(tokenStorageKey);
        if (document.fullscreenElement) {
          document.exitFullscreen().catch(() => {});
        }
        navigate(`/exam/result/${attemptId}`);
      }
    };

    const onTimeExtended = (payload) => {
      if (!payload?.attemptId || payload.attemptId === attemptId) {
        if (payload?.serverEndAt) {
          setAttemptInfo((prev) => (prev ? { ...prev, server_end_at: payload.serverEndAt } : prev));
        }
        setInfoNotice(`Pengawas menambahkan waktu ujian +${payload?.extraMinutes || 10} menit.`);
      }
    };

    const onTimeUpdated = (payload) => {
      if (!payload?.attemptId || payload.attemptId === attemptId) {
        if (payload?.serverEndAt) {
          setAttemptInfo((prev) => (prev ? { ...prev, server_end_at: payload.serverEndAt } : prev));
        }
        if (payload?.durationMinutes) {
          setInfoNotice(`Durasi/jadwal ujian diperbarui oleh admin menjadi ${payload.durationMinutes} menit.`);
        }
      }
    };

    const onOnline = async () => {
      setOnline(true);
      if (offlineQueueRef.current.length > 0) {
        try {
          await api.post(
            `/exams/${attemptId}/answers/sync`,
            { answers: offlineQueueRef.current },
            { headers: getExamHeaders() }
          );
          offlineQueueRef.current = [];
          localStorage.removeItem(offlineStorageKey);
          setSavingStatus('Tersinkronisasi');
        } catch (syncErr) {
          handleSessionTakeover(syncErr);
        }
      }
    };
    const onOffline = () => setOnline(false);

    socket.on('exam:time_sync', onTimeSync);
    socket.on('exam:auto_submitted', onAutoSubmitted);
    socket.on('exam:time_extended', onTimeExtended);
    socket.on('exam:time_updated', onTimeUpdated);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      clearInterval(hb);
      socket.off('exam:time_sync', onTimeSync);
      socket.off('exam:auto_submitted', onAutoSubmitted);
      socket.off('exam:time_extended', onTimeExtended);
      socket.off('exam:time_updated', onTimeUpdated);
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, [attemptId, offlineStorageKey, tokenStorageKey, getExamHeaders, handleSessionTakeover, navigate]);

  // Anti-cheating layered monitoring with 4s debounce
  useEffect(() => {
    if (!policyAccepted) return;

    const reportViolation = async (type, details) => {
      const now = Date.now();
      if (now - lastViolationAtRef.current < 4000) return;
      lastViolationAtRef.current = now;
      try {
        const res = await api.post(
          `/exams/${attemptId}/violation`,
          { violation_type: type, details },
          { headers: getExamHeaders() }
        );
        const { violation_count, warning_limit, auto_submitted } = res.data.data;
        startSiren();
        if (navigator.vibrate) {
          try {
            navigator.vibrate([280, 120, 280, 120, 400]);
          } catch {
            // ignore vibration API restrictions
          }
        }
        setViolationModal({
          message: details,
          violationCount: violation_count,
          warningLimit: warning_limit,
          autoSubmitted: Boolean(auto_submitted),
        });
      } catch (err) {
        handleSessionTakeover(err);
      }
    };

    const triggerScreenshotShield = () => {
      setScreenshotShield(true);
      navigator.clipboard?.writeText?.('').catch(() => {});
      setTimeout(() => setScreenshotShield(false), 1800);
    };

    const onVisibilityChange = () => {
      if (document.hidden) reportViolation('TAB_SWITCH', 'Peserta berpindah tab atau meminimalkan browser.');
    };
    const onBlur = () => {
      if (isMobileDevice) return;
      reportViolation('WINDOW_BLUR', 'Fokus jendela ujian hilang.');
    };
    const onFullscreenChange = () => {
      if (isMobileDevice) return;
      if (!document.fullscreenElement) {
        reportViolation('FULLSCREEN_EXIT', 'Peserta keluar dari mode layar penuh (Fullscreen).');
      }
    };
    const onCopyOrCut = (e) => {
      e.preventDefault();
      reportViolation('COPY_PASTE', 'Percobaan menyalin teks soal diblokir.');
    };
    const onContext = (e) => {
      e.preventDefault();
      reportViolation('CONTEXT_MENU', 'Klik kanan diblokir selama ujian berlangsung.');
    };
    const onBeforePrint = (e) => {
      e.preventDefault();
      reportViolation('PRINT_ATTEMPT', 'Percobaan mencetak atau menyimpan halaman ujian diblokir.');
    };
    const onKeyDown = (e) => {
      const key = String(e.key || '').toLowerCase();
      const isPrintScreen = e.key === 'PrintScreen' || e.code === 'PrintScreen';
      const isMacScreenshot = e.metaKey && e.shiftKey && ['3', '4', '5', 's'].includes(key);
      const isWinSnip = (e.metaKey || e.ctrlKey) && e.shiftKey && key === 's';
      if (isPrintScreen || isMacScreenshot || isWinSnip) {
        e.preventDefault();
        triggerScreenshotShield();
        reportViolation('PRINT_ATTEMPT', 'Percobaan screenshot layar terdeteksi dan diblokir.');
        return;
      }

      const isDevTools =
        e.key === 'F12' ||
        ((e.ctrlKey || e.metaKey) && e.shiftKey && ['i', 'j', 'c'].includes(key));
      if (isDevTools) {
        e.preventDefault();
        reportViolation('DEVTOOLS', 'Percobaan membuka Developer Tools diblokir.');
        return;
      }

      if ((e.ctrlKey || e.metaKey) && ['c', 'x', 'a', 's', 'p', 'u'].includes(key)) {
        e.preventDefault();
        if (key === 'p') {
          reportViolation('PRINT_ATTEMPT', 'Percobaan mencetak halaman (Ctrl+P) diblokir.');
        } else {
          reportViolation('COPY_PASTE', 'Shortcut salin atau simpan halaman diblokir selama ujian.');
        }
      }
    };
    const onKeyUp = (e) => {
      if (e.key === 'PrintScreen' || e.code === 'PrintScreen') {
        e.preventDefault();
        triggerScreenshotShield();
        reportViolation('PRINT_ATTEMPT', 'Percobaan screenshot (PrintScreen) terdeteksi dan diblokir.');
      }
    };

    document.addEventListener('visibilitychange', onVisibilityChange);
    if (!isMobileDevice) {
      window.addEventListener('blur', onBlur);
      document.addEventListener('fullscreenchange', onFullscreenChange);
    }
    document.addEventListener('copy', onCopyOrCut);
    document.addEventListener('cut', onCopyOrCut);
    document.addEventListener('contextmenu', onContext);
    window.addEventListener('beforeprint', onBeforePrint);
    window.addEventListener('keydown', onKeyDown, true);
    window.addEventListener('keyup', onKeyUp, true);

    return () => {
      document.removeEventListener('visibilitychange', onVisibilityChange);
      if (!isMobileDevice) {
        window.removeEventListener('blur', onBlur);
        document.removeEventListener('fullscreenchange', onFullscreenChange);
      }
      document.removeEventListener('copy', onCopyOrCut);
      document.removeEventListener('cut', onCopyOrCut);
      document.removeEventListener('contextmenu', onContext);
      window.removeEventListener('beforeprint', onBeforePrint);
      window.removeEventListener('keydown', onKeyDown, true);
      window.removeEventListener('keyup', onKeyUp, true);
    };
  }, [policyAccepted, attemptId, getExamHeaders, handleSessionTakeover, startSiren, isMobileDevice]);

  const selectOption = useCallback(async (optionLabel) => {
    const q = questions[currentIdx];
    if (!q) return;
    const updated = [...questions];
    updated[currentIdx] = { ...q, selected_option: optionLabel };
    setQuestions(updated);
    setSavingStatus('Menyimpan...');

    const payload = {
      question_id: q.question_id,
      selected_option: optionLabel,
      is_doubtful: q.is_doubtful,
      time_spent_seconds: questionTimeRef.current[q.question_id] || 0,
    };
    if (!navigator.onLine) {
      offlineQueueRef.current.push(payload);
      localStorage.setItem(offlineStorageKey, JSON.stringify(offlineQueueRef.current));
      setSavingStatus('Antrean Offline');
      return;
    }

    try {
      await api.post(`/exams/${attemptId}/answer`, payload, { headers: getExamHeaders() });
      dirtyTimeIdsRef.current.delete(q.question_id);
      setSavingStatus('Tersimpan');
    } catch (err) {
      if (handleSessionTakeover(err)) return;
      offlineQueueRef.current.push(payload);
      localStorage.setItem(offlineStorageKey, JSON.stringify(offlineQueueRef.current));
      setSavingStatus('Menunggu Koneksi');
    }
  }, [questions, currentIdx, attemptId, offlineStorageKey, getExamHeaders, handleSessionTakeover]);

  const toggleDoubtful = useCallback(async () => {
    const q = questions[currentIdx];
    if (!q) return;
    const nextDoubtful = !q.is_doubtful;
    const updated = [...questions];
    updated[currentIdx] = { ...q, is_doubtful: nextDoubtful };
    setQuestions(updated);
    try {
      await api.post(
        `/exams/${attemptId}/answer`,
        {
          question_id: q.question_id,
          selected_option: q.selected_option,
          is_doubtful: nextDoubtful,
          time_spent_seconds: questionTimeRef.current[q.question_id] || 0,
        },
        { headers: getExamHeaders() }
      );
      dirtyTimeIdsRef.current.delete(q.question_id);
    } catch (err) {
      handleSessionTakeover(err);
    }
  }, [questions, currentIdx, attemptId, getExamHeaders, handleSessionTakeover]);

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
    unlockSirenAudio();
    if (!isMobileDevice && document.documentElement.requestFullscreen) {
      document.documentElement.requestFullscreen().catch(() => {});
    }
    setPolicyAccepted(true);
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F4F8FF] text-[#525866] text-sm font-semibold">
        Memuat ruang ujian CAT...
      </div>
    );
  }

  if (!policyAccepted) {
    return (
      <div className="min-h-screen bg-[#F4F8FF] flex items-center justify-center p-4">
        <div className="max-w-lg w-full bg-white rounded-3xl border border-slate-200/80 p-6 sm:p-8 shadow-[0_24px_60px_-20px_rgba(30,64,175,0.16)] space-y-5">
          <div className="flex items-center gap-2.5 text-[#1D4ED8] font-extrabold text-lg">
            <ShieldAlert className="w-6 h-6 shrink-0" aria-hidden="true" />
            <span>Tata Tertib & Kebijakan Ujian CAT</span>
          </div>
          <div className="p-3.5 rounded-2xl bg-[#F4F8FF] border border-slate-200/80 grid grid-cols-2 gap-2.5 text-xs">
            <div>
              <p className="text-[#525866]">Tanggal & Sesi</p>
              <p className="font-bold text-[#1E2030] font-telemetry mt-0.5">
                {attemptInfo?.exam_date || '-'} · {attemptInfo?.start_time ? `${attemptInfo.start_time.slice(0, 5)}–${attemptInfo.end_time?.slice(0, 5)}` : ''} WIB
              </p>
            </div>
            <div>
              <p className="text-[#525866]">Nomor Peserta</p>
              <p className="font-bold text-[#1E2030] font-telemetry mt-0.5">
                {attemptInfo?.registration_code || '-'}
              </p>
            </div>
          </div>
          <ul className="text-sm text-[#525866] space-y-2.5 list-disc pl-5 leading-relaxed">
            {(Array.isArray(attemptInfo?.rules) && attemptInfo.rules.length > 0
              ? attemptInfo.rules
              : [
                  isMobileDevice
                    ? 'Ujian pada perangkat HP berjalan dalam Mode Fokus Layar Penuh Mobile (tanpa keluar tab/aplikasi).'
                    : 'Ujian dijalankan dalam Mode Layar Penuh (Fullscreen).',
                  'Dilarang berpindah tab, membuka aplikasi lain, menyalin teks (copy-paste), atau mencetak halaman ujian.',
                  'Setiap pelanggaran dicatat otomatis oleh sistem dan dikirim ke pengawas.',
                  'Melebihi batas peringatan dapat menyebabkan ujian otomatis disubmit.',
                ]
            ).map((rule) => (
              <li key={rule}>{rule}</li>
            ))}
          </ul>
          {isMobileDevice ? (
            <div className="p-3.5 rounded-2xl bg-[#EFF6FF] border border-[#DBEAFE] text-xs text-[#1E40AF] leading-relaxed">
              <strong>Mode Fokus Mobile Aktif:</strong> Browser HP tidak mewajibkan fullscreen penuh, namun perpindahan tab atau pindah ke aplikasi lain tetap dicatat sebagai pelanggaran dan memicu alarm peringatan + getar.
            </div>
          ) : (
            <div className="p-3.5 rounded-2xl bg-[#EFF6FF] border border-[#DBEAFE] text-xs text-[#1E40AF]">
              <strong>Shortcut Keyboard:</strong> Tombol <code className="font-telemetry font-bold">A-E</code> memilih jawaban, <code className="font-telemetry font-bold">← / →</code> pindah soal, <code className="font-telemetry font-bold">R</code> tandai Ragu-Ragu.
            </div>
          )}
          <button
            type="button"
            onClick={enterFullscreenAndStart}
            className="w-full min-h-[46px] px-6 rounded-full bg-[#2563EB] text-white text-sm font-bold hover:bg-[#1D4ED8] transition-colors flex items-center justify-center gap-2"
          >
            <Maximize className="w-4 h-4" aria-hidden="true" />
            <span>{isMobileDevice ? 'Aktifkan Mode Fokus & Mulai Ujian' : 'Masuk Fullscreen & Mulai Ujian'}</span>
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

  const textClass = fontSize === 'sm' ? 'text-sm' : fontSize === 'lg' ? 'text-lg sm:text-xl' : 'text-base sm:text-[17px]';

  const renderGrid = (onPick) => (
    <div className="grid grid-cols-5 sm:grid-cols-8 lg:grid-cols-5 gap-2 p-1.5 max-h-[360px] overflow-y-auto">
      {questions.map((q, idx) => {
        let cls = 'bg-slate-100 text-[#1E2030] border-slate-200 hover:bg-slate-200/70';
        if (q.is_doubtful) cls = 'bg-[#FEF9C3] text-[#854D0E] border-[#FDE047] hover:bg-[#FEF08A]';
        else if (q.selected_option) cls = 'bg-[#ECFDF5] text-[#15803D] border-[#A7F3D0] hover:bg-[#D1FAE5]';
        if (idx === currentIdx) cls += ' ring-2 ring-[#2563EB] ring-offset-1';

        return (
          <button
            key={q.question_id}
            type="button"
            onClick={() => { setCurrentIdx(idx); if (onPick) onPick(); }}
            className={`h-9 rounded-xl text-xs font-bold font-telemetry border transition ${cls}`}
          >
            {q.number}
          </button>
        );
      })}
    </div>
  );

  return (
    <div
      onDragStart={(e) => e.preventDefault()}
      className="min-h-screen bg-[#F4F8FF] text-[#1E2030] flex flex-col select-none print:hidden"
    >
      {screenshotShield && (
        <div className="fixed inset-0 bg-[#0F172A] z-[70] flex items-center justify-center p-6 text-center text-white">
          <div className="max-w-sm space-y-2">
            <ShieldAlert className="w-10 h-10 text-[#F87171] mx-auto" />
            <p className="font-extrabold text-lg">Screenshot Diblokir</p>
            <p className="text-xs text-slate-300">Tangkapan layar dan penyalinan soal tidak diizinkan selama ujian berlangsung.</p>
          </div>
        </div>
      )}
      {/* CAT Header */}
      <header className="bg-white border-b border-slate-200/80 px-4 sm:px-6 py-3 sticky top-0 z-30">
        <div className="w-full flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-xs font-bold text-[#2563EB] truncate">
              Batch: {attemptInfo?.batch_name || 'CAT SKD CPNS 2026'}
            </p>
            <h1 className="text-sm sm:text-base font-extrabold text-[#1E2030] truncate">
              Nama: {user?.full_name || '-'}
            </h1>
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            <span className={`hidden sm:inline-flex items-center gap-1.5 text-xs font-bold px-3 py-1.5 rounded-full border ${
              online
                ? 'bg-[#ECFDF5] text-[#15803D] border-[#A7F3D0]'
                : 'bg-[#FEE2E2] text-[#B91C1C] border-[#FECACA]'
            }`}>
              {online ? <Wifi className="w-3.5 h-3.5" aria-hidden="true" /> : <WifiOff className="w-3.5 h-3.5" aria-hidden="true" />}
              <span>{savingStatus}</span>
            </span>

            <div className={`px-3.5 py-1.5 rounded-full font-telemetry font-extrabold text-sm sm:text-base flex items-center gap-2 text-white ${
              remainingSec < 300 ? 'bg-[#DC2626] animate-pulse' : 'bg-[#2563EB]'
            }`}>
              <Clock className="w-4 h-4" aria-hidden="true" />
              <span>{formatSeconds(remainingSec)}</span>
            </div>

            <button
              type="button"
              onClick={() => setMobileGridOpen(true)}
              className="lg:hidden min-h-[38px] px-3 rounded-full border border-slate-200 bg-white text-[#1E2030] text-xs font-bold inline-flex items-center gap-1.5"
            >
              <Grid className="w-3.5 h-3.5 text-[#2563EB]" aria-hidden="true" />
              <span className="font-telemetry">{answeredCount}/{questions.length}</span>
            </button>

            <button
              type="button"
              onClick={() => setConfirmModalOpen(true)}
              disabled={submitting}
              className="min-h-[38px] px-4 rounded-full bg-[#15803D] hover:bg-[#166534] text-white font-bold text-xs sm:text-sm inline-flex items-center gap-1.5 transition-colors"
            >
              <Send className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Kumpulkan</span>
            </button>
          </div>
        </div>
      </header>

      {/* Inline Participant Metadata (No Duplicates) */}
      <div className="w-full bg-white border-b border-slate-200/80 px-4 sm:px-6 py-2.5">
        <div className="w-full grid grid-cols-3 gap-x-4 gap-y-2 text-xs">
          <div>
            <span className="text-[11px] text-[#525866] block">Tanggal</span>
            <span className="font-bold text-[#1E2030] font-telemetry">{attemptInfo?.exam_date || '-'}</span>
          </div>
          <div>
            <span className="text-[11px] text-[#525866] block">Sesi</span>
            <span className="font-bold text-[#1E2030] font-telemetry">
              {attemptInfo?.start_time ? `${attemptInfo.start_time.slice(0, 5)}–${attemptInfo.end_time?.slice(0, 5)} WIB` : (attemptInfo?.batch_name || '-')}
            </span>
          </div>
          <div>
            <span className="text-[11px] text-[#525866] block">Nomor Peserta</span>
            <span className="font-bold text-[#1D4ED8] font-telemetry">{attemptInfo?.registration_code || '-'}</span>
          </div>
        </div>
      </div>

      {/* Full-Width Soft-Red Tata Tertib Dropdown Section */}
      {Array.isArray(attemptInfo?.rules) && attemptInfo.rules.length > 0 && (
        <div className="w-full bg-[#FEE2E2] text-[#B91C1C] border-b border-[#FECACA] px-4 sm:px-6 text-xs">
          <button
            type="button"
            onClick={() => setRulesOpen((prev) => !prev)}
            aria-expanded={rulesOpen}
            className="w-full py-2.5 flex items-center justify-between gap-3 text-left font-extrabold"
          >
            <span className="inline-flex items-center gap-1.5">
              <ShieldAlert className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Tata Tertib Ujian ({attemptInfo.rules.length} poin)</span>
            </span>
            <span className="inline-flex items-center gap-1 text-[11px] font-bold">
              <span>{rulesOpen ? 'Tutup' : 'Lihat'}</span>
              <ChevronDown
                className={`w-4 h-4 transition-transform ${rulesOpen ? 'rotate-180' : ''}`}
                aria-hidden="true"
              />
            </span>
          </button>

          {rulesOpen && (
            <ol className="pb-3 pt-1 grid sm:grid-cols-2 gap-x-6 gap-y-1 list-decimal pl-4 leading-relaxed border-t border-[#FECACA]">
              {attemptInfo.rules.map((rule, idx) => (
                <li key={idx}>{rule}</li>
              ))}
            </ol>
          )}
        </div>
      )}

      {/* Progress & Subtest Tabs Bar (Below Tata Tertib, Full Width) */}
      <div className="bg-white/95 border-b border-slate-200/80 px-4 sm:px-6 py-2.5">
        <div className="w-full flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 overflow-x-auto">
            {['TWK', 'TIU', 'TKP'].map((cat) => {
              const startIdx = sectionStarts[cat];
              if (startIdx < 0) return null;
              const isActive = currentQ?.category === cat;
              const catQs = questions.filter((q) => q.category === cat);
              const catDone = catQs.filter((q) => q.selected_option).length;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCurrentIdx(startIdx)}
                  className={`min-h-[34px] px-3.5 rounded-full text-xs font-bold font-telemetry border transition-colors whitespace-nowrap ${
                    isActive
                      ? 'bg-[#2563EB] text-white border-[#2563EB]'
                      : 'bg-[#F4F8FF] text-[#525866] border-slate-200 hover:text-[#1E2030]'
                  }`}
                >
                  {cat} ({catDone}/{catQs.length})
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-3">
            <div className="hidden sm:flex items-center gap-2 text-xs text-[#525866]">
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
                  className={`px-3 py-1.5 font-bold transition-colors ${
                    fontSize === f.k ? 'bg-[#1E2030] text-white' : 'bg-white text-[#525866] hover:text-[#1E2030]'
                  }`}
                >
                  {f.l}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      {violationModal && (
        <div className="fixed inset-0 bg-[#1E2030]/75 backdrop-blur-[2px] z-[60] flex items-center justify-center p-4" role="alertdialog" aria-modal="true">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 space-y-5 shadow-[0_24px_60px_-18px_rgba(220,38,38,0.45)] border-2 border-[#DC2626]">
            <div className="flex items-start gap-3">
              <div className="w-11 h-11 rounded-2xl bg-[#FEE2E2] text-[#DC2626] flex items-center justify-center shrink-0">
                <AlertTriangle className="w-6 h-6" />
              </div>
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#DC2626]">
                  Peringatan Pelanggaran ({violationModal.violationCount}/{violationModal.warningLimit})
                </p>
                <h3 className="text-lg font-extrabold text-[#1E2030] mt-0.5">
                  {violationModal.autoSubmitted ? 'Batas Pelanggaran Terlampaui' : 'Pelanggaran Terdeteksi!'}
                </h3>
              </div>
            </div>

            <p className="text-sm text-[#334155] leading-relaxed bg-[#FEF2F2] border border-[#FECACA] rounded-2xl p-3.5">
              {violationModal.autoSubmitted
                ? `${violationModal.message} Batas pelanggaran telah terlampaui sehingga ujian Anda otomatis disubmit.`
                : violationModal.message}
            </p>

            <button
              type="button"
              onClick={() => {
                const shouldFinish = violationModal.autoSubmitted;
                stopSiren();
                setViolationModal(null);
                if (shouldFinish) {
                  localStorage.removeItem(offlineStorageKey);
                  sessionStorage.removeItem(tokenStorageKey);
                  navigate(`/exam/result/${attemptId}`);
                } else if (!isMobileDevice && !document.fullscreenElement && document.documentElement.requestFullscreen) {
                  document.documentElement.requestFullscreen().catch(() => {});
                }
              }}
              className="w-full py-3 rounded-xl bg-[#DC2626] hover:bg-[#B91C1C] text-white font-bold text-sm transition cursor-pointer"
            >
              OK
            </button>
          </div>
        </div>
      )}

      {infoNotice && (
        <div className="bg-[#2563EB] text-white px-4 py-2 text-xs sm:text-sm font-semibold flex items-center justify-between">
          <span>{infoNotice}</span>
          <button type="button" onClick={() => setInfoNotice('')} className="underline text-xs font-bold">Tutup</button>
        </div>
      )}

      {/* Main Layout */}
      <main className="flex-1 max-w-7xl w-full mx-auto p-3 sm:p-6 grid lg:grid-cols-4 gap-5 items-start">
        {/* Question Area (Compact h-fit, no empty white void) */}
        <div className="lg:col-span-3 bg-white rounded-3xl border border-slate-200/80 shadow-[0_14px_34px_-16px_rgba(30,64,175,0.08)] p-5 sm:p-7 h-fit">
          {currentQ && (
            <div>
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
                <div className="mt-4">
                  <button
                    type="button"
                    onClick={() => setZoomImgUrl(resolveImg(currentQ.image_url))}
                    className="group relative block sm:inline-block w-full sm:w-auto max-w-full rounded-2xl border border-slate-200 overflow-hidden bg-[#F4F8FF]"
                  >
                    <img
                      src={resolveImg(currentQ.image_url)}
                      alt={`Gambar Soal ${currentQ.number}`}
                      className="w-full sm:w-auto max-w-full h-auto max-h-72 object-contain mx-auto"
                    />
                    <span className="absolute bottom-2 right-2 px-2.5 py-1 rounded-full bg-[#1E2030]/80 text-white text-[11px] font-bold flex items-center gap-1">
                      <ZoomIn className="w-3 h-3" /> Perbesar
                    </span>
                  </button>
                </div>
              )}

              <div className="mt-6 space-y-2.5">
                {currentQ.options.map((opt) => {
                  const selected = currentQ.selected_option === opt.option_label;
                  return (
                    <button
                      key={opt.option_label}
                      type="button"
                      onClick={() => selectOption(opt.option_label)}
                      className={`w-full text-left p-3.5 sm:p-4 rounded-2xl border transition-all flex items-start gap-3.5 ${
                        selected
                          ? 'border-[#2563EB] bg-[#EFF6FF] ring-2 ring-[#2563EB]/20'
                          : 'border-slate-200 bg-white hover:border-[#93C5FD] hover:bg-[#F8FAFF]'
                      }`}
                    >
                      <span className={`w-8 h-8 rounded-xl flex items-center justify-center font-extrabold text-xs sm:text-sm shrink-0 transition-colors ${
                        selected ? 'bg-[#2563EB] text-white' : 'bg-[#F4F8FF] text-[#1E2030] border border-slate-200'
                      }`}>
                        {opt.display_label}
                      </span>
                      <div className="flex-1 space-y-2 pt-0.5">
                        {opt.option_text && (
                          <div className={`text-[#1E2030] leading-relaxed ${fontSize === 'lg' ? 'text-base sm:text-lg' : 'text-sm sm:text-base'}`}>
                            <RichContent text={opt.option_text} inline />
                          </div>
                        )}
                        {opt.image_url && (
                          <img
                            src={resolveImg(opt.image_url)}
                            alt={`Opsi ${opt.display_label}`}
                            onClick={(e) => {
                              e.stopPropagation();
                              setZoomImgUrl(resolveImg(opt.image_url));
                            }}
                            className="max-h-36 object-contain rounded-xl border border-slate-200 bg-white p-1"
                          />
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Navigation Buttons */}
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
              {currentQ?.selected_option && (
                <button
                  type="button"
                  onClick={() => selectOption(null)}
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
                  currentQ?.is_doubtful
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
                disabled={submitting}
                onClick={() => setConfirmModalOpen(true)}
                className="min-h-[44px] px-5 rounded-full bg-[#15803D] hover:bg-[#166534] text-white text-xs sm:text-sm font-bold shadow-[0_8px_20px_-4px_rgba(21,128,61,0.55)] inline-flex items-center gap-1.5 transition-colors"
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

        {/* Desktop Sidebar */}
        <aside className="hidden lg:block bg-white rounded-3xl border border-slate-200/80 shadow-[0_14px_34px_-16px_rgba(30,64,175,0.08)] p-5 h-fit sticky top-32">
          <div className="flex items-center justify-between mb-3.5">
            <h3 className="font-extrabold text-sm text-[#1E2030]">Navigasi Soal</h3>
            <span className="text-xs font-bold font-telemetry text-[#2563EB]">{answeredCount}/{questions.length}</span>
          </div>
          {renderGrid(null)}
          <div className="mt-4 pt-3.5 border-t border-slate-100 flex items-center justify-between gap-2 text-[11px] font-semibold text-[#525866] whitespace-nowrap">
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
              <span className="font-telemetry">Kosong: {questions.length - answeredCount}</span>
            </span>
          </div>
        </aside>
      </main>

      {/* Mobile Navigation Drawer */}
      {mobileGridOpen && (
        <div className="fixed inset-0 bg-[#1E2030]/60 backdrop-blur-[1px] z-50 lg:hidden flex items-end">
          <div className="bg-white w-full rounded-t-3xl p-5 max-h-[80vh] overflow-y-auto space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-extrabold text-[#1E2030]">Navigasi Soal ({answeredCount}/{questions.length})</h3>
              <button
                type="button"
                onClick={() => setMobileGridOpen(false)}
                aria-label="Tutup navigasi soal"
                className="inline-flex items-center justify-center w-9 h-9 rounded-full bg-slate-100 text-[#525866]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            {renderGrid(() => setMobileGridOpen(false))}
            <div className="pt-3 border-t border-slate-100 grid grid-cols-3 gap-2 text-xs font-semibold text-[#525866]">
              <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full bg-[#16A34A]" /> Isi: {answeredCount}</span>
              <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full bg-[#FBBF24]" /> Ragu: {doubtfulCount}</span>
              <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full bg-slate-300" /> Kosong: {questions.length - answeredCount}</span>
            </div>
          </div>
        </div>
      )}

      {/* Custom Submit Confirmation Modal (prevents WINDOW_BLUR violation) */}
      {confirmModalOpen && (() => {
        const emptyCount = questions.length - answeredCount;
        const hasWarning = doubtfulCount > 0 || emptyCount > 0;
        let warningDetail = '';
        if (doubtfulCount > 0 && emptyCount > 0) {
          warningDetail = `Masih terdapat ${doubtfulCount} soal Ragu-Ragu dan ${emptyCount} soal Kosong. Silakan cek kembali sebelum mengumpulkan jawaban.`;
        } else if (doubtfulCount > 0) {
          warningDetail = `Masih terdapat ${doubtfulCount} soal bertanda Ragu-Ragu. Silakan cek kembali sebelum mengumpulkan jawaban.`;
        } else if (emptyCount > 0) {
          warningDetail = `Masih terdapat ${emptyCount} soal Kosong (belum dijawab). Silakan cek kembali sebelum mengumpulkan jawaban.`;
        }

        return (
          <div className="fixed inset-0 bg-[#1E2030]/70 backdrop-blur-[2px] z-50 flex items-center justify-center p-4" role="dialog" aria-modal="true">
            <div className="bg-white rounded-3xl max-w-md w-full p-6 space-y-5 shadow-[0_24px_60px_-18px_rgba(30,64,175,0.35)] border border-slate-200">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-wider text-[#2563EB]">Konfirmasi Pengumpulan</p>
                  <h3 className="text-lg font-extrabold text-[#1E2030] mt-0.5">
                    {hasWarning ? 'Kumpulkan Jawaban Ujian?' : 'Apakah Anda Yakin Ingin Mengumpulkan?'}
                  </h3>
                </div>
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => setConfirmModalOpen(false)}
                  aria-label="Tutup modal konfirmasi"
                  className="inline-flex items-center justify-center w-9 h-9 rounded-full bg-slate-100 text-[#525866] hover:bg-slate-200"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <p className="text-sm text-[#525866] leading-relaxed">
                {hasWarning
                  ? 'Setelah dikumpulkan, seluruh jawaban Anda akan langsung dikunci dan dinilai sesuai standar SKD CPNS.'
                  : `Seluruh ${questions.length} soal telah terjawab tanpa tanda ragu-ragu. Setelah dikumpulkan, seluruh jawaban Anda akan langsung dikunci dan dinilai sesuai standar SKD CPNS.`}
              </p>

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

              {hasWarning && (
                <div className="p-3.5 rounded-2xl bg-[#FEE2E2] border border-[#FECACA] text-[#B91C1C] text-xs font-semibold flex items-start gap-2.5 leading-relaxed">
                  <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                  <span>{warningDetail}</span>
                </div>
              )}

              <div className="grid grid-cols-2 gap-2.5 pt-1">
                {hasWarning ? (
                  <>
                    <button
                      type="button"
                      disabled={submitting}
                      onClick={() => setConfirmModalOpen(false)}
                      className="min-h-[44px] px-4 rounded-full bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs sm:text-sm font-bold shadow-[0_8px_20px_-4px_rgba(37,99,235,0.45)] transition-colors"
                    >
                      Cek Kembali
                    </button>
                    <button
                      type="button"
                      disabled={submitting}
                      onClick={() => handleSubmitExam(false)}
                      className="min-h-[44px] px-4 rounded-full border border-slate-200 bg-white text-[#525866] text-xs sm:text-sm font-bold hover:bg-slate-50 disabled:opacity-60 inline-flex items-center justify-center gap-1.5 transition-colors"
                    >
                      <Send className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>{submitting ? 'Memproses...' : 'Ya, Kumpulkan'}</span>
                    </button>
                  </>
                ) : (
                  <>
                    <button
                      type="button"
                      disabled={submitting}
                      onClick={() => setConfirmModalOpen(false)}
                      className="min-h-[44px] px-4 rounded-full border border-slate-200 bg-white text-xs sm:text-sm font-bold text-[#1E2030] hover:bg-slate-50 transition-colors"
                    >
                      Cek Kembali
                    </button>
                    <button
                      type="button"
                      disabled={submitting}
                      onClick={() => handleSubmitExam(false)}
                      className="min-h-[44px] px-4 rounded-full bg-[#15803D] text-white text-xs sm:text-sm font-bold hover:bg-[#166534] shadow-[0_8px_20px_-4px_rgba(21,128,61,0.45)] disabled:opacity-60 inline-flex items-center justify-center gap-1.5 transition-colors"
                    >
                      <Send className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>{submitting ? 'Memproses...' : 'Ya, Kumpulkan'}</span>
                    </button>
                  </>
                )}
              </div>
            </div>
          </div>
        );
      })()}

      {/* Image Zoom Modal */}
      {zoomImgUrl && (
        <div
          className="fixed inset-0 bg-[#1E2030]/80 z-50 flex items-center justify-center p-4"
          onClick={() => setZoomImgUrl(null)}
        >
          <div className="bg-white p-4 rounded-3xl max-w-3xl w-full" onClick={(e) => e.stopPropagation()}>
            <img src={zoomImgUrl} alt="Perbesar Gambar Soal" className="w-full max-h-[80vh] object-contain rounded-2xl" />
            <button
              type="button"
              onClick={() => setZoomImgUrl(null)}
              className="mt-3 w-full min-h-[44px] rounded-full bg-[#1E2030] text-white text-sm font-bold"
            >
              Tutup Gambar
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
