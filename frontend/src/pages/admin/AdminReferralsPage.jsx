import React, { useEffect, useState } from 'react';
import {
  Share2,
  Plus,
  Copy,
  Check,
  Eye,
  EyeOff,
  Pencil,
  Trash2,
  X,
  RefreshCw,
} from 'lucide-react';
import DashboardLayout from '../../layouts/DashboardLayout';
import Badge from '../../components/Badge';
import Pagination from '../../components/Pagination';
import api from '../../services/api';
import { formatRupiah } from '../../utils/formatters';
import { adminNav } from './adminShared';

const STATUS_TABS = [
  { key: '', label: 'Semua' },
  { key: 'PENDING', label: 'Menunggu Bayar' },
  { key: 'WAITING_VERIFICATION', label: 'Menunggu Verifikasi' },
  { key: 'PAID', label: 'Lunas (PAID)' },
  { key: 'REJECTED', label: 'Ditolak' },
  { key: 'EXPIRED', label: 'Kedaluwarsa' },
];

function getStatusBadgeVariant(status) {
  if (status === 'PAID') return 'green';
  if (status === 'WAITING_VERIFICATION') return 'blue';
  if (status === 'PENDING') return 'yellow';
  return 'red';
}

export default function AdminReferralsPage() {
  const [referrals, setReferrals] = useState([]);
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState(null);
  const [copiedId, setCopiedId] = useState(null);
  const [copiedReportId, setCopiedReportId] = useState(null);
  const [copiedPromoId, setCopiedPromoId] = useState(null);

  // Privacy visibility toggles (hidden as *** by default)
  const [showAllAmounts, setShowAllAmounts] = useState(false);
  const [revealedIds, setRevealedIds] = useState({});
  const [detailReveal, setDetailReveal] = useState(false);

  // Create / Edit modal
  const [formModal, setFormModal] = useState(null);
  const [savingForm, setSavingForm] = useState(false);

  // Detail transactions modal with per-status filter
  const [detailRef, setDetailRef] = useState(null);
  const [detailData, setDetailData] = useState({
    counts: { total: 0, PENDING: 0, WAITING_VERIFICATION: 0, PAID: 0, REJECTED: 0, EXPIRED: 0, REFUNDED: 0 },
    paid_revenue: 0,
    estimated_commission: 0,
    items: [],
    total: 0,
    totalPages: 1,
  });
  const [detailStatus, setDetailStatus] = useState('');
  const [detailSearch, setDetailSearch] = useState('');
  const [detailPage, setDetailPage] = useState(1);
  const [loadingDetail, setLoadingDetail] = useState(false);

  const loadReferrals = async () => {
    setLoading(true);
    try {
      const res = await api.get('/admin/referrals');
      setReferrals(res.data.data || []);
    } catch {
      setFeedback({ type: 'error', text: 'Gagal memuat daftar kode referal.' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadReferrals();
  }, []);

  const loadDetailPayments = async (refObj, status = detailStatus, search = detailSearch, page = detailPage) => {
    if (!refObj) return;
    setLoadingDetail(true);
    try {
      const params = new URLSearchParams({ page: String(page), limit: '15' });
      if (status) params.set('status', status);
      if (search.trim()) params.set('search', search.trim());
      const res = await api.get(`/admin/referrals/${refObj.id}/payments?${params.toString()}`);
      setDetailData(res.data.data || {});
    } catch {
      setFeedback({ type: 'error', text: 'Gagal memuat daftar pembayaran referal.' });
    } finally {
      setLoadingDetail(false);
    }
  };

  useEffect(() => {
    if (detailRef) {
      loadDetailPayments(detailRef, detailStatus, detailSearch, detailPage);
    }
  }, [detailRef, detailStatus, detailSearch, detailPage]);

  const openDetail = (refObj) => {
    setDetailStatus('');
    setDetailSearch('');
    setDetailPage(1);
    setDetailReveal(false);
    setDetailRef(refObj);
  };

  const isRowRevealed = (id) => (revealedIds[id] !== undefined ? revealedIds[id] : showAllAmounts);

  const toggleRowReveal = (id) => {
    setRevealedIds((prev) => ({
      ...prev,
      [id]: !(prev[id] !== undefined ? prev[id] : showAllAmounts),
    }));
  };

  const toggleAllAmounts = () => {
    const next = !showAllAmounts;
    setShowAllAmounts(next);
    setRevealedIds({});
  };

  const maskRupiah = (amount, revealed) => (revealed ? formatRupiah(amount || 0) : 'Rp ***');

  const handleCopyLink = async (refObj) => {
    const origin = window.location.origin;
    const link = `${origin}/?ref=${refObj.code}`;
    try {
      await navigator.clipboard.writeText(link);
      setCopiedId(refObj.id);
      setTimeout(() => setCopiedId((cur) => (cur === refObj.id ? null : cur)), 2000);
    } catch {
      setFeedback({ type: 'info', text: `Salin link manual: ${link}` });
    }
  };

  const handleCopyReportLink = async (refObj) => {
    if (!refObj.report_token) return;
    const origin = window.location.origin;
    const link = `${origin}/referral-report/${refObj.code}?key=${refObj.report_token}`;
    try {
      await navigator.clipboard.writeText(link);
      setCopiedReportId(refObj.id);
      setTimeout(() => setCopiedReportId((cur) => (cur === refObj.id ? null : cur)), 2000);
    } catch {
      setFeedback({ type: 'info', text: `Salin link laporan manual: ${link}` });
    }
  };

  const handleCopyPromoMessage = async (refObj) => {
    const link = `${window.location.origin}/?ref=${refObj.code}`;
    const promoText = [
      'Buat teman-teman yang lagi persiapan CPNS 2026, yuk ikut Tryout Akbar SKD di Bintang CASN.',
      '',
      'Simulasi CAT 110 soal lengkap dengan pembahasan, ranking nasional, dan bisa pilih jam ujian sendiri (tanggal 10-20 Desember).',
      '',
      'Daftar langsung lewat link di bawah ini:',
      link,
    ].join('\n');
    try {
      await navigator.clipboard.writeText(promoText);
      setCopiedPromoId(refObj.id);
      setTimeout(() => setCopiedPromoId((cur) => (cur === refObj.id ? null : cur)), 2000);
    } catch {
      setFeedback({ type: 'info', text: `Salin pesan promosi manual:\n${promoText}` });
    }
  };

  const handleSaveForm = async (e) => {
    e.preventDefault();
    if (!formModal) return;
    setSavingForm(true);
    setFeedback(null);
    try {
      const payload = {
        code: String(formModal.code || '').trim().toUpperCase().replace(/[^A-Z0-9_-]/g, ''),
        owner_name: String(formModal.owner_name || '').trim(),
        commission_percent: formModal.commission_percent === '' ? 0 : Number(formModal.commission_percent),
        description: String(formModal.description || '').trim() || null,
        is_active: Boolean(formModal.is_active),
      };
      if (formModal.mode === 'create') {
        await api.post('/admin/referrals', payload);
        setFeedback({ type: 'success', text: `Kode referal ${payload.code} berhasil dibuat.` });
      } else {
        await api.put(`/admin/referrals/${formModal.id}`, payload);
        setFeedback({ type: 'success', text: `Kode referal ${payload.code} berhasil diperbarui.` });
      }
      setFormModal(null);
      await loadReferrals();
    } catch (err) {
      setFeedback({ type: 'error', text: err.response?.data?.message || 'Gagal menyimpan kode referal.' });
    } finally {
      setSavingForm(false);
    }
  };

  const handleDeleteReferral = async (refObj) => {
    if (!window.confirm(`Hapus kode referal ${refObj.code}? Link lama dengan kode ini tidak lagi aktif.`)) return;
    try {
      await api.delete(`/admin/referrals/${refObj.id}`);
      setFeedback({ type: 'success', text: `Kode referal ${refObj.code} dihapus.` });
      if (detailRef?.id === refObj.id) setDetailRef(null);
      await loadReferrals();
    } catch (err) {
      setFeedback({ type: 'error', text: err.response?.data?.message || 'Gagal menghapus kode referal.' });
    }
  };

  const getTabCount = (counts, key) => {
    if (!counts) return 0;
    if (!key) return counts.total || 0;
    return counts[key] || 0;
  };

  return (
    <DashboardLayout title="Referal & Sumber Link" navItems={adminNav}>
      <div className="space-y-5">
        {feedback && (
          <div
            className={`p-3.5 rounded-2xl border text-sm font-medium flex items-center justify-between gap-2 ${
              feedback.type === 'success'
                ? 'bg-[#ECFDF5] border-[#A7F3D0] text-[#15803D]'
                : feedback.type === 'error'
                  ? 'bg-[#FEE2E2] border-[#FECACA] text-[#B91C1C]'
                  : 'bg-[#EFF6FF] border-[#DBEAFE] text-[#1D4ED8]'
            }`}
          >
            <span>{feedback.text}</span>
            <button type="button" onClick={() => setFeedback(null)} className="text-xs font-bold underline">
              Tutup
            </button>
          </div>
        )}

        <div className="bg-white p-4 sm:p-5 rounded-2xl border border-slate-200 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-extrabold text-[#1E2030] text-base">Daftar Kode &amp; Link Referal</h2>
            <p className="text-xs text-[#525866] mt-0.5">
              Bagikan link berparameter <code className="font-telemetry bg-slate-100 px-1.5 py-0.5 rounded">?ref=KODE</code>. User otomatis tercatat tanpa input manual dan harga tetap normal.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={toggleAllAmounts}
              className="min-h-[40px] px-3.5 rounded-full border border-slate-200 bg-white text-xs font-bold text-[#1E2030] hover:bg-slate-50 inline-flex items-center gap-1.5"
            >
              {showAllAmounts ? <EyeOff className="w-3.5 h-3.5 text-[#525866]" /> : <Eye className="w-3.5 h-3.5 text-[#2563EB]" />}
              <span>{showAllAmounts ? 'Sembunyikan Nominal' : 'Tampilkan Nominal'}</span>
            </button>
            <button
              type="button"
              onClick={loadReferrals}
              className="min-h-[40px] px-3.5 rounded-full border border-slate-200 bg-white text-xs font-bold text-[#525866] hover:bg-slate-50 inline-flex items-center gap-1.5"
            >
              <RefreshCw className="w-3.5 h-3.5" /> Muat Ulang
            </button>
            <button
              type="button"
              onClick={() => setFormModal({ mode: 'create', code: '', owner_name: '', commission_percent: 10, description: '', is_active: true })}
              className="min-h-[40px] px-4 rounded-full bg-[#2563EB] text-white text-xs font-bold hover:bg-[#1D4ED8] inline-flex items-center gap-1.5"
            >
              <Plus className="w-4 h-4" /> Tambah Referal
            </button>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 text-slate-600 border-b border-slate-200 text-xs">
              <tr>
                <th className="p-4">Kode &amp; Pemilik</th>
                <th className="p-4">Link Referal</th>
                <th className="p-4">Jumlah Per Status</th>
                <th className="p-4">Omzet Lunas</th>
                <th className="p-4">Estimasi Didapat</th>
                <th className="p-4">Status</th>
                <th className="p-4 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan="7" className="p-8 text-center text-slate-500 text-sm">Memuat data referal...</td>
                </tr>
              ) : referrals.length === 0 ? (
                <tr>
                  <td colSpan="7" className="p-8 text-center text-slate-500 text-sm">
                    Belum ada kode referal. Klik <strong>Tambah Referal</strong> untuk membuat link pelacakan pertama.
                  </td>
                </tr>
              ) : (
                referrals.map((r) => {
                  const c = r.counts || {};
                  const refUrl = `${window.location.origin}/?ref=${r.code}`;
                  const revealed = isRowRevealed(r.id);
                  return (
                    <tr key={r.id} className="hover:bg-[#F8FAFC]/70">
                      <td className="p-4">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="px-2.5 py-0.5 rounded-full text-xs font-extrabold font-telemetry bg-[#EFF6FF] text-[#1D4ED8] border border-[#DBEAFE]">
                            {r.code}
                          </span>
                          <span className="px-2 py-0.5 rounded-full text-[11px] font-bold font-telemetry bg-slate-100 text-[#1E2030]">
                            {Number(r.commission_percent || 0)}%
                          </span>
                        </div>
                        <p className="font-bold text-[#1E2030] text-sm mt-1">{r.owner_name}</p>
                        {r.description && <p className="text-xs text-slate-500">{r.description}</p>}
                      </td>
                      <td className="p-4">
                        <div className="flex items-center gap-2 max-w-xs">
                          <code className="text-[11px] font-telemetry text-[#525866] bg-slate-100 px-2.5 py-1 rounded-lg truncate">
                            {refUrl}
                          </code>
                          <button
                            type="button"
                            onClick={() => handleCopyLink(r)}
                            className="shrink-0 px-2.5 py-1 rounded-lg border border-slate-200 bg-white text-xs font-bold text-[#1E2030] hover:bg-slate-50 inline-flex items-center gap-1"
                          >
                            {copiedId === r.id ? <><Check className="w-3.5 h-3.5 text-[#15803D]" /> Tersalin</> : <><Copy className="w-3.5 h-3.5" /> Salin</>}
                          </button>
                          {r.report_token && (
                            <button
                              type="button"
                              onClick={() => handleCopyReportLink(r)}
                              title="Salin link laporan khusus mitra/pengiklan"
                              className="shrink-0 px-2.5 py-1 rounded-lg border border-[#BFDBFE] bg-[#EFF6FF] text-xs font-bold text-[#1D4ED8] hover:bg-[#DBEAFE] inline-flex items-center gap-1"
                            >
                              {copiedReportId === r.id ? <><Check className="w-3.5 h-3.5 text-[#15803D]" /> Link Laporan</> : <><Copy className="w-3.5 h-3.5" /> Laporan</>}
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => handleCopyPromoMessage(r)}
                            title="Salin pesan promosi siap sebar dengan link referal ini"
                            className="shrink-0 px-2.5 py-1 rounded-lg border border-[#A7F3D0] bg-[#ECFDF5] text-xs font-bold text-[#15803D] hover:bg-[#D1FAE5] inline-flex items-center gap-1"
                          >
                            {copiedPromoId === r.id ? <><Check className="w-3.5 h-3.5 text-[#15803D]" /> Pesan Disalin</> : <><Copy className="w-3.5 h-3.5" /> Pesan</>}
                          </button>
                        </div>
                      </td>
                      <td className="p-4">
                        <div className="flex flex-wrap gap-1.5 text-[11px] font-telemetry">
                          <span className="px-2 py-0.5 rounded-full bg-slate-100 text-[#1E2030] font-bold">
                            Total: {c.total || 0}
                          </span>
                          <span className="px-2 py-0.5 rounded-full bg-[#ECFDF5] text-[#15803D] border border-[#A7F3D0] font-bold">
                            Lunas: {c.PAID || 0}
                          </span>
                          <span className="px-2 py-0.5 rounded-full bg-[#EFF6FF] text-[#1D4ED8] border border-[#DBEAFE] font-bold">
                            Verifikasi: {c.WAITING_VERIFICATION || 0}
                          </span>
                          <span className="px-2 py-0.5 rounded-full bg-[#FEF9C3] text-[#854D0E] border border-[#FDE047] font-bold">
                            Pending: {c.PENDING || 0}
                          </span>
                          {(c.REJECTED || 0) + (c.EXPIRED || 0) > 0 && (
                            <span className="px-2 py-0.5 rounded-full bg-[#FEE2E2] text-[#B91C1C] border border-[#FECACA] font-bold">
                              Batal/Exp: {(c.REJECTED || 0) + (c.EXPIRED || 0)}
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="p-4 font-bold font-telemetry text-[#1E2030] whitespace-nowrap">
                        {maskRupiah(r.paid_revenue, revealed)}
                      </td>
                      <td className="p-4 whitespace-nowrap">
                        <div className="inline-flex items-center gap-2">
                          <span className="font-extrabold font-telemetry text-[#15803D]">
                            {maskRupiah(r.estimated_commission, revealed)}
                          </span>
                          <button
                            type="button"
                            onClick={() => toggleRowReveal(r.id)}
                            aria-label={revealed ? 'Sembunyikan nominal' : 'Tampilkan nominal'}
                            title={revealed ? 'Sembunyikan nominal' : 'Tampilkan nominal'}
                            className="p-1.5 rounded-lg bg-slate-100 text-[#525866] hover:bg-slate-200 hover:text-[#1E2030]"
                          >
                            {revealed ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                          </button>
                        </div>
                      </td>
                      <td className="p-4">
                        <Badge variant={r.is_active ? 'green' : 'red'}>
                          {r.is_active ? 'Aktif' : 'Nonaktif'}
                        </Badge>
                      </td>
                      <td className="p-4">
                        <div className="flex items-center justify-end gap-1.5 whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => openDetail(r)}
                            className="px-3 py-1.5 rounded-full bg-[#2563EB] text-white text-xs font-bold hover:bg-[#1D4ED8] inline-flex items-center gap-1"
                          >
                            <Eye className="w-3.5 h-3.5" /> Detail
                          </button>
                          <button
                            type="button"
                            onClick={() => setFormModal({
                              mode: 'edit',
                              id: r.id,
                              code: r.code,
                              owner_name: r.owner_name,
                              commission_percent: r.commission_percent ?? 0,
                              description: r.description || '',
                              is_active: r.is_active,
                            })}
                            className="p-1.5 rounded-full bg-slate-100 text-[#1E2030] hover:bg-slate-200"
                            title="Edit Referal"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteReferral(r)}
                            className="p-1.5 rounded-full bg-[#FEE2E2] text-[#B91C1C] hover:bg-[#FECACA]"
                            title="Hapus Referal"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Create / Edit Modal */}
        {formModal && (
          <div className="fixed inset-0 bg-slate-900/60 z-50 flex items-center justify-center p-4" role="dialog" aria-modal="true">
            <form onSubmit={handleSaveForm} className="bg-white rounded-2xl max-w-md w-full p-6 space-y-4 shadow-2xl border border-slate-200">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <h3 className="font-extrabold text-lg text-[#1E2030]">
                  {formModal.mode === 'create' ? 'Tambah Kode Referal' : 'Edit Kode Referal'}
                </h3>
                <button type="button" onClick={() => setFormModal(null)} className="p-1.5 rounded-full hover:bg-slate-100">
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="space-y-3 text-sm">
                <div>
                  <label className="block text-xs font-bold text-[#1E2030] mb-1">Kode Referal (untuk ?ref=KODE)</label>
                  <input
                    required
                    value={formModal.code}
                    onChange={(e) => setFormModal({
                      ...formModal,
                      code: e.target.value.toUpperCase().replace(/[^A-Z0-9_-]/g, ''),
                    })}
                    placeholder="Contoh: BUDI01 atau TIKTOK-A"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 font-telemetry uppercase text-sm"
                  />
                  <p className="text-[11px] text-slate-500 mt-1">
                    Preview link: <code>{window.location.origin}/?ref={formModal.code || 'KODE'}</code>
                  </p>
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#1E2030] mb-1">Nama Pemilik / Sumber</label>
                  <input
                    required
                    value={formModal.owner_name}
                    onChange={(e) => setFormModal({ ...formModal, owner_name: e.target.value })}
                    placeholder="Contoh: Budi Santoso / Iklan TikTok"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#1E2030] mb-1">Komisi Referal (%)</label>
                  <input
                    type="number"
                    min="0"
                    max="100"
                    step="0.5"
                    required
                    value={formModal.commission_percent}
                    onChange={(e) => setFormModal({ ...formModal, commission_percent: e.target.value })}
                    placeholder="Misal: 10"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 font-telemetry text-sm"
                  />
                  <p className="text-[11px] text-slate-500 mt-1">
                    Dipakai untuk menghitung estimasi komisi yang didapatkan pemilik referal (harga ke peserta tetap normal).
                  </p>
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#1E2030] mb-1">Catatan (Opsional)</label>
                  <input
                    value={formModal.description}
                    onChange={(e) => setFormModal({ ...formModal, description: e.target.value })}
                    placeholder="Keterangan kampanye atau partner"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
                  />
                </div>
                <label className="flex items-center gap-2 text-xs font-bold text-[#1E2030] pt-1">
                  <input
                    type="checkbox"
                    checked={Boolean(formModal.is_active)}
                    onChange={(e) => setFormModal({ ...formModal, is_active: e.target.checked })}
                  />
                  Kode Referal Aktif
                </label>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setFormModal(null)} className="px-4 py-2 rounded-full border border-slate-200 text-xs font-bold">
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={savingForm}
                  className="px-5 py-2 rounded-full bg-[#2563EB] text-white text-xs font-bold hover:bg-[#1D4ED8] disabled:opacity-60"
                >
                  {savingForm ? 'Menyimpan...' : 'Simpan'}
                </button>
              </div>
            </form>
          </div>
        )}

        {/* Detail Modal with Status Filter */}
        {detailRef && (
          <div className="fixed inset-0 bg-slate-900/65 z-50 flex items-center justify-center p-4" role="dialog" aria-modal="true">
            <div className="bg-white rounded-3xl max-w-4xl w-full max-h-[90vh] flex flex-col shadow-2xl border border-slate-200 overflow-hidden">
              <div className="p-5 sm:p-6 border-b border-slate-100 flex items-start justify-between gap-3">
                <div className="space-y-1.5">
                  <div className="flex items-center gap-2 flex-wrap">
                    <Share2 className="w-4 h-4 text-[#2563EB]" />
                    <span className="px-2.5 py-0.5 rounded-full text-xs font-extrabold font-telemetry bg-[#EFF6FF] text-[#1D4ED8] border border-[#DBEAFE]">
                      {detailRef.code}
                    </span>
                    <span className="px-2 py-0.5 rounded-full text-[11px] font-bold font-telemetry bg-slate-100 text-[#1E2030]">
                      Komisi {Number(detailData.referral?.commission_percent ?? detailRef.commission_percent ?? 0)}%
                    </span>
                  </div>
                  <h3 className="font-extrabold text-lg text-[#1E2030]">
                    Detail Pengguna Referal: {detailRef.owner_name}
                  </h3>
                  <div className="flex flex-wrap items-center gap-2 pt-0.5">
                    <span className="px-2.5 py-1 rounded-xl bg-slate-100 text-xs font-bold font-telemetry text-[#1E2030]">
                      Omzet Lunas: {maskRupiah(detailData.paid_revenue, detailReveal)}
                    </span>
                    <span className="px-2.5 py-1 rounded-xl bg-[#ECFDF5] border border-[#A7F3D0] text-xs font-extrabold font-telemetry text-[#15803D]">
                      Estimasi Didapat: {maskRupiah(detailData.estimated_commission, detailReveal)}
                    </span>
                    <button
                      type="button"
                      onClick={() => setDetailReveal((v) => !v)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl border border-slate-200 bg-white text-xs font-bold text-[#1E2030] hover:bg-slate-50"
                      aria-label={detailReveal ? 'Sembunyikan nominal' : 'Tampilkan nominal'}
                    >
                      {detailReveal ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                      <span>{detailReveal ? 'Sembunyikan' : 'Lihat Nominal'}</span>
                    </button>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setDetailRef(null)}
                  className="p-2 rounded-full bg-slate-100 text-slate-600 hover:bg-slate-200"
                  aria-label="Tutup detail referal"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="p-5 sm:px-6 space-y-3 border-b border-slate-100 bg-[#F8FAFC]">
                <div className="flex flex-wrap gap-1.5">
                  {STATUS_TABS.map((tab) => (
                    <button
                      key={tab.key || 'ALL'}
                      type="button"
                      onClick={() => {
                        setDetailStatus(tab.key);
                        setDetailPage(1);
                      }}
                      className={`px-3 py-1.5 rounded-full text-xs font-bold border transition-colors ${
                        detailStatus === tab.key
                          ? 'bg-[#2563EB] text-white border-[#2563EB]'
                          : 'bg-white text-[#525866] border-slate-200 hover:text-[#1E2030]'
                      }`}
                    >
                      {tab.label} ({getTabCount(detailData.counts, tab.key)})
                    </button>
                  ))}
                </div>
                <input
                  type="text"
                  value={detailSearch}
                  onChange={(e) => {
                    setDetailSearch(e.target.value);
                    setDetailPage(1);
                  }}
                  placeholder="Cari kode transaksi, nama peserta, atau email..."
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-200 bg-white text-xs sm:text-sm"
                />
              </div>

              <div className="flex-1 overflow-y-auto">
                <table className="w-full text-xs sm:text-sm text-left">
                  <thead className="bg-slate-50 text-slate-600 border-b border-slate-200 sticky top-0 text-xs">
                    <tr>
                      <th className="p-3.5">Kode Transaksi</th>
                      <th className="p-3.5">Peserta</th>
                      <th className="p-3.5">Batch</th>
                      <th className="p-3.5">Nominal</th>
                      <th className="p-3.5">Estimasi Didapat</th>
                      <th className="p-3.5">Status</th>
                      <th className="p-3.5">Waktu</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {loadingDetail ? (
                      <tr>
                        <td colSpan="7" className="p-8 text-center text-slate-500">Memuat daftar transaksi...</td>
                      </tr>
                    ) : !detailData.items?.length ? (
                      <tr>
                        <td colSpan="7" className="p-8 text-center text-slate-500">
                          Tidak ada transaksi untuk filter status ini.
                        </td>
                      </tr>
                    ) : (
                      detailData.items.map((p) => {
                        const pct = Number(detailData.referral?.commission_percent ?? detailRef.commission_percent ?? 0);
                        const rowCommission = p.status === 'PAID' ? Math.round(Number(p.total_amount || 0) * (pct / 100)) : 0;
                        return (
                        <tr key={p.id} className="hover:bg-slate-50">
                          <td className="p-3.5 font-telemetry text-xs font-bold text-[#1E2030]">
                            {p.transaction_code}
                          </td>
                          <td className="p-3.5">
                            <p className="font-semibold text-[#1E2030]">{p.user?.full_name || '-'}</p>
                            <p className="text-[11px] text-slate-500">
                              {p.user?.email} {p.user?.whatsapp ? `• ${p.user.whatsapp}` : ''}
                            </p>
                          </td>
                          <td className="p-3.5 text-xs">
                            {p.batch?.name || '-'} {p.batch?.exam_date ? `(${p.batch.exam_date})` : ''}
                          </td>
                          <td className="p-3.5 font-telemetry font-bold text-[#1D4ED8] whitespace-nowrap">
                            {maskRupiah(p.total_amount, detailReveal)}
                          </td>
                          <td className="p-3.5 font-telemetry font-bold text-[#15803D] whitespace-nowrap">
                            {p.status === 'PAID' ? maskRupiah(rowCommission, detailReveal) : '-'}
                          </td>
                          <td className="p-3.5">
                            <Badge variant={getStatusBadgeVariant(p.status)}>{p.status}</Badge>
                          </td>
                          <td className="p-3.5 text-[11px] text-slate-500 font-telemetry whitespace-nowrap">
                            {p.created_at ? new Date(p.created_at).toLocaleString('id-ID') : '-'}
                          </td>
                        </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>

              <div className="border-t border-slate-100 bg-white">
                <Pagination
                  page={detailPage}
                  totalPages={detailData.totalPages || 1}
                  total={detailData.total || 0}
                  onPageChange={setDetailPage}
                />
              </div>
            </div>
          </div>
        )}
      </div>
    </DashboardLayout>
  );
}
