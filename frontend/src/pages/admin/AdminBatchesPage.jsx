import React, { useEffect, useState } from 'react';
import {
  LayoutDashboard, Users, Calendar, CreditCard, BookOpen,
  Activity, Settings, FileSpreadsheet, Check, X, Download, Upload, Plus, Pencil, Trash2, Eye, Trophy, Shield,
  Flag, Tag, PackageCheck, RefreshCw, Clock
} from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer } from 'recharts';
import DashboardLayout from '../../layouts/DashboardLayout';
import Badge from '../../components/Badge';
import Pagination from '../../components/Pagination';
import AuthProofImage from '../../components/AuthProofImage';
import api, { BASE_ORIGIN } from '../../services/api';
import { getSocket } from '../../services/socket';
import { formatRupiah, formatTimeShort } from '../../utils/formatters';
import { adminNav, downloadProtectedExcel } from './adminShared';

const defaultExamTypeConfigs = {
  CPNS_SKD: null,
  PPPK: [
    { code: 'TEKNIS', count: 90, passing_grade: 290 },
    { code: 'MANAJERIAL', count: 25, passing_grade: 130 },
    { code: 'SOSIOKULTURAL', count: 20, passing_grade: 130 },
    { code: 'WAWANCARA', count: 10, passing_grade: 24 },
  ],
  CPNS_SKB: [{ code: 'SKB', count: 100, passing_grade: 300 }],
};

const defaultFormationTracks = {
  CUMLAUDE: { twk: 0, tiu: 85, tkp: 0, min_total: 311 },
  DISABILITAS_PAPUA: { twk: 0, tiu: 60, tkp: 0, min_total: 286 },
};

export function AdminBatchesPage() {
  const [batches, setBatches] = useState([]);
  const [periods, setPeriods] = useState([]);
  const [selectedPeriodId, setSelectedPeriodId] = useState('');
  const [examDate, setExamDate] = useState(new Date().toISOString().slice(0, 10));
  const [periodForm, setPeriodForm] = useState(null);
  const [periodModal, setPeriodModal] = useState(null);
  const [batchModal, setBatchModal] = useState(null);
  const [randomizeDailyDummy, setRandomizeDailyDummy] = useState(true);

  // Batch Participants & Reschedule modal
  const [participantsModal, setParticipantsModal] = useState(null);
  const [rescheduleTargets, setRescheduleTargets] = useState({});

  // Package Curation & Item Analysis modal
  const [packageModal, setPackageModal] = useState(null);
  const [replacePicker, setReplacePicker] = useState(null);

  // Voucher Promo Manager modal
  const [voucherModalOpen, setVoucherModalOpen] = useState(false);
  const [vouchers, setVouchers] = useState([]);
  const [voucherForm, setVoucherForm] = useState({
    code: '',
    description: '',
    discount_type: 'FIXED',
    discount_value: 5000,
    max_uses: '',
    min_purchase: 0,
    valid_until: '',
  });

  const load = async () => {
    const [bRes, pRes] = await Promise.all([api.get('/admin/batches'), api.get('/admin/periods')]);
    setBatches(bRes.data.data || []);
    const pList = pRes.data.data || [];
    setPeriods(pList);
    if (pList.length > 0) {
      const active = pList.find((p) => p.id === selectedPeriodId) || pList[0];
      setSelectedPeriodId(active.id);
      setPeriodForm({
        ...active,
        formation_tracks_json: active.formation_tracks_json || defaultFormationTracks,
      });
    }
  };
  useEffect(() => { load(); }, []);

  const handleSelectPeriod = (id) => {
    setSelectedPeriodId(id);
    const p = periods.find((x) => x.id === id);
    if (p) {
      setPeriodForm({
        ...p,
        formation_tracks_json: p.formation_tracks_json || defaultFormationTracks,
      });
    }
  };

  const handleSavePeriod = async (e) => {
    e.preventDefault();
    if (!periodForm) return;
    await api.put(`/admin/periods/${periodForm.id}`, {
      name: periodForm.name,
      year: Number(periodForm.year),
      start_date: periodForm.start_date,
      end_date: periodForm.end_date,
      price: Number(periodForm.price),
      is_free: Boolean(periodForm.is_free),
      is_active: Boolean(periodForm.is_active),
      exam_type: periodForm.exam_type || 'CPNS_SKD',
      category_configs_json:
        periodForm.exam_type === 'CPNS_SKD'
          ? null
          : periodForm.category_configs_json || defaultExamTypeConfigs[periodForm.exam_type],
      twk_count: Number(periodForm.twk_count),
      tiu_count: Number(periodForm.tiu_count),
      tkp_count: Number(periodForm.tkp_count),
      duration_minutes: Number(periodForm.duration_minutes),
      passing_grade_twk: Number(periodForm.passing_grade_twk),
      passing_grade_tiu: Number(periodForm.passing_grade_tiu),
      passing_grade_tkp: Number(periodForm.passing_grade_tkp),
      ranking_method: periodForm.ranking_method,
      formation_tracks_json: periodForm.formation_tracks_json,
    });
    alert('Konfigurasi periode, format SKD & jalur formasi berhasil diperbarui.');
    load();
  };

  const handleCreatePeriod = async (e) => {
    e.preventDefault();
    try {
      await api.post('/admin/periods', {
        ...periodModal,
        year: Number(periodModal.year),
        price: Number(periodModal.price),
        exam_type: periodModal.exam_type || 'CPNS_SKD',
        category_configs_json: defaultExamTypeConfigs[periodModal.exam_type || 'CPNS_SKD'],
        twk_count: 30,
        tiu_count: 35,
        tkp_count: 45,
        duration_minutes: 100,
        passing_grade_twk: 65,
        passing_grade_tiu: 80,
        passing_grade_tkp: 166,
        formation_tracks_json: defaultFormationTracks,
      });
      setPeriodModal(null);
      load();
    } catch (err) {
      alert(err.response?.data?.message || 'Gagal membuat periode.');
    }
  };

  const handleGenerate = async () => {
    const activePeriodId = selectedPeriodId || periods[0]?.id;
    if (!activePeriodId) return alert('Belum ada periode aktif.');
    try {
      const res = await api.post('/admin/batches/generate-daily', {
        period_id: activePeriodId,
        exam_date: examDate,
        count: 7,
        randomize_dummy: randomizeDailyDummy,
      });
      alert(res.data.message);
      load();
    } catch (err) {
      alert(err.response?.data?.message || 'Gagal generate batch.');
    }
  };

  const handleSaveBatch = async (e) => {
    e.preventDefault();
    if (!batchModal) return;
    let effectiveDuration = Number(batchModal.duration_minutes);
    if (batchModal.schedule_mode !== 'FLEXIBLE' && batchModal.start_time && batchModal.end_time) {
      const [sh, sm] = batchModal.start_time.split(':').map(Number);
      const [eh, em] = batchModal.end_time.split(':').map(Number);
      const diffMins = eh * 60 + em - (sh * 60 + sm);
      if (!Number.isFinite(diffMins) || diffMins < 1) {
        alert('Jam selesai harus lebih besar dari jam mulai.');
        return;
      }
      if (diffMins < effectiveDuration) {
        effectiveDuration = diffMins;
      }
    }
    try {
      const parsedRules = (batchModal.rules_text || '')
        .split(/\r?\n/)
        .map((r) => r.trim())
        .filter(Boolean);
      if (batchModal.mode === 'create') {
        await api.post('/admin/batches', {
          period_id: selectedPeriodId || periods[0]?.id,
          name: batchModal.name,
          batch_number: Number(batchModal.batch_number),
          exam_date: batchModal.exam_date,
          start_time: batchModal.start_time.length === 5 ? `${batchModal.start_time}:00` : batchModal.start_time,
          end_time: batchModal.end_time.length === 5 ? `${batchModal.end_time}:00` : batchModal.end_time,
          duration_minutes: effectiveDuration,
          max_participants: Number(batchModal.max_participants),
          dummy_seats: Number(batchModal.dummy_seats || 0),
          is_free: Boolean(batchModal.is_free),
          schedule_mode: batchModal.schedule_mode || 'FIXED',
          access_code: batchModal.access_code?.trim() || undefined,
          rules_mode: batchModal.rules_mode || 'AUTO',
          rules_json: batchModal.rules_mode === 'MANUAL' ? parsedRules : undefined,
        });
      } else {
        await api.put(`/admin/batches/${batchModal.id}`, {
          name: batchModal.name,
          exam_date: batchModal.exam_date,
          start_time: batchModal.start_time.length === 5 ? `${batchModal.start_time}:00` : batchModal.start_time,
          end_time: batchModal.end_time.length === 5 ? `${batchModal.end_time}:00` : batchModal.end_time,
          duration_minutes: effectiveDuration,
          max_participants: Number(batchModal.max_participants),
          dummy_seats: Number(batchModal.dummy_seats || 0),
          is_free: Boolean(batchModal.is_free),
          schedule_mode: batchModal.schedule_mode || 'FIXED',
          access_code: batchModal.access_code?.trim() || undefined,
          rules_mode: batchModal.rules_mode || 'AUTO',
          rules_json: batchModal.rules_mode === 'MANUAL' ? parsedRules : undefined,
          registration_status: batchModal.registration_status,
          exam_status: batchModal.exam_status,
        });
      }
      setBatchModal(null);
      load();
    } catch (err) {
      alert(err.response?.data?.message || 'Gagal menyimpan batch.');
    }
  };

  const handleDeleteBatch = async (b) => {
    if (!window.confirm(`Hapus ${b.name} (${b.exam_date})?`)) return;
    await api.delete(`/admin/batches/${b.id}`);
    load();
  };

  const openParticipantsModal = async (b) => {
    const res = await api.get(`/admin/batches/${b.id}/participants`);
    setParticipantsModal(res.data.data);
  };

  const handleReschedule = async (regId) => {
    const targetBatchId = rescheduleTargets[regId];
    if (!targetBatchId) return alert('Pilih batch tujuan terlebih dahulu.');
    try {
      const res = await api.post(`/admin/registrations/${regId}/reschedule`, { target_batch_id: targetBatchId });
      alert(res.data.message);
      openParticipantsModal(participantsModal.batch);
      load();
    } catch (err) {
      alert(err.response?.data?.message || 'Gagal memindahkan jadwal peserta.');
    }
  };

  const openPackageModal = async (b) => {
    try {
      const res = await api.get(`/admin/batches/${b.id}/package`);
      setPackageModal({ batch: b, catFilter: 'ALL', ...res.data.data });
    } catch (err) {
      alert(err.response?.data?.message || 'Gagal memuat paket soal.');
    }
  };

  const openReplacePicker = async (pqSlot) => {
    const res = await api.get(`/admin/questions?category=${pqSlot.category_code}&limit=40`);
    setReplacePicker({ slot: pqSlot, candidates: res.data.data?.items || [], search: '' });
  };

  const handleReplaceQuestion = async (newQuestionId) => {
    try {
      const res = await api.put(`/admin/batches/${packageModal.batch.id}/package/replace`, {
        package_question_id: replacePicker.slot.id,
        new_question_id: newQuestionId,
      });
      setReplacePicker(null);
      alert(res.data.message);
      openPackageModal(packageModal.batch);
    } catch (err) {
      alert(err.response?.data?.message || 'Gagal mengganti soal.');
    }
  };

  const openVoucherModal = async () => {
    setVoucherModalOpen(true);
    const res = await api.get('/admin/vouchers');
    setVouchers(res.data.data || []);
  };

  const handleCreateVoucher = async (e) => {
    e.preventDefault();
    try {
      await api.post('/admin/vouchers', voucherForm);
      setVoucherForm({ code: '', description: '', discount_type: 'FIXED', discount_value: 5000, max_uses: '', min_purchase: 0, valid_until: '' });
      const res = await api.get('/admin/vouchers');
      setVouchers(res.data.data || []);
    } catch (err) {
      alert(err.response?.data?.message || 'Gagal membuat voucher.');
    }
  };

  const handleToggleVoucher = async (v) => {
    await api.put(`/admin/vouchers/${v.id}`, { is_active: !v.is_active });
    const res = await api.get('/admin/vouchers');
    setVouchers(res.data.data || []);
  };

  const handleDeleteVoucher = async (v) => {
    if (!window.confirm(`Hapus voucher ${v.code}?`)) return;
    await api.delete(`/admin/vouchers/${v.id}`);
    const res = await api.get('/admin/vouchers');
    setVouchers(res.data.data || []);
  };

  return (
    <DashboardLayout title="Manajemen Jadwal, Periode & Paket" navItems={adminNav}>
      <div className="space-y-5">
        <div className="bg-white p-4 sm:p-5 rounded-2xl border border-slate-200 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="date"
              value={examDate}
              onChange={(e) => setExamDate(e.target.value)}
              className="min-h-[40px] px-3 rounded-xl border border-slate-200 text-xs sm:text-sm font-telemetry outline-none focus:border-[#2563EB]"
            />
            <button
              type="button"
              onClick={handleGenerate}
              className="min-h-[40px] px-4 rounded-full bg-[#2563EB] text-white text-xs sm:text-sm font-bold hover:bg-[#1D4ED8] transition-colors"
            >
              + Generate 7 Batch Harian
            </button>
            <label className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#525866] cursor-pointer select-none px-2">
              <input
                type="checkbox"
                checked={randomizeDailyDummy}
                onChange={(e) => setRandomizeDailyDummy(e.target.checked)}
              />
              <span>Dummy acak</span>
            </label>
            <button
              type="button"
              onClick={() => {
                const usedNums = new Set(
                  batches.filter((b) => b.exam_date === examDate).map((b) => Number(b.batch_number))
                );
                const nextNum = [1, 2, 3, 4, 5, 6, 7].find((n) => !usedNums.has(n)) || 1;
                setBatchModal({
                  mode: 'create',
                  name: `Batch ${nextNum}`,
                  batch_number: nextNum,
                  exam_date: examDate,
                  start_time: '07:00',
                  end_time: '08:40',
                  duration_minutes: 100,
                  max_participants: 100,
                  dummy_seats: 0,
                  real_registered_count: 0,
                  is_free: false,
                  schedule_mode: 'FIXED',
                  access_code: '',
                  rules_mode: 'AUTO',
                  rules_text: '',
                });
              }}
              className="min-h-[40px] px-4 rounded-full bg-[#1E2030] text-white text-xs sm:text-sm font-bold hover:bg-slate-800 inline-flex items-center gap-1.5 transition-colors"
            >
              <Plus className="w-4 h-4" /> Tambah Batch
            </button>
            <button
              type="button"
              onClick={openVoucherModal}
              className="min-h-[40px] px-4 rounded-full bg-[#FEF9C3] text-[#854D0E] border border-[#FDE047] text-xs sm:text-sm font-bold hover:bg-[#FEF08A] inline-flex items-center gap-1.5 transition-colors"
            >
              <Tag className="w-3.5 h-3.5" /> Kelola Voucher
            </button>
          </div>
          {selectedPeriodId && (
            <button
              type="button"
              onClick={() => downloadProtectedExcel(`/admin/export/period-ranking/${selectedPeriodId}`, 'ranking_periode.xlsx')}
              className="min-h-[40px] inline-flex items-center gap-1.5 px-4 rounded-full bg-[#ECFDF5] text-[#15803D] border border-[#A7F3D0] text-xs font-bold hover:bg-[#D1FAE5] transition-colors"
            >
              <FileSpreadsheet className="w-4 h-4" /> Export Ranking Periode
            </button>
          )}
        </div>

        {periodForm && (
          <form onSubmit={handleSavePeriod} className="bg-white p-5 sm:p-6 rounded-2xl border border-slate-200 space-y-5">
            <div className="flex items-center justify-between flex-wrap gap-3 border-b border-slate-100 pb-4">
              <div className="flex items-center gap-2.5 flex-wrap">
                <h3 className="font-extrabold text-[#1E2030] text-sm">Periode & Pengaturan Harga Paket:</h3>
                <select
                  value={selectedPeriodId}
                  onChange={(e) => handleSelectPeriod(e.target.value)}
                  className="min-h-[38px] px-3 rounded-xl border border-slate-200 text-xs font-bold text-[#1E2030] bg-[#F8FAFC] outline-none focus:border-[#2563EB]"
                >
                  {periods.map((p) => (
                    <option key={p.id} value={p.id}>{p.name} ({p.is_active ? 'Aktif' : 'Arsip'})</option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() => setPeriodModal({
                    name: 'Tryout SKD CPNS Gelombang Baru',
                    year: 2026,
                    start_date: examDate,
                    end_date: examDate,
                    price: 25000,
                    is_free: false,
                    is_active: true,
                  })}
                  className="min-h-[36px] px-3.5 rounded-full bg-[#EFF6FF] text-[#1D4ED8] border border-[#DBEAFE] text-xs font-bold hover:bg-[#DBEAFE]/70 transition-colors"
                >
                  + Periode Baru
                </button>
              </div>
              <button
                type="submit"
                className="min-h-[38px] px-5 rounded-full bg-[#2563EB] text-white text-xs font-bold hover:bg-[#1D4ED8] transition-colors"
              >
                Simpan Konfigurasi Periode
              </button>
            </div>

            <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3.5 text-xs">
              <div className="lg:col-span-2">
                <label className="block font-bold text-[#1E2030] mb-1.5">Nama Periode / Paket</label>
                <input
                  value={periodForm.name}
                  onChange={(e) => setPeriodForm({ ...periodForm, name: e.target.value })}
                  className="w-full min-h-[40px] px-3 rounded-xl border border-slate-200 text-sm outline-none focus:border-[#2563EB]"
                />
              </div>
              <div>
                <label className="block font-bold text-[#1E2030] mb-1.5">Jenis Ujian CASN</label>
                <select
                  value={periodForm.exam_type || 'CPNS_SKD'}
                  onChange={(e) => setPeriodForm({
                    ...periodForm,
                    exam_type: e.target.value,
                    category_configs_json: defaultExamTypeConfigs[e.target.value],
                  })}
                  className="w-full min-h-[40px] px-3 rounded-xl border border-slate-200 text-sm bg-white outline-none focus:border-[#2563EB]"
                >
                  <option value="CPNS_SKD">CPNS SKD</option>
                  <option value="PPPK">PPPK</option>
                  <option value="CPNS_SKB">CPNS SKB</option>
                </select>
              </div>
              <div>
                <label className="block font-bold text-[#1D4ED8] mb-1.5">Harga Paket (Rp)</label>
                <input
                  type="number"
                  value={periodForm.price}
                  onChange={(e) => setPeriodForm({ ...periodForm, price: e.target.value })}
                  className="w-full min-h-[40px] px-3 rounded-xl border border-[#93C5FD] bg-[#F4F8FF] font-telemetry font-bold text-sm text-[#1E2030] outline-none focus:border-[#2563EB]"
                />
              </div>
            </div>

            <div className="grid grid-cols-3 sm:grid-cols-6 gap-3 text-xs">
              <div>
                <label className="block font-semibold text-[#525866] mb-1">Soal TWK</label>
                <input type="number" value={periodForm.twk_count} onChange={(e) => setPeriodForm({ ...periodForm, twk_count: e.target.value })} className="w-full min-h-[38px] px-3 rounded-xl border border-slate-200 font-telemetry" />
              </div>
              <div>
                <label className="block font-semibold text-[#525866] mb-1">Soal TIU</label>
                <input type="number" value={periodForm.tiu_count} onChange={(e) => setPeriodForm({ ...periodForm, tiu_count: e.target.value })} className="w-full min-h-[38px] px-3 rounded-xl border border-slate-200 font-telemetry" />
              </div>
              <div>
                <label className="block font-semibold text-[#525866] mb-1">Soal TKP</label>
                <input type="number" value={periodForm.tkp_count} onChange={(e) => setPeriodForm({ ...periodForm, tkp_count: e.target.value })} className="w-full min-h-[38px] px-3 rounded-xl border border-slate-200 font-telemetry" />
              </div>
              <div>
                <label className="block font-semibold text-[#525866] mb-1">PG TWK</label>
                <input type="number" value={periodForm.passing_grade_twk} onChange={(e) => setPeriodForm({ ...periodForm, passing_grade_twk: e.target.value })} className="w-full min-h-[38px] px-3 rounded-xl border border-slate-200 font-telemetry" />
              </div>
              <div>
                <label className="block font-semibold text-[#525866] mb-1">PG TIU</label>
                <input type="number" value={periodForm.passing_grade_tiu} onChange={(e) => setPeriodForm({ ...periodForm, passing_grade_tiu: e.target.value })} className="w-full min-h-[38px] px-3 rounded-xl border border-slate-200 font-telemetry" />
              </div>
              <div>
                <label className="block font-semibold text-[#525866] mb-1">PG TKP</label>
                <input type="number" value={periodForm.passing_grade_tkp} onChange={(e) => setPeriodForm({ ...periodForm, passing_grade_tkp: e.target.value })} className="w-full min-h-[38px] px-3 rounded-xl border border-slate-200 font-telemetry" />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100 text-xs">
              <div className="flex flex-wrap items-center gap-4">
                <label className="flex items-center gap-1.5 font-semibold text-slate-700 cursor-pointer">
                  <input type="checkbox" checked={Boolean(periodForm.is_free)} onChange={(e) => setPeriodForm({ ...periodForm, is_free: e.target.checked })} />
                  Mode Tryout Gratis (Auto-Approve Tanpa Bayar)
                </label>
                <label className="flex items-center gap-1.5 font-semibold text-slate-700 cursor-pointer">
                  <input type="checkbox" checked={Boolean(periodForm.is_active)} onChange={(e) => setPeriodForm({ ...periodForm, is_active: e.target.checked })} />
                  Periode Aktif
                </label>
              </div>
              <div className="flex flex-wrap items-center gap-3 text-slate-600">
                <span>
                  Cumlaude TIU ≥{' '}
                  <input
                    type="number"
                    className="w-14 px-1.5 py-0.5 border rounded text-center"
                    value={periodForm.formation_tracks_json?.CUMLAUDE?.tiu ?? 85}
                    onChange={(e) => setPeriodForm({
                      ...periodForm,
                      formation_tracks_json: {
                        ...periodForm.formation_tracks_json,
                        CUMLAUDE: { ...(periodForm.formation_tracks_json?.CUMLAUDE || defaultFormationTracks.CUMLAUDE), tiu: Number(e.target.value) },
                      },
                    })}
                  />
                  {' / Total ≥ '}
                  <input
                    type="number"
                    className="w-16 px-1.5 py-0.5 border rounded text-center"
                    value={periodForm.formation_tracks_json?.CUMLAUDE?.min_total ?? 311}
                    onChange={(e) => setPeriodForm({
                      ...periodForm,
                      formation_tracks_json: {
                        ...periodForm.formation_tracks_json,
                        CUMLAUDE: { ...(periodForm.formation_tracks_json?.CUMLAUDE || defaultFormationTracks.CUMLAUDE), min_total: Number(e.target.value) },
                      },
                    })}
                  />
                </span>
                <span>
                  Disabilitas/Papua TIU ≥{' '}
                  <input
                    type="number"
                    className="w-14 px-1.5 py-0.5 border rounded text-center"
                    value={periodForm.formation_tracks_json?.DISABILITAS_PAPUA?.tiu ?? 60}
                    onChange={(e) => setPeriodForm({
                      ...periodForm,
                      formation_tracks_json: {
                        ...periodForm.formation_tracks_json,
                        DISABILITAS_PAPUA: { ...(periodForm.formation_tracks_json?.DISABILITAS_PAPUA || defaultFormationTracks.DISABILITAS_PAPUA), tiu: Number(e.target.value) },
                      },
                    })}
                  />
                  {' / Total ≥ '}
                  <input
                    type="number"
                    className="w-16 px-1.5 py-0.5 border rounded text-center"
                    value={periodForm.formation_tracks_json?.DISABILITAS_PAPUA?.min_total ?? 286}
                    onChange={(e) => setPeriodForm({
                      ...periodForm,
                      formation_tracks_json: {
                        ...periodForm.formation_tracks_json,
                        DISABILITAS_PAPUA: { ...(periodForm.formation_tracks_json?.DISABILITAS_PAPUA || defaultFormationTracks.DISABILITAS_PAPUA), min_total: Number(e.target.value) },
                      },
                    })}
                  />
                </span>
              </div>
            </div>
          </form>
        )}

        <div className="bg-white rounded-2xl border border-slate-200 overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-[#F8FAFC] text-xs font-bold text-[#525866] border-b border-slate-200">
              <tr>
                <th className="py-3.5 px-4">Batch</th>
                <th className="py-3.5 px-4">Tanggal & Jam</th>
                <th className="py-3.5 px-4">Harga</th>
                <th className="py-3.5 px-4 text-center">Kuota</th>
                <th className="py-3.5 px-4">Pendaftaran</th>
                <th className="py-3.5 px-4">Status Ujian</th>
                <th className="py-3.5 px-4 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {batches.map((b) => {
                const isFree = Boolean(b.is_free || b.period?.is_free);
                const batchPrice = b.price ?? b.period?.price ?? 25000;
                const regLabel = b.registration_status === 'OPEN' ? 'Buka' : b.registration_status === 'FULL' ? 'Penuh' : 'Tutup';
                const examLabel =
                  b.exam_status === 'ONGOING'
                    ? 'Berlangsung'
                    : b.exam_status === 'COMPLETED'
                    ? 'Selesai'
                    : b.exam_status === 'CANCELLED'
                    ? 'Dibatalkan'
                    : 'Terjadwal';
                return (
                  <tr key={b.id} className="hover:bg-[#F8FAFC]/60 transition-colors">
                    <td className="py-3.5 px-4 font-bold text-[#1E2030]">
                      <span>{b.name}</span>
                      {isFree && <span className="ml-1.5 text-[10px] px-2 py-0.5 rounded-full bg-[#ECFDF5] text-[#15803D] border border-[#A7F3D0] font-bold">GRATIS</span>}
                      {b.schedule_mode === 'FLEXIBLE' && <span className="ml-1.5 text-[10px] px-2 py-0.5 rounded-full bg-[#EFF6FF] text-[#1D4ED8] border border-[#DBEAFE] font-bold">FLEKSIBEL</span>}
                    </td>
                    <td className="py-3.5 px-4 text-xs font-telemetry text-[#525866] whitespace-nowrap">
                      {b.exam_date} · {formatTimeShort(b.start_time)}–{formatTimeShort(b.end_time)}
                    </td>
                    <td className="py-3.5 px-4 text-xs font-telemetry font-bold text-[#1E2030] whitespace-nowrap">
                      {isFree ? 'Gratis' : formatRupiah(batchPrice)}
                    </td>
                    <td className="py-3.5 px-4 text-center font-telemetry text-xs text-[#1E2030]">
                      <div>{b.registered_count}/{b.max_participants}</div>
                      {Number(b.dummy_seats || 0) > 0 && (
                        <div className="text-[10px] text-[#525866] mt-0.5">
                          {b.real_registered_count ?? 0} Real · {b.dummy_seats} Dummy
                        </div>
                      )}
                    </td>
                    <td className="py-3.5 px-4">
                      <span className={`inline-block px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${
                        b.registration_status === 'OPEN'
                          ? 'bg-[#ECFDF5] text-[#15803D] border-[#A7F3D0]'
                          : 'bg-[#FEE2E2] text-[#B91C1C] border-[#FECACA]'
                      }`}>
                        {regLabel}
                      </span>
                    </td>
                    <td className="py-3.5 px-4">
                      <span className={`inline-block px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${
                        b.exam_status === 'ONGOING'
                          ? 'bg-[#ECFDF5] text-[#15803D] border-[#A7F3D0]'
                          : b.exam_status === 'COMPLETED'
                          ? 'bg-slate-100 text-[#525866] border-slate-200'
                          : 'bg-[#EFF6FF] text-[#1D4ED8] border-[#DBEAFE]'
                      }`}>
                        {examLabel}
                      </span>
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="flex items-center justify-end gap-1.5 whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => openParticipantsModal(b)}
                          className="px-2.5 py-1 rounded-full bg-[#EFF6FF] text-[#1D4ED8] border border-[#DBEAFE] text-xs font-bold inline-flex items-center gap-1 hover:bg-[#DBEAFE]/70"
                        >
                          <Users className="w-3.5 h-3.5" /> Peserta
                        </button>
                        <button
                          type="button"
                          onClick={() => openPackageModal(b)}
                          className="px-2.5 py-1 rounded-full bg-white text-[#1E2030] border border-slate-200 text-xs font-bold inline-flex items-center gap-1 hover:bg-slate-50"
                        >
                          <PackageCheck className="w-3.5 h-3.5" /> Soal
                        </button>
                        <button
                          type="button"
                          onClick={() => downloadProtectedExcel(`/admin/export/batch-ranking/${b.id}`, `ranking_${b.name}_${b.exam_date}.xlsx`)}
                          className="px-2.5 py-1 rounded-full bg-[#ECFDF5] text-[#15803D] border border-[#A7F3D0] text-xs font-bold hover:bg-[#D1FAE5]"
                        >
                          Excel
                        </button>
                        <button
                          type="button"
                          onClick={() => setBatchModal({
                            mode: 'edit',
                            ...b,
                            start_time: formatTimeShort(b.start_time),
                            end_time: formatTimeShort(b.end_time),
                            dummy_seats: Number(b.dummy_seats || 0),
                            real_registered_count: Number(b.real_registered_count || 0),
                            access_code: b.access_code || '',
                            rules_mode: Array.isArray(b.rules_json) && b.rules_json.length > 0 ? 'MANUAL' : 'AUTO',
                            rules_text: Array.isArray(b.rules_json) ? b.rules_json.join('\n') : '',
                          })}
                          className="p-1.5 rounded-full bg-slate-100 text-[#1E2030] hover:bg-slate-200"
                          title="Edit Batch"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteBatch(b)}
                          className="p-1.5 rounded-full bg-[#FEE2E2] text-[#B91C1C] hover:bg-[#FECACA]"
                          title="Hapus Batch"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {periodModal && (
          <div className="fixed inset-0 bg-slate-900/60 z-50 flex items-center justify-center p-4">
            <form onSubmit={handleCreatePeriod} className="bg-white rounded-2xl p-6 max-w-md w-full space-y-3">
              <h3 className="font-bold text-lg">Tambah Periode Tryout Baru</h3>
              <div className="space-y-2.5 text-sm">
                <div>
                  <label className="block text-xs text-slate-500 mb-1">Nama Periode</label>
                  <input required value={periodModal.name} onChange={(e) => setPeriodModal({ ...periodModal, name: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-300" />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs text-slate-500 mb-1">Tanggal Mulai</label>
                    <input type="date" required value={periodModal.start_date} onChange={(e) => setPeriodModal({ ...periodModal, start_date: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-300" />
                  </div>
                  <div>
                    <label className="block text-xs text-slate-500 mb-1">Tanggal Selesai</label>
                    <input type="date" required value={periodModal.end_date} onChange={(e) => setPeriodModal({ ...periodModal, end_date: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-300" />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs text-slate-500 mb-1">Harga Dasar (Rp)</label>
                    <input type="number" required value={periodModal.price} onChange={(e) => setPeriodModal({ ...periodModal, price: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-300" />
                  </div>
                  <div>
                    <label className="block text-xs text-slate-500 mb-1">Tahun</label>
                    <input type="number" required value={periodModal.year} onChange={(e) => setPeriodModal({ ...periodModal, year: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-300" />
                  </div>
                </div>
                <div>
                  <label className="block text-xs text-slate-500 mb-1">Jenis Seleksi</label>
                  <select value={periodModal.exam_type || 'CPNS_SKD'} onChange={(e) => setPeriodModal({ ...periodModal, exam_type: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-300">
                    <option value="CPNS_SKD">CPNS SKD (TWK, TIU, TKP)</option>
                    <option value="PPPK">PPPK (Teknis, Manajerial, Sosiokultural, Wawancara)</option>
                    <option value="CPNS_SKB">CPNS SKB (Kompetensi Bidang)</option>
                  </select>
                </div>
                <label className="flex items-center gap-2 text-xs font-semibold text-slate-700 pt-1">
                  <input type="checkbox" checked={Boolean(periodModal.is_free)} onChange={(e) => setPeriodModal({ ...periodModal, is_free: e.target.checked })} />
                  Periode Gratis (Tryout Demo / Promo)
                </label>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setPeriodModal(null)} className="px-4 py-2 rounded-lg border text-sm">Batal</button>
                <button type="submit" className="px-4 py-2 rounded-lg bg-blue-600 text-white text-sm font-bold">Buat Periode</button>
              </div>
            </form>
          </div>
        )}

        {batchModal && (
          <div className="fixed inset-0 bg-slate-900/60 z-50 flex items-center justify-center p-4">
            <form onSubmit={handleSaveBatch} className="bg-white rounded-2xl p-6 max-w-md w-full space-y-3">
              <h3 className="font-bold text-lg">{batchModal.mode === 'create' ? 'Tambah Batch Baru' : 'Edit Batch'}</h3>
              <div className="grid grid-cols-2 gap-3 text-sm">
                <div className="col-span-2">
                  <label className="block text-xs text-slate-500 mb-1">Nama Batch</label>
                  <input required value={batchModal.name} onChange={(e) => setBatchModal({ ...batchModal, name: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-300" />
                </div>
                <div>
                  <label className="block text-xs text-slate-500 mb-1">Tanggal</label>
                  <input type="date" required value={batchModal.exam_date} onChange={(e) => setBatchModal({ ...batchModal, exam_date: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-300" />
                </div>
                <div>
                  <label className="block text-xs text-slate-500 mb-1">Batch Ke- (1..7)</label>
                  <input type="number" min="1" max="7" value={batchModal.batch_number} onChange={(e) => setBatchModal({ ...batchModal, batch_number: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-300" />
                </div>
                <div>
                  <label className="block text-xs text-slate-500 mb-1">Jam Mulai</label>
                  <input
                    type="time"
                    required
                    value={batchModal.start_time}
                    onChange={(e) => {
                      const nextStart = e.target.value;
                      const mins = Number(batchModal.duration_minutes) || 0;
                      let nextEnd = batchModal.end_time;
                      if (nextStart && mins > 0) {
                        const [hh, mm] = nextStart.split(':').map(Number);
                        const totalM = (hh * 60 + mm + mins) % (24 * 60);
                        nextEnd = `${String(Math.floor(totalM / 60)).padStart(2, '0')}:${String(totalM % 60).padStart(2, '0')}`;
                      }
                      setBatchModal({ ...batchModal, start_time: nextStart, end_time: nextEnd });
                    }}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300"
                  />
                </div>
                <div>
                  <label className="block text-xs text-slate-500 mb-1">Jam Selesai</label>
                  <input
                    type="time"
                    required
                    value={batchModal.end_time}
                    onChange={(e) => {
                      const nextEnd = e.target.value;
                      let nextDuration = batchModal.duration_minutes;
                      if (batchModal.start_time && nextEnd) {
                        const [sh, sm] = batchModal.start_time.split(':').map(Number);
                        const [eh, em] = nextEnd.split(':').map(Number);
                        const diff = eh * 60 + em - (sh * 60 + sm);
                        if (Number.isFinite(diff) && diff >= 1) {
                          nextDuration = diff;
                        }
                      }
                      setBatchModal({ ...batchModal, end_time: nextEnd, duration_minutes: nextDuration });
                    }}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300"
                  />
                </div>
                <div>
                  <label className="block text-xs text-slate-500 mb-1">Durasi (Menit)</label>
                  <input
                    type="number"
                    min="1"
                    required
                    value={batchModal.duration_minutes}
                    onChange={(e) => {
                      const nextDur = e.target.value;
                      const mins = Number(nextDur) || 0;
                      let nextEnd = batchModal.end_time;
                      if (batchModal.start_time && mins > 0) {
                        const [hh, mm] = batchModal.start_time.split(':').map(Number);
                        const totalM = (hh * 60 + mm + mins) % (24 * 60);
                        nextEnd = `${String(Math.floor(totalM / 60)).padStart(2, '0')}:${String(totalM % 60).padStart(2, '0')}`;
                      }
                      setBatchModal({ ...batchModal, duration_minutes: nextDur, end_time: nextEnd });
                    }}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300"
                  />
                </div>
                <div>
                  <label className="block text-xs text-slate-500 mb-1">Kuota Maks (≤100)</label>
                  <input type="number" max="100" required value={batchModal.max_participants} onChange={(e) => setBatchModal({ ...batchModal, max_participants: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-300" />
                </div>
                {(() => {
                  const maxP = Math.min(100, Math.max(1, Number(batchModal.max_participants) || 100));
                  const realCnt = Number(batchModal.real_registered_count || 0);
                  const maxDummyAllowed = Math.max(0, maxP - realCnt);
                  const currentDummy = Math.max(0, Math.min(maxDummyAllowed, Number(batchModal.dummy_seats || 0)));
                  const remainingShown = Math.max(0, maxP - realCnt - currentDummy);
                  return (
                    <div className="col-span-2 p-3 rounded-xl bg-[#F8FAFC] border border-slate-200 space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <label htmlFor="batch-dummy-seats" className="block text-xs font-bold text-[#1E2030]">
                          Kursi Dummy Awal (0–{maxDummyAllowed})
                        </label>
                        <button
                          type="button"
                          onClick={() => {
                            if (maxDummyAllowed <= 0) return;
                            const lo = Math.min(maxDummyAllowed, Math.max(15, Math.floor(maxDummyAllowed * 0.35)));
                            const hi = Math.min(maxDummyAllowed, Math.max(lo, Math.floor(maxDummyAllowed * 0.85)));
                            const picked = Math.floor(Math.random() * (hi - lo + 1)) + lo;
                            setBatchModal({ ...batchModal, dummy_seats: picked });
                          }}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#EFF6FF] text-[#1D4ED8] border border-[#BFDBFE] text-[11px] font-bold hover:bg-[#DBEAFE]"
                        >
                          <RefreshCw className="w-3 h-3" />
                          <span>Random</span>
                        </button>
                      </div>
                      <input
                        id="batch-dummy-seats"
                        type="number"
                        min="0"
                        max={maxDummyAllowed}
                        value={batchModal.dummy_seats ?? 0}
                        onChange={(e) => setBatchModal({ ...batchModal, dummy_seats: e.target.value })}
                        className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white font-telemetry"
                      />
                      <p className="text-[11px] text-[#525866] font-telemetry">
                        Tampil ke peserta: <strong>Sisa {remainingShown} kursi</strong> ({realCnt} real + {currentDummy} dummy dari {maxP}). Saat TO berjalan, leaderboard otomatis terisi {maxP}.
                      </p>
                    </div>
                  );
                })()}
                <div className="col-span-2 grid grid-cols-2 gap-3 items-center">
                  <label className="flex items-center gap-2 text-xs font-semibold text-slate-700">
                    <input type="checkbox" checked={Boolean(batchModal.is_free)} onChange={(e) => setBatchModal({ ...batchModal, is_free: e.target.checked })} />
                    Batch Gratis (Auto-Approve)
                  </label>
                  <div>
                    <label className="block text-xs text-slate-500 mb-1">Mode Jadwal</label>
                    <select value={batchModal.schedule_mode || 'FIXED'} onChange={(e) => setBatchModal({ ...batchModal, schedule_mode: e.target.value })} className="w-full px-3 py-1.5 rounded-lg border border-slate-300 text-xs">
                      <option value="FIXED">FIXED (Sesuai Jam Sesi)</option>
                      <option value="FLEXIBLE">FLEXIBLE (Kerjakan Kapan Saja)</option>
                    </select>
                  </div>
                </div>
                <div className="col-span-2">
                  <label className="block text-xs text-slate-500 mb-1">Token / Kode Akses Batch (Kosongkan untuk Auto-Generate)</label>
                  <input
                    value={batchModal.access_code || ''}
                    onChange={(e) => setBatchModal({ ...batchModal, access_code: e.target.value.toUpperCase() })}
                    placeholder="Otomatis misal BC-XXXXXX"
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 font-mono text-xs uppercase"
                  />
                </div>
                <div className="col-span-2 space-y-1.5">
                  <div className="flex items-center justify-between">
                    <label className="text-xs text-slate-500">Rules / Tata Tertib Ujian</label>
                    <div className="inline-flex rounded-lg bg-slate-100 p-0.5 text-[11px] font-semibold">
                      <button
                        type="button"
                        onClick={() => setBatchModal({ ...batchModal, rules_mode: 'AUTO' })}
                        className={`px-2.5 py-1 rounded-md ${batchModal.rules_mode !== 'MANUAL' ? 'bg-blue-600 text-white' : 'text-slate-600'}`}
                      >
                        Otomatis
                      </button>
                      <button
                        type="button"
                        onClick={() => setBatchModal({ ...batchModal, rules_mode: 'MANUAL' })}
                        className={`px-2.5 py-1 rounded-md ${batchModal.rules_mode === 'MANUAL' ? 'bg-blue-600 text-white' : 'text-slate-600'}`}
                      >
                        Manual
                      </button>
                    </div>
                  </div>
                  {batchModal.rules_mode === 'MANUAL' ? (
                    <textarea
                      rows={3}
                      value={batchModal.rules_text || ''}
                      onChange={(e) => setBatchModal({ ...batchModal, rules_text: e.target.value })}
                      placeholder="Tulis 1 aturan per baris..."
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs"
                    />
                  ) : (
                    <p className="text-[11px] text-slate-500 bg-slate-50 border border-slate-200 rounded-lg px-3 py-2">
                      Menggunakan template tata tertib standar ujian CAT secara otomatis.
                    </p>
                  )}
                </div>
                {batchModal.mode === 'edit' && (
                  <>
                    <div>
                      <label className="block text-xs text-slate-500 mb-1">Status Pendaftaran</label>
                      <select value={batchModal.registration_status} onChange={(e) => setBatchModal({ ...batchModal, registration_status: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-300">
                        <option value="OPEN">OPEN</option>
                        <option value="FULL">FULL</option>
                        <option value="CLOSED">CLOSED</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs text-slate-500 mb-1">Status Ujian</label>
                      <select value={batchModal.exam_status} onChange={(e) => setBatchModal({ ...batchModal, exam_status: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-300">
                        <option value="SCHEDULED">SCHEDULED</option>
                        <option value="ONGOING">ONGOING</option>
                        <option value="COMPLETED">COMPLETED</option>
                        <option value="CANCELLED">CANCELLED</option>
                      </select>
                    </div>
                  </>
                )}
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setBatchModal(null)} className="px-4 py-2 rounded-lg border text-sm">Batal</button>
                <button type="submit" className="px-4 py-2 rounded-lg bg-blue-600 text-white text-sm font-bold">Simpan</button>
              </div>
            </form>
          </div>
        )}

        {participantsModal && (
          <div className="fixed inset-0 bg-slate-900/60 z-50 flex items-center justify-center p-4 overflow-y-auto">
            <div className="bg-white rounded-2xl p-6 max-w-4xl w-full space-y-4 my-8">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="font-bold text-lg text-slate-900">Daftar Peserta — {participantsModal.batch.name}</h3>
                  <p className="text-xs text-slate-500">{participantsModal.batch.exam_date} • Total terdaftar: {participantsModal.participants.length}</p>
                </div>
                <button onClick={() => setParticipantsModal(null)} className="text-xs font-semibold text-slate-500 hover:underline">Tutup</button>
              </div>

              <div className="max-h-[440px] overflow-y-auto border border-slate-200 rounded-xl">
                <table className="w-full text-xs text-left">
                  <thead className="bg-slate-50 text-slate-600 border-b border-slate-200 sticky top-0">
                    <tr>
                      <th className="p-3">Peserta</th>
                      <th className="p-3">Formasi</th>
                      <th className="p-3">Pembayaran</th>
                      <th className="p-3">Ujian / Skor</th>
                      <th className="p-3">Reschedule Batch</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {participantsModal.participants.length === 0 ? (
                      <tr><td colSpan="5" className="p-6 text-center text-slate-500">Belum ada peserta pada batch ini.</td></tr>
                    ) : participantsModal.participants.map((r) => (
                      <tr key={r.id}>
                        <td className="p-3">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <p className="font-bold text-slate-900">{r.user?.full_name}</p>
                            {r.is_dummy && (
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800 border border-amber-200">
                                DUMMY
                              </span>
                            )}
                          </div>
                          <p className="text-slate-500">{r.user?.email} • {r.registration_code}</p>
                        </td>
                        <td className="p-3"><Badge variant="blue">{r.formation_track || 'UMUM'}</Badge></td>
                        <td className="p-3">
                          {r.is_dummy ? (
                            <span className="text-[11px] text-slate-400">Simulasi Kuota</span>
                          ) : (
                            <>
                              <Badge variant={r.status === 'APPROVED' ? 'green' : r.status === 'RESERVED' ? 'yellow' : 'red'}>{r.status}</Badge>
                              {r.payment && <span className="block text-[11px] text-slate-500 mt-0.5">{formatRupiah(r.payment.total_amount)}</span>}
                            </>
                          )}
                        </td>
                        <td className="p-3">
                          {r.attempt ? (
                            <span>{r.attempt.status} {r.attempt.result ? `(Skor ${r.attempt.result.total_score})` : ''}</span>
                          ) : (
                            <span className="text-slate-400">Belum mulai</span>
                          )}
                        </td>
                        <td className="p-3">
                          {r.is_dummy ? (
                            <span className="text-slate-400">-</span>
                          ) : !r.attempt ? (
                            <div className="flex items-center gap-1.5">
                              <select
                                value={rescheduleTargets[r.id] || ''}
                                onChange={(e) => setRescheduleTargets((prev) => ({ ...prev, [r.id]: e.target.value }))}
                                className="px-2 py-1 border rounded text-xs max-w-[160px]"
                              >
                                <option value="">-- Pilih Batch --</option>
                                {batches
                                  .filter((tb) => tb.id !== participantsModal.batch.id && !['COMPLETED', 'CANCELLED'].includes(tb.exam_status))
                                  .map((tb) => (
                                    <option key={tb.id} value={tb.id}>{tb.name} ({tb.exam_date})</option>
                                  ))}
                              </select>
                              <button
                                type="button"
                                onClick={() => handleReschedule(r.id)}
                                className="px-2.5 py-1 rounded bg-slate-900 text-white text-xs font-semibold"
                              >
                                Pindah
                              </button>
                            </div>
                          ) : (
                            <span className="text-slate-400">Sudah mulai ujian</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {packageModal && (
          <div className="fixed inset-0 bg-slate-900/60 z-50 flex items-center justify-center p-4 overflow-y-auto">
            <div className="bg-white rounded-2xl p-6 max-w-4xl w-full space-y-4 my-8">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="font-bold text-lg text-slate-900">Kurasi Paket Soal — {packageModal.batch.name}</h3>
                  <p className="text-xs text-slate-500">
                    Kode Paket: {packageModal.package.package_code} • Total {packageModal.questions.length} Soal • Analisis butir real-time
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  {['ALL', 'TWK', 'TIU', 'TKP'].map((c) => (
                    <button
                      key={c}
                      onClick={() => setPackageModal((m) => ({ ...m, catFilter: c }))}
                      className={`px-3 py-1 rounded-lg text-xs font-bold ${packageModal.catFilter === c ? 'bg-blue-600 text-white' : 'bg-slate-100 text-slate-700'}`}
                    >
                      {c}
                    </button>
                  ))}
                  <button onClick={() => setPackageModal(null)} className="text-xs font-semibold text-slate-500 hover:underline ml-2">Tutup</button>
                </div>
              </div>

              {packageModal.startedAttemptsCount > 0 && (
                <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-800">
                  Sudah ada {packageModal.startedAttemptsCount} peserta memulai ujian pada batch ini. Paket dikunci untuk menjaga keadilan.
                </div>
              )}

              <div className="max-h-[430px] overflow-y-auto border border-slate-200 rounded-xl divide-y divide-slate-100">
                {packageModal.questions
                  .filter((q) => packageModal.catFilter === 'ALL' || q.category_code === packageModal.catFilter)
                  .map((q) => (
                    <div key={q.id} className="p-3.5 flex flex-wrap items-center justify-between gap-3 text-xs">
                      <div className="flex-1 min-w-[260px]">
                        <div className="flex items-center gap-2 mb-1">
                          <span className="font-bold text-blue-700">#{q.question_order} {q.category_code}</span>
                          <span className="text-slate-500">• {q.subcategory_name}</span>
                          <Badge>{q.difficulty}</Badge>
                          {q.analytics?.correct_rate !== null && (
                            <span className="px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 font-semibold">
                              Poin Penuh: {q.analytics.correct_rate}% ({q.analytics.attempts} jawab)
                            </span>
                          )}
                        </div>
                        <p className="text-slate-800 line-clamp-2">{q.question_text}</p>
                      </div>
                      {packageModal.startedAttemptsCount === 0 && (
                        <button
                          type="button"
                          onClick={() => openReplacePicker(q)}
                          className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white font-semibold hover:bg-slate-50 shrink-0"
                        >
                          Ganti Soal
                        </button>
                      )}
                    </div>
                  ))}
              </div>
            </div>
          </div>
        )}

        {replacePicker && (
          <div className="fixed inset-0 bg-slate-900/70 z-50 flex items-center justify-center p-4">
            <div className="bg-white rounded-2xl p-6 max-w-2xl w-full space-y-3">
              <div className="flex items-center justify-between">
                <h4 className="font-bold text-slate-900">Ganti Soal #{replacePicker.slot.question_order} ({replacePicker.slot.category_code})</h4>
                <button onClick={() => setReplacePicker(null)} className="text-xs text-slate-500">Batal</button>
              </div>
              <input
                type="text"
                value={replacePicker.search}
                onChange={(e) => setReplacePicker((r) => ({ ...r, search: e.target.value }))}
                placeholder="Cari teks soal pengganti..."
                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
              />
              <div className="max-h-80 overflow-y-auto divide-y divide-slate-100 border rounded-xl">
                {replacePicker.candidates
                  .filter((c) => !replacePicker.search || c.question_text.toLowerCase().includes(replacePicker.search.toLowerCase()))
                  .map((c) => (
                    <div key={c.id} className="p-3 flex items-center justify-between gap-3 text-xs">
                      <div className="flex-1">
                        <span className="font-semibold text-blue-700">{c.subcategory?.name || '-'} ({c.difficulty})</span>
                        <p className="text-slate-800 line-clamp-2 mt-0.5">{c.question_text}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleReplaceQuestion(c.id)}
                        className="px-3 py-1.5 rounded-lg bg-blue-600 text-white font-bold shrink-0"
                      >
                        Pilih
                      </button>
                    </div>
                  ))}
              </div>
            </div>
          </div>
        )}

        {voucherModalOpen && (
          <div className="fixed inset-0 bg-slate-900/60 z-50 flex items-center justify-center p-4 overflow-y-auto">
            <div className="bg-white rounded-2xl p-6 max-w-2xl w-full space-y-4 my-8">
              <div className="flex items-center justify-between">
                <h3 className="font-bold text-lg text-slate-900">Kelola Voucher & Kode Promo</h3>
                <button onClick={() => setVoucherModalOpen(false)} className="text-xs text-slate-500 hover:underline">Tutup</button>
              </div>

              <form onSubmit={handleCreateVoucher} className="p-4 rounded-xl bg-slate-50 border border-slate-200 grid sm:grid-cols-3 gap-2.5 text-xs">
                <input required placeholder="KODE (misal CASN50)" value={voucherForm.code} onChange={(e) => setVoucherForm({ ...voucherForm, code: e.target.value.toUpperCase() })} className="px-3 py-2 rounded-lg border bg-white uppercase font-mono" />
                <select value={voucherForm.discount_type} onChange={(e) => setVoucherForm({ ...voucherForm, discount_type: e.target.value })} className="px-3 py-2 rounded-lg border bg-white">
                  <option value="FIXED">Potongan Nominal (Rp)</option>
                  <option value="PERCENT">Diskon Persen (%)</option>
                </select>
                <input required type="number" min="1" placeholder="Nilai diskon" value={voucherForm.discount_value} onChange={(e) => setVoucherForm({ ...voucherForm, discount_value: e.target.value })} className="px-3 py-2 rounded-lg border bg-white" />
                <input placeholder="Deskripsi singkat" value={voucherForm.description} onChange={(e) => setVoucherForm({ ...voucherForm, description: e.target.value })} className="px-3 py-2 rounded-lg border bg-white" />
                <input type="number" min="1" placeholder="Maks kuota (opsional)" value={voucherForm.max_uses} onChange={(e) => setVoucherForm({ ...voucherForm, max_uses: e.target.value })} className="px-3 py-2 rounded-lg border bg-white" />
                <div className="flex gap-2">
                  <input type="date" value={voucherForm.valid_until} onChange={(e) => setVoucherForm({ ...voucherForm, valid_until: e.target.value })} className="flex-1 px-2 py-2 rounded-lg border bg-white" title="Berlaku hingga" />
                  <button type="submit" className="px-3 py-2 rounded-lg bg-blue-600 text-white font-bold">Buat</button>
                </div>
              </form>

              <div className="max-h-72 overflow-y-auto divide-y divide-slate-100 border rounded-xl text-xs">
                {vouchers.length === 0 ? (
                  <p className="p-6 text-center text-slate-500">Belum ada voucher promo.</p>
                ) : vouchers.map((v) => (
                  <div key={v.id} className="p-3 flex items-center justify-between gap-2">
                    <div>
                      <p className="font-bold font-mono text-sm text-blue-700">{v.code}</p>
                      <p className="text-slate-600">
                        {v.discount_type === 'PERCENT' ? `${v.discount_value}%` : formatRupiah(v.discount_value)} • Dipakai: {v.used_count}{v.max_uses ? `/${v.max_uses}` : ''}
                        {v.valid_until ? ` • Exp: ${v.valid_until}` : ''}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleToggleVoucher(v)}
                        className={`px-2.5 py-1 rounded font-semibold ${v.is_active ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-500'}`}
                      >
                        {v.is_active ? 'Aktif' : 'Nonaktif'}
                      </button>
                      <button type="button" onClick={() => handleDeleteVoucher(v)} className="p-1.5 rounded bg-rose-50 text-rose-700">
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    </DashboardLayout>
  );
}

export default AdminBatchesPage;

