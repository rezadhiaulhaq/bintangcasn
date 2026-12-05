import React, { useEffect, useState } from 'react';
import {
  LayoutDashboard, Users, Calendar, CreditCard, BookOpen,
  Activity, Settings, FileSpreadsheet, Check, X, Download, Upload, Plus, Pencil, Trash2, Eye, Trophy, Shield,
  Flag, Tag, PackageCheck, RefreshCw, Clock, Megaphone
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

export default function AdminSettingsPage() {
  const [settings, setSettings] = useState({});
  const [auditLogs, setAuditLogs] = useState([]);
  const [activeAnn, setActiveAnn] = useState(null);
  const [annForm, setAnnForm] = useState({
    title: '',
    message: '',
    level: 'INFO',
    link_url: '/dashboard/batches',
    show_banner: true,
    send_notification: true,
  });
  const [sendingAnn, setSendingAnn] = useState(false);

  useEffect(() => {
    api.get('/admin/settings').then((res) => setSettings(res.data.data || {}));
    api.get('/admin/audit-logs').then((res) => setAuditLogs(res.data.data || [])).catch(() => {});
    api.get('/notifications/announcement').then((res) => setActiveAnn(res.data.data || null)).catch(() => {});
  }, []);

  const handleBroadcastAnnouncement = async (e) => {
    e.preventDefault();
    setSendingAnn(true);
    try {
      const res = await api.post('/admin/announcements/broadcast', annForm);
      if (res.data.data?.announcement) setActiveAnn(res.data.data.announcement);
      setAnnForm((f) => ({ ...f, title: '', message: '' }));
      alert(res.data.message || 'Pengumuman berhasil dikirim.');
    } catch (err) {
      alert(err.response?.data?.message || 'Gagal mengirim pengumuman.');
    } finally {
      setSendingAnn(false);
    }
  };

  const handleClearAnnouncement = async () => {
    await api.delete('/admin/announcements/active');
    setActiveAnn(null);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    await api.put('/admin/settings', settings);
    alert('Pengaturan berhasil disimpan.');
  };

  const [qrisStatus, setQrisStatus] = useState(null);
  const [uploadingQris, setUploadingQris] = useState(false);

  const handleQrisUpload = async (file) => {
    if (!file) return;
    setUploadingQris(true);
    setQrisStatus(null);
    try {
      const form = new FormData();
      form.append('qris', file);
      const res = await api.post('/admin/settings/qris-image', form, { headers: { 'Content-Type': 'multipart/form-data' } });
      setSettings((s) => ({ ...s, qris_image_url: res.data.data.qris_image_url }));
      setQrisStatus({ type: 'success', text: 'Gambar QRIS baru berhasil diunggah dan langsung aktif.' });
    } catch (err) {
      setQrisStatus({ type: 'error', text: err?.response?.data?.message || 'Gagal mengunggah gambar QRIS.' });
    } finally {
      setUploadingQris(false);
    }
  };

  return (
    <DashboardLayout title="Pengaturan Pembayaran, QRIS & Sistem" navItems={adminNav}>
      <div className="grid lg:grid-cols-2 gap-6">
        <form onSubmit={handleSave} className="bg-white p-6 rounded-2xl border border-slate-200 space-y-4 h-fit">
          <h3 className="font-bold text-slate-900">Pengaturan Pembayaran & QRIS Statis</h3>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Nama Penerima QRIS</label>
            <input value={settings.qris_merchant_name || ''} onChange={(e) => setSettings({ ...settings, qris_merchant_name: e.target.value })} className="w-full px-3.5 py-2 rounded-lg border border-slate-300 text-sm" />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Harga Dasar Tryout (Rp)</label>
            <input type="number" value={settings.tryout_price || ''} onChange={(e) => setSettings({ ...settings, tryout_price: e.target.value })} className="w-full px-3.5 py-2 rounded-lg border border-slate-300 text-sm" />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Alternatif Rekening Bank / E-Wallet</label>
            <input value={settings.qris_bank_info || ''} onChange={(e) => setSettings({ ...settings, qris_bank_info: e.target.value })} placeholder="Misal: BCA 1234567890 a.n. Bintang CASN" className="w-full px-3.5 py-2 rounded-lg border border-slate-300 text-sm" />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Nomor WhatsApp Admin (Konfirmasi Transfer Peserta)</label>
            <input value={settings.admin_whatsapp || ''} onChange={(e) => setSettings({ ...settings, admin_whatsapp: e.target.value })} placeholder="Misal: 6281234567890" className="w-full px-3.5 py-2 rounded-lg border border-slate-300 text-sm" />
          </div>
          <div>
            <label htmlFor="admin-notif-emails-input" className="block text-xs font-semibold text-slate-600 mb-1">
              Email Penerima Notifikasi Pembayaran Admin
            </label>
            <input
              id="admin-notif-emails-input"
              type="text"
              value={settings.admin_notification_emails ?? 'binmochone1@gmail.com, erde.zeraze@gmail.com'}
              onChange={(e) => setSettings({ ...settings, admin_notification_emails: e.target.value })}
              placeholder="binmochone1@gmail.com, erde.zeraze@gmail.com"
              className="w-full px-3.5 py-2 rounded-lg border border-slate-300 text-sm font-mono"
            />
            <p className="text-[11px] text-slate-500 mt-1">
              Dikirim otomatis dari email support saat customer mengonfirmasi pembayaran (pisahkan dengan koma).
            </p>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Instruksi Pembayaran QRIS</label>
            <textarea rows={3} value={settings.qris_instructions || ''} onChange={(e) => setSettings({ ...settings, qris_instructions: e.target.value })} className="w-full px-3.5 py-2 rounded-lg border border-slate-300 text-sm" />
          </div>
          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Durasi Reservasi Pembayaran (Menit)</label>
              <input type="number" min="5" value={settings.reservation_expiry_minutes || '30'} onChange={(e) => setSettings({ ...settings, reservation_expiry_minutes: e.target.value })} className="w-full px-3.5 py-2 rounded-lg border border-slate-300 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Batas Peringatan Anti-Cheating</label>
              <input type="number" min="1" value={settings.anti_cheat_warning_limit || '3'} onChange={(e) => setSettings({ ...settings, anti_cheat_warning_limit: e.target.value })} className="w-full px-3.5 py-2 rounded-lg border border-slate-300 text-sm" />
            </div>
          </div>
          <div className="space-y-2 p-3.5 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-700">
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={settings.anti_cheat_auto_submit !== 'false'}
                onChange={(e) => setSettings({ ...settings, anti_cheat_auto_submit: e.target.checked ? 'true' : 'false' })}
              />
              <span>Auto-submit & tandai peserta jika melewati batas pelanggaran</span>
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={settings.show_explanation_after_exam !== 'false'}
                onChange={(e) => setSettings({ ...settings, show_explanation_after_exam: e.target.checked ? 'true' : 'false' })}
              />
              <span>Tampilkan kunci jawaban & pembahasan setelah ujian selesai</span>
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={settings.leaderboard_public !== 'false'}
                onChange={(e) => setSettings({ ...settings, leaderboard_public: e.target.checked ? 'true' : 'false' })}
              />
              <span>Publikasikan leaderboard / ranking periode ke peserta</span>
            </label>
          </div>
          <div className="space-y-2.5 p-3.5 rounded-xl bg-slate-50 border border-slate-200">
            <label htmlFor="qris-upload-input" className="block text-xs font-semibold text-slate-700">
              Preview &amp; Ganti Gambar QRIS Statis
            </label>
            {settings.qris_image_url ? (
              <div className="flex flex-col sm:flex-row sm:items-center gap-3">
                <img
                  src={settings.qris_image_url.startsWith('http') ? settings.qris_image_url : `${BASE_ORIGIN}${settings.qris_image_url}`}
                  alt="Preview QRIS aktif"
                  className="w-36 h-36 object-contain rounded-xl border border-slate-200 bg-white p-1.5"
                />
                <div className="text-xs text-slate-600 space-y-1">
                  <div className="font-semibold text-emerald-700">QRIS Aktif Terpasang</div>
                  <div className="font-mono text-[11px] break-all text-slate-500">{settings.qris_image_url}</div>
                  <div className="text-[11px] text-slate-500">Pilih file baru di bawah untuk mengganti gambar QRIS.</div>
                </div>
              </div>
            ) : (
              <div className="text-xs text-slate-500 py-3 px-3 rounded-lg border border-dashed border-slate-300 bg-white">
                Belum ada gambar QRIS statis yang diunggah.
              </div>
            )}
            <input
              id="qris-upload-input"
              type="file"
              accept="image/*"
              disabled={uploadingQris}
              onChange={(e) => handleQrisUpload(e.target.files[0])}
              className="block w-full text-xs text-slate-600 file:mr-3 file:py-2 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-blue-50 file:text-blue-700 hover:file:bg-blue-100"
            />
            {qrisStatus && (
              <div className={`text-xs px-3 py-2 rounded-lg border ${qrisStatus.type === 'success' ? 'bg-emerald-50 border-emerald-200 text-emerald-800' : 'bg-rose-50 border-rose-200 text-rose-800'}`}>
                {qrisStatus.text}
              </div>
            )}
          </div>

          <div className="pt-3 border-t border-slate-200 space-y-3">
            <h4 className="font-bold text-slate-900 text-sm">Payment Gateway Otomatis</h4>
            <label className="flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={settings.payment_gateway_enabled !== 'false'}
                onChange={(e) => setSettings({ ...settings, payment_gateway_enabled: e.target.checked ? 'true' : 'false' })}
              />
              <span>Aktifkan Bayar Instan via Payment Gateway</span>
            </label>
            <div className="grid sm:grid-cols-2 gap-3 text-xs">
              <div>
                <label className="block text-slate-500 mb-1">Provider Gateway</label>
                <select
                  value={settings.payment_gateway_provider || 'SANDBOX_SIMULATOR'}
                  onChange={(e) => setSettings({ ...settings, payment_gateway_provider: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white"
                >
                  <option value="SANDBOX_SIMULATOR">SANDBOX_SIMULATOR (Lokal / Demo)</option>
                  <option value="MIDTRANS">MIDTRANS</option>
                  <option value="TRIPAY">TRIPAY</option>
                  <option value="XENDIT">XENDIT</option>
                </select>
              </div>
              <div>
                <label className="block text-slate-500 mb-1">Server Key / Secret</label>
                <input
                  type="password"
                  value={settings.payment_gateway_server_key || ''}
                  onChange={(e) => setSettings({ ...settings, payment_gateway_server_key: e.target.value })}
                  placeholder="Opsional untuk Sandbox"
                  className="w-full px-3 py-2 rounded-lg border border-slate-300"
                />
              </div>
            </div>
          </div>

          <div className="pt-3 border-t border-slate-200 space-y-3">
            <div className="flex items-center justify-between">
              <h4 className="font-bold text-slate-900 text-sm">WhatsApp Notification Gateway</h4>
              <button
                type="button"
                onClick={async () => {
                  const res = await api.post('/admin/settings/test-whatsapp', {});
                  alert(`Tes WA selesai (${res.data.data?.mode || 'HTTP'}): ${res.data.data?.sent ? 'Terkirim' : 'Gagal'}`);
                }}
                className="px-3 py-1 rounded-lg bg-emerald-50 text-emerald-700 border border-emerald-200 text-xs font-bold"
              >
                Tes Kirim WA
              </button>
            </div>
            <label className="flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={settings.wa_gateway_enabled === 'true'}
                onChange={(e) => setSettings({ ...settings, wa_gateway_enabled: e.target.checked ? 'true' : 'false' })}
              />
              <span>Aktifkan Pengiriman Notifikasi WhatsApp Otomatis</span>
            </label>
            <div className="grid sm:grid-cols-2 gap-3 text-xs">
              <div>
                <label className="block text-slate-500 mb-1">Provider WA</label>
                <select
                  value={settings.wa_gateway_provider || 'LOG_ONLY'}
                  onChange={(e) => setSettings({ ...settings, wa_gateway_provider: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white"
                >
                  <option value="LOG_ONLY">LOG_ONLY (Dev Logger)</option>
                  <option value="FONNTE">FONNTE</option>
                  <option value="WABLAS">WABLAS</option>
                  <option value="CUSTOM_WEBHOOK">CUSTOM_WEBHOOK</option>
                </select>
              </div>
              <div>
                <label className="block text-slate-500 mb-1">API Token WA</label>
                <input
                  type="password"
                  value={settings.wa_gateway_token || ''}
                  onChange={(e) => setSettings({ ...settings, wa_gateway_token: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-slate-500 mb-1">Endpoint URL WA Gateway</label>
                <input
                  value={settings.wa_gateway_url || ''}
                  onChange={(e) => setSettings({ ...settings, wa_gateway_url: e.target.value })}
                  placeholder="https://api.fonnte.com/send"
                  className="w-full px-3 py-2 rounded-lg border border-slate-300"
                />
              </div>
            </div>
          </div>

          <button type="submit" className="px-6 py-2.5 rounded-xl bg-blue-600 text-white font-bold text-sm hover:bg-blue-700">
            Simpan Pengaturan
          </button>
        </form>

        <div className="space-y-6">
          <form onSubmit={handleBroadcastAnnouncement} className="bg-white p-6 rounded-2xl border border-slate-200 space-y-3.5">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-bold text-slate-900 flex items-center gap-2">
                <Megaphone className="w-5 h-5 text-blue-600" /> Broadcast Pengumuman ke Peserta
              </h3>
            </div>

            {activeAnn?.active && (
              <div className="p-3 rounded-xl bg-blue-50 border border-blue-200 text-xs text-blue-900 flex items-start justify-between gap-2">
                <div>
                  <p className="font-bold">Banner Aktif: {activeAnn.title}</p>
                  <p className="mt-0.5">{activeAnn.message}</p>
                </div>
                <button
                  type="button"
                  onClick={handleClearAnnouncement}
                  className="px-2.5 py-1 rounded-lg bg-white border border-blue-200 text-rose-600 font-semibold shrink-0 hover:bg-rose-50"
                >
                  Nonaktifkan
                </button>
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Judul Pengumuman</label>
              <input
                required
                minLength={3}
                value={annForm.title}
                onChange={(e) => setAnnForm({ ...annForm, title: e.target.value })}
                placeholder="Misal: Pembukaan Tryout Akbar Nasional Gelombang 2"
                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Isi Pesan</label>
              <textarea
                required
                minLength={5}
                rows={3}
                value={annForm.message}
                onChange={(e) => setAnnForm({ ...annForm, message: e.target.value })}
                placeholder="Informasi jadwal, promo voucher, atau pembaruan teknis ujian..."
                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
              />
            </div>
            <div className="grid sm:grid-cols-2 gap-3 text-xs">
              <div>
                <label className="block text-slate-600 font-semibold mb-1">Tipe Banner</label>
                <select
                  value={annForm.level}
                  onChange={(e) => setAnnForm({ ...annForm, level: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white"
                >
                  <option value="INFO">Informasi (Biru)</option>
                  <option value="SUCCESS">Promo / Kabar Baik (Hijau)</option>
                  <option value="WARNING">Peringatan Penting (Kuning)</option>
                </select>
              </div>
              <div>
                <label className="block text-slate-600 font-semibold mb-1">Link Tujuan (Opsional)</label>
                <input
                  value={annForm.link_url}
                  onChange={(e) => setAnnForm({ ...annForm, link_url: e.target.value })}
                  placeholder="/dashboard/batches"
                  className="w-full px-3 py-2 rounded-lg border border-slate-300"
                />
              </div>
            </div>
            <div className="flex flex-wrap gap-4 text-xs text-slate-700 pt-1">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={annForm.show_banner}
                  onChange={(e) => setAnnForm({ ...annForm, show_banner: e.target.checked })}
                />
                <span>Tampilkan Banner di Dashboard Peserta</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={annForm.send_notification}
                  onChange={(e) => setAnnForm({ ...annForm, send_notification: e.target.checked })}
                />
                <span>Kirim ke Lonceng Notifikasi Semua Peserta</span>
              </label>
            </div>
            <button
              type="submit"
              disabled={sendingAnn}
              className="px-5 py-2.5 rounded-xl bg-slate-900 text-white font-bold text-xs hover:bg-slate-800 disabled:opacity-60"
            >
              {sendingAnn ? 'Mengirim Broadcast...' : 'Kirim Broadcast Pengumuman'}
            </button>
          </form>

          <div className="bg-white p-6 rounded-2xl border border-slate-200">
            <h3 className="font-bold text-slate-900 mb-3">Audit Log Sistem Terbaru</h3>
            <div className="space-y-2 max-h-[380px] overflow-y-auto text-xs">
              {auditLogs.map((l) => (
                <div key={l.id} className="p-2.5 rounded-lg bg-slate-50 border border-slate-200 flex justify-between gap-2">
                  <div>
                    <span className="font-bold text-slate-900">{l.action}</span>
                    <p className="text-slate-500">{l.user?.full_name || 'System'} • {l.entity_type || '-'}</p>
                  </div>
                  <span className="text-slate-400 shrink-0">{new Date(l.created_at).toLocaleString('id-ID')}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
}

