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
    const [bRes, pRes] = await Promise.all([api.get('/batches'), api.get('/admin/periods')]);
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
      });
      alert(res.data.message);
      load();
    } catch (err) {
      alert(err.response?.data?.message || 'Gagal generate batch.');
    }
  };

  const handleSaveBatch = async (e) => {
    e.preventDefault();
    try {
      if (batchModal.mode === 'create') {
        await api.post('/admin/batches', {
          period_id: selectedPeriodId || periods[0]?.id,
          name: batchModal.name,
          batch_number: Number(batchModal.batch_number),
          exam_date: batchModal.exam_date,
          start_time: batchModal.start_time.length === 5 ? `${batchModal.start_time}:00` : batchModal.start_time,
          end_time: batchModal.end_time.length === 5 ? `${batchModal.end_time}:00` : batchModal.end_time,
          duration_minutes: Number(batchModal.duration_minutes),
          max_participants: Number(batchModal.max_participants),
          is_free: Boolean(batchModal.is_free),
          schedule_mode: batchModal.schedule_mode || 'FIXED',
        });
      } else {
        await api.put(`/admin/batches/${batchModal.id}`, {
          name: batchModal.name,
          exam_date: batchModal.exam_date,
          start_time: batchModal.start_time.length === 5 ? `${batchModal.start_time}:00` : batchModal.start_time,
          end_time: batchModal.end_time.length === 5 ? `${batchModal.end_time}:00` : batchModal.end_time,
          duration_minutes: Number(batchModal.duration_minutes),
          max_participants: Number(batchModal.max_participants),
          is_free: Boolean(batchModal.is_free),
          schedule_mode: batchModal.schedule_mode || 'FIXED',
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
        <div className="bg-white p-4 rounded-xl border border-slate-200 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <input type="date" value={examDate} onChange={(e) => setExamDate(e.target.value)} className="px-3 py-2 rounded-lg border border-slate-300 text-sm" />
            <button onClick={handleGenerate} className="px-4 py-2 rounded-lg bg-blue-600 text-white text-sm font-bold hover:bg-blue-700">
              + Generate 7 Batch Harian
            </button>
            <button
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
                  is_free: false,
                  schedule_mode: 'FIXED',
                });
              }}
              className="px-4 py-2 rounded-lg bg-slate-900 text-white text-sm font-bold hover:bg-slate-800 flex items-center gap-1"
            >
              <Plus className="w-4 h-4" /> Tambah Batch
            </button>
            <button
              onClick={openVoucherModal}
              className="px-4 py-2 rounded-lg bg-amber-500 text-white text-sm font-bold hover:bg-amber-600 flex items-center gap-1.5"
            >
              <Tag className="w-4 h-4" /> Kelola Voucher Promo
            </button>
          </div>
          {selectedPeriodId && (
            <button
              onClick={() => downloadProtectedExcel(`/admin/export/period-ranking/${selectedPeriodId}`, 'ranking_periode.xlsx')}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-600 text-white text-xs font-bold"
            >
              <FileSpreadsheet className="w-4 h-4" /> Export Ranking Periode
            </button>
          )}
        </div>

        {periodForm && (
          <form onSubmit={handleSavePeriod} className="bg-white p-5 rounded-2xl border border-slate-200 space-y-4">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="font-bold text-slate-900 text-sm">Periode & Konfigurasi SKD:</h3>
                <select
                  value={selectedPeriodId}
                  onChange={(e) => handleSelectPeriod(e.target.value)}
                  className="px-3 py-1.5 rounded-lg border border-slate-300 text-xs font-semibold"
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
                  className="px-2.5 py-1.5 rounded-lg bg-slate-100 text-slate-800 text-xs font-bold hover:bg-slate-200"
                >
                  + Periode Baru
                </button>
              </div>
              <button type="submit" className="px-4 py-1.5 rounded-lg bg-slate-900 text-white text-xs font-bold hover:bg-slate-800">
                Simpan Konfigurasi Periode
              </button>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-10 gap-3 text-xs">
              <div className="col-span-2">
                <label className="block text-slate-500 mb-1">Nama Periode</label>
                <input value={periodForm.name} onChange={(e) => setPeriodForm({ ...periodForm, name: e.target.value })} className="w-full px-2.5 py-1.5 rounded border border-slate-300" />
              </div>
              <div>
                <label className="block text-slate-500 mb-1">Jenis Ujian CASN</label>
                <select
                  value={periodForm.exam_type || 'CPNS_SKD'}
                  onChange={(e) => setPeriodForm({
                    ...periodForm,
                    exam_type: e.target.value,
                    category_configs_json: defaultExamTypeConfigs[e.target.value],
                  })}
                  className="w-full px-2 py-1.5 rounded border border-slate-300"
                >
                  <option value="CPNS_SKD">CPNS SKD</option>
                  <option value="PPPK">PPPK</option>
                  <option value="CPNS_SKB">CPNS SKB</option>
                </select>
              </div>
              <div>
                <label className="block text-slate-500 mb-1">Harga (Rp)</label>
                <input type="number" value={periodForm.price} onChange={(e) => setPeriodForm({ ...periodForm, price: e.target.value })} className="w-full px-2.5 py-1.5 rounded border border-slate-300" />
              </div>
              <div>
                <label className="block text-slate-500 mb-1">TWK</label>
                <input type="number" value={periodForm.twk_count} onChange={(e) => setPeriodForm({ ...periodForm, twk_count: e.target.value })} className="w-full px-2.5 py-1.5 rounded border border-slate-300" />
              </div>
              <div>
                <label className="block text-slate-500 mb-1">TIU</label>
                <input type="number" value={periodForm.tiu_count} onChange={(e) => setPeriodForm({ ...periodForm, tiu_count: e.target.value })} className="w-full px-2.5 py-1.5 rounded border border-slate-300" />
              </div>
              <div>
                <label className="block text-slate-500 mb-1">TKP</label>
                <input type="number" value={periodForm.tkp_count} onChange={(e) => setPeriodForm({ ...periodForm, tkp_count: e.target.value })} className="w-full px-2.5 py-1.5 rounded border border-slate-300" />
              </div>
              <div>
                <label className="block text-slate-500 mb-1">PG TWK</label>
                <input type="number" value={periodForm.passing_grade_twk} onChange={(e) => setPeriodForm({ ...periodForm, passing_grade_twk: e.target.value })} className="w-full px-2.5 py-1.5 rounded border border-slate-300" />
              </div>
              <div>
                <label className="block text-slate-500 mb-1">PG TIU</label>
                <input type="number" value={periodForm.passing_grade_tiu} onChange={(e) => setPeriodForm({ ...periodForm, passing_grade_tiu: e.target.value })} className="w-full px-2.5 py-1.5 rounded border border-slate-300" />
              </div>
              <div>
                <label className="block text-slate-500 mb-1">PG TKP</label>
                <input type="number" value={periodForm.passing_grade_tkp} onChange={(e) => setPeriodForm({ ...periodForm, passing_grade_tkp: e.target.value })} className="w-full px-2.5 py-1.5 rounded border border-slate-300" />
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
            <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
              <tr>
                <th className="p-4">Batch</th>
                <th className="p-4">Tanggal & Jam</th>
                <th className="p-4">Kuota</th>
                <th className="p-4">Pendaftaran</th>
                <th className="p-4">Status Ujian</th>
                <th className="p-4">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {batches.map((b) => (
                <tr key={b.id}>
                  <td className="p-4 font-bold">
                    {b.name}
                    {(b.is_free || b.period?.is_free) && <span className="ml-1.5 text-[10px] px-1.5 py-0.5 rounded bg-blue-50 text-blue-700 font-bold">GRATIS</span>}
                    {b.schedule_mode === 'FLEXIBLE' && <span className="ml-1.5 text-[10px] px-1.5 py-0.5 rounded bg-purple-50 text-purple-700 font-bold">FLEKSIBEL</span>}
                  </td>
                  <td className="p-4 text-xs">{b.exam_date} • {formatTimeShort(b.start_time)}–{formatTimeShort(b.end_time)}</td>
                  <td className="p-4">{b.registered_count} / {b.max_participants}</td>
                  <td className="p-4"><Badge variant={b.registration_status === 'OPEN' ? 'green' : 'red'}>{b.registration_status}</Badge></td>
                  <td className="p-4"><Badge variant={b.exam_status === 'ONGOING' ? 'green' : 'blue'}>{b.exam_status}</Badge></td>
                  <td className="p-4 flex gap-1.5 flex-wrap">
                    <button
                      onClick={() => openParticipantsModal(b)}
                      className="px-2.5 py-1 rounded-lg bg-blue-50 text-blue-700 border border-blue-200 text-xs font-semibold flex items-center gap-1"
                    >
                      <Users className="w-3.5 h-3.5" /> Peserta
                    </button>
                    <button
                      onClick={() => openPackageModal(b)}
                      className="px-2.5 py-1 rounded-lg bg-indigo-50 text-indigo-700 border border-indigo-200 text-xs font-semibold flex items-center gap-1"
                    >
                      <PackageCheck className="w-3.5 h-3.5" /> Paket Soal
                    </button>
                    <button
                      onClick={() => setBatchModal({ mode: 'edit', ...b, start_time: formatTimeShort(b.start_time), end_time: formatTimeShort(b.end_time) })}
                      className="p-1.5 rounded-lg bg-slate-100 text-slate-700 hover:bg-slate-200"
                      title="Edit Batch"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() => handleDeleteBatch(b)}
                      className="p-1.5 rounded-lg bg-rose-50 text-rose-700 hover:bg-rose-100"
                      title="Hapus Batch"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() => downloadProtectedExcel(`/admin/export/batch-ranking/${b.id}`, `ranking_${b.name}_${b.exam_date}.xlsx`)}
                      className="px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-700 border border-emerald-200 text-xs font-semibold"
                    >
                      Excel Ranking
                    </button>
                  </td>
                </tr>
              ))}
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
                  <input type="time" required value={batchModal.start_time} onChange={(e) => setBatchModal({ ...batchModal, start_time: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-300" />
                </div>
                <div>
                  <label className="block text-xs text-slate-500 mb-1">Jam Selesai</label>
                  <input type="time" required value={batchModal.end_time} onChange={(e) => setBatchModal({ ...batchModal, end_time: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-300" />
                </div>
                <div>
                  <label className="block text-xs text-slate-500 mb-1">Durasi (Menit)</label>
                  <input type="number" required value={batchModal.duration_minutes} onChange={(e) => setBatchModal({ ...batchModal, duration_minutes: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-300" />
                </div>
                <div>
                  <label className="block text-xs text-slate-500 mb-1">Kuota Maks (≤100)</label>
                  <input type="number" max="100" required value={batchModal.max_participants} onChange={(e) => setBatchModal({ ...batchModal, max_participants: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-300" />
                </div>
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
                          <p className="font-bold text-slate-900">{r.user?.full_name}</p>
                          <p className="text-slate-500">{r.user?.email} • {r.registration_code}</p>
                        </td>
                        <td className="p-3"><Badge variant="blue">{r.formation_track || 'UMUM'}</Badge></td>
                        <td className="p-3">
                          <Badge variant={r.status === 'APPROVED' ? 'green' : r.status === 'RESERVED' ? 'yellow' : 'red'}>{r.status}</Badge>
                          {r.payment && <span className="block text-[11px] text-slate-500 mt-0.5">{formatRupiah(r.payment.total_amount)}</span>}
                        </td>
                        <td className="p-3">
                          {r.attempt ? (
                            <span>{r.attempt.status} {r.attempt.result ? `(Skor ${r.attempt.result.total_score})` : ''}</span>
                          ) : (
                            <span className="text-slate-400">Belum mulai</span>
                          )}
                        </td>
                        <td className="p-3">
                          {!r.attempt ? (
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

