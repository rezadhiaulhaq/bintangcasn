import React, { useEffect, useState } from 'react';
import { Tag, Save, Loader2, CheckCircle2, Plus, Trash2 } from 'lucide-react';
import DashboardLayout from '../../layouts/DashboardLayout';
import api from '../../services/api';
import { formatRupiah } from '../../utils/formatters';
import { adminNav } from './adminShared';

export default function AdminPackagesPage() {
  const [packages, setPackages] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState(null);

  useEffect(() => {
    api.get('/admin/landing-packages')
      .then((res) => {
        const list = (res.data.data || []).map((p) => ({
          ...p,
          original_price: p.original_price ?? '',
          featuresText: Array.isArray(p.features) ? p.features.join('\n') : '',
        }));
        setPackages(list);
      })
      .finally(() => setLoading(false));
  }, []);

  const updateField = (idx, key, val) => {
    setPackages((prev) => prev.map((item, i) => (i === idx ? { ...item, [key]: val } : item)));
  };

  const handleAddPackage = () => {
    setPackages((prev) => [
      ...prev,
      {
        key: `PLAN_${prev.length + 1}`,
        name: 'Paket Tryout Baru',
        badge: 'Simulasi CAT',
        right_label: 'QRIS + Voucher',
        price: 25000,
        original_price: 50000,
        unit: '/ batch',
        description: 'Deskripsi singkat paket tryout.',
        featuresText: 'Simulasi CAT 110 soal\nPembahasan lengkap',
        cta_label: 'Pilih Paket',
        is_featured: false,
      },
    ]);
  };

  const handleRemovePackage = (idx) => {
    if (packages.length <= 1) return;
    setPackages((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    setMsg(null);
    try {
      const payload = packages.map((p) => ({
        key: p.key,
        name: p.name,
        badge: p.badge,
        right_label: p.right_label,
        price: Number(p.price) || 0,
        original_price: p.original_price !== '' && Number(p.original_price) > 0 ? Number(p.original_price) : null,
        unit: p.unit,
        description: p.description,
        features: String(p.featuresText || '')
          .split(/\r?\n/)
          .map((line) => line.trim())
          .filter(Boolean),
        cta_label: p.cta_label,
        is_featured: Boolean(p.is_featured),
      }));

      const res = await api.put('/admin/landing-packages', { packages: payload });
      setMsg({ type: 'success', text: res.data.message || 'Paket & harga berhasil disimpan.' });
    } catch (err) {
      setMsg({ type: 'error', text: err.response?.data?.message || 'Gagal menyimpan paket.' });
    } finally {
      setSaving(false);
    }
  };

  return (
    <DashboardLayout title="Pengaturan Paket & Harga Landing Page" navItems={adminNav}>
      <form onSubmit={handleSave} className="space-y-5">
        <div className="bg-white p-5 rounded-2xl border border-slate-200 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="font-extrabold text-[#1E2030] flex items-center gap-2">
              <Tag className="w-4 h-4 text-[#2563EB]" /> Kelola Paket & Harga Coret
            </h3>
            <p className="text-xs text-[#525866] mt-0.5">
              Perubahan harga aktif dan harga coret langsung tampil secara realtime di halaman utama (Landing Page).
            </p>
          </div>
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={handleAddPackage}
              className="min-h-[40px] px-4 rounded-full border border-slate-200 bg-white text-xs font-bold text-[#1E2030] hover:bg-slate-50 inline-flex items-center gap-1.5"
            >
              <Plus className="w-4 h-4" /> Tambah Paket
            </button>
            <button
              type="submit"
              disabled={saving || loading}
              className="min-h-[40px] px-5 rounded-full bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs sm:text-sm font-bold inline-flex items-center gap-1.5 transition-colors disabled:opacity-60"
            >
              {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
              <span>{saving ? 'Menyimpan...' : 'Simpan Semua Paket'}</span>
            </button>
          </div>
        </div>

        {msg && (
          <div className={`p-3.5 rounded-2xl border text-xs sm:text-sm font-semibold flex items-center gap-2 ${
            msg.type === 'success'
              ? 'bg-[#ECFDF5] border-[#A7F3D0] text-[#15803D]'
              : 'bg-[#FEE2E2] border-[#FECACA] text-[#B91C1C]'
          }`}>
            {msg.type === 'success' && <CheckCircle2 className="w-4 h-4 shrink-0" />}
            <span>{msg.text}</span>
          </div>
        )}

        {loading ? (
          <div className="bg-white p-8 rounded-2xl border border-slate-200 text-center text-sm text-[#525866]">
            Memuat pengaturan paket...
          </div>
        ) : (
          <div className="grid lg:grid-cols-2 gap-6 items-start">
            {packages.map((pkg, idx) => {
              const activePrice = Number(pkg.price) || 0;
              const strikePrice = Number(pkg.original_price) || 0;
              const hasStrike = strikePrice > activePrice;

              return (
                <div key={pkg.key || idx} className="bg-white p-6 rounded-2xl border border-slate-200 space-y-4">
                  <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-3">
                    <div className="flex items-center gap-2">
                      <span className="px-2.5 py-0.5 rounded-full bg-[#EFF6FF] text-[#1D4ED8] border border-[#DBEAFE] text-[11px] font-bold font-telemetry">
                        Paket #{idx + 1}
                      </span>
                      <label className="inline-flex items-center gap-1.5 text-xs font-bold text-[#1E2030] cursor-pointer">
                        <input
                          type="checkbox"
                          checked={Boolean(pkg.is_featured)}
                          onChange={(e) => updateField(idx, 'is_featured', e.target.checked)}
                        />
                        <span>Highlight Biru (Unggulan)</span>
                      </label>
                    </div>
                    {packages.length > 1 && (
                      <button
                        type="button"
                        onClick={() => handleRemovePackage(idx)}
                        className="p-1.5 rounded-full bg-[#FEE2E2] text-[#B91C1C] hover:bg-[#FECACA]"
                        title="Hapus Paket"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>

                  {/* Live Price Preview */}
                  <div className="p-3.5 rounded-xl bg-[#F4F8FF] border border-[#DBEAFE] flex items-center justify-between gap-3">
                    <div>
                      <span className="text-[11px] font-bold text-[#525866] block">Preview Tampilan Harga:</span>
                      <div className="flex items-baseline gap-2 mt-0.5">
                        {hasStrike && (
                          <span className="text-sm font-telemetry line-through text-slate-400">
                            {formatRupiah(strikePrice)}
                          </span>
                        )}
                        <span className="text-xl font-extrabold font-telemetry text-[#1D4ED8]">
                          {formatRupiah(activePrice)}
                        </span>
                        <span className="text-xs text-[#525866]">{pkg.unit}</span>
                      </div>
                    </div>
                    {hasStrike && (
                      <span className="px-2.5 py-0.5 rounded-full bg-[#FEE2E2] text-[#B91C1C] border border-[#FECACA] text-[11px] font-bold font-telemetry">
                        Hemat {Math.round(((strikePrice - activePrice) / strikePrice) * 100)}%
                      </span>
                    )}
                  </div>

                  <div className="grid sm:grid-cols-2 gap-3 text-xs">
                    <div className="sm:col-span-2">
                      <label className="block font-bold text-[#1E2030] mb-1">Nama Paket</label>
                      <input
                        required
                        value={pkg.name}
                        onChange={(e) => updateField(idx, 'name', e.target.value)}
                        className="w-full min-h-[40px] px-3 rounded-xl border border-slate-200 text-sm outline-none focus:border-[#2563EB]"
                      />
                    </div>
                    <div>
                      <label className="block font-bold text-[#1D4ED8] mb-1">Harga Aktif (Rp)</label>
                      <input
                        type="number"
                        min={0}
                        required
                        value={pkg.price}
                        onChange={(e) => updateField(idx, 'price', e.target.value)}
                        className="w-full min-h-[40px] px-3 rounded-xl border border-[#93C5FD] bg-[#F4F8FF] font-telemetry font-bold text-sm outline-none focus:border-[#2563EB]"
                      />
                    </div>
                    <div>
                      <label className="block font-bold text-[#1E2030] mb-1">Harga Coret (Rp, opsional)</label>
                      <input
                        type="number"
                        min={0}
                        value={pkg.original_price}
                        onChange={(e) => updateField(idx, 'original_price', e.target.value)}
                        placeholder="Kosongkan jika tanpa coret"
                        className="w-full min-h-[40px] px-3 rounded-xl border border-slate-200 font-telemetry text-sm outline-none focus:border-[#2563EB]"
                      />
                    </div>
                    <div>
                      <label className="block font-semibold text-[#525866] mb-1">Badge Kiri</label>
                      <input
                        value={pkg.badge}
                        onChange={(e) => updateField(idx, 'badge', e.target.value)}
                        className="w-full min-h-[38px] px-3 rounded-xl border border-slate-200"
                      />
                    </div>
                    <div>
                      <label className="block font-semibold text-[#525866] mb-1">Label Kanan</label>
                      <input
                        value={pkg.right_label}
                        onChange={(e) => updateField(idx, 'right_label', e.target.value)}
                        className="w-full min-h-[38px] px-3 rounded-xl border border-slate-200"
                      />
                    </div>
                    <div>
                      <label className="block font-semibold text-[#525866] mb-1">Satuan Harga</label>
                      <input
                        value={pkg.unit}
                        onChange={(e) => updateField(idx, 'unit', e.target.value)}
                        className="w-full min-h-[38px] px-3 rounded-xl border border-slate-200"
                      />
                    </div>
                    <div>
                      <label className="block font-semibold text-[#525866] mb-1">Teks Tombol CTA</label>
                      <input
                        value={pkg.cta_label}
                        onChange={(e) => updateField(idx, 'cta_label', e.target.value)}
                        className="w-full min-h-[38px] px-3 rounded-xl border border-slate-200"
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <label className="block font-semibold text-[#525866] mb-1">Deskripsi Singkat</label>
                      <textarea
                        rows={2}
                        value={pkg.description}
                        onChange={(e) => updateField(idx, 'description', e.target.value)}
                        className="w-full p-3 rounded-xl border border-slate-200 outline-none focus:border-[#2563EB]"
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <label className="block font-semibold text-[#525866] mb-1">Daftar Fitur (1 baris = 1 poin)</label>
                      <textarea
                        rows={4}
                        value={pkg.featuresText}
                        onChange={(e) => updateField(idx, 'featuresText', e.target.value)}
                        className="w-full p-3 rounded-xl border border-slate-200 outline-none focus:border-[#2563EB]"
                      />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </form>
    </DashboardLayout>
  );
}
