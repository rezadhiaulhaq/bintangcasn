import React, { useEffect, useState } from 'react';
import {
  FolderDown,
  Save,
  Loader2,
  CheckCircle2,
  AlertCircle,
  Mail,
  Send,
  ExternalLink,
  RefreshCw,
} from 'lucide-react';
import DashboardLayout from '../../layouts/DashboardLayout';
import api from '../../services/api';
import { formatRupiah } from '../../utils/formatters';
import { adminNav } from './adminShared';

function isSafeHttps(url) {
  if (!url || typeof url !== 'string') return false;
  try {
    return new URL(url.trim()).protocol === 'https:';
  } catch {
    return false;
  }
}

export default function AdminModulesPage() {
  const [form, setForm] = useState({
    gdrive_url: '',
    title: 'Modul Materi & Bank Soal SKD CPNS 2026–2027',
    notes: '',
    is_active: true,
  });
  const [smtpInfo, setSmtpInfo] = useState({ configured: false, from: 'support@bintangcasn.com' });
  const [smtpForm, setSmtpForm] = useState({
    smtp_host: 'smtp.hostinger.com',
    smtp_port: '465',
    smtp_user: 'support@bintangcasn.com',
    smtp_from: 'Bintang CASN <support@bintangcasn.com>',
    smtp_pass: '',
    has_password: false,
  });
  const [savingSmtp, setSavingSmtp] = useState(false);
  const [smtpSaveMsg, setSmtpSaveMsg] = useState(null);
  const [recipients, setRecipients] = useState([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState(null);

  const [testEmailTo, setTestEmailTo] = useState('');
  const [testingEmail, setTestingEmail] = useState(false);
  const [emailMsg, setEmailMsg] = useState(null);
  const [resendingId, setResendingId] = useState('');

  const loadData = async () => {
    setLoading(true);
    try {
      const res = await api.get('/admin/module-access');
      const data = res.data.data || {};
      if (data.config) {
        setForm({
          gdrive_url: data.config.gdrive_url || '',
          title: data.config.title || 'Modul Materi & Bank Soal SKD CPNS 2026–2027',
          notes: data.config.notes || '',
          is_active: data.config.is_active !== false,
        });
      }
      setSmtpInfo({
        configured: Boolean(data.smtpConfigured),
        from: data.smtpFrom || 'Bintang CASN <support@bintangcasn.com>',
      });
      if (data.smtpConfig) {
        setSmtpForm({
          smtp_host: data.smtpConfig.smtp_host || 'smtp.hostinger.com',
          smtp_port: String(data.smtpConfig.smtp_port || '465'),
          smtp_user: data.smtpConfig.smtp_user || 'support@bintangcasn.com',
          smtp_from: data.smtpConfig.smtp_from || 'Bintang CASN <support@bintangcasn.com>',
          smtp_pass: '',
          has_password: Boolean(data.smtpConfig.has_password),
        });
      }
      setRecipients(data.recipients || []);
    } catch (err) {
      setMsg({ type: 'error', text: err.response?.data?.message || 'Gagal memuat data modul Google Drive.' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    setMsg(null);
    try {
      const res = await api.put('/admin/module-access', form);
      setMsg({ type: 'success', text: res.data.message || 'Link Google Drive berhasil disimpan.' });
    } catch (err) {
      setMsg({ type: 'error', text: err.response?.data?.message || 'Gagal menyimpan pengaturan modul.' });
    } finally {
      setSaving(false);
    }
  };

  const handleTestEmail = async (e) => {
    e.preventDefault();
    setTestingEmail(true);
    setEmailMsg(null);
    try {
      const res = await api.post('/admin/settings/test-email', { to: testEmailTo.trim() || undefined });
      setEmailMsg({ type: 'success', text: res.data.message });
    } catch (err) {
      setEmailMsg({ type: 'error', text: err.response?.data?.message || 'Gagal mengirim email uji coba.' });
    } finally {
      setTestingEmail(false);
    }
  };

  const handleResend = async (paymentId) => {
    setResendingId(paymentId);
    setMsg(null);
    try {
      const res = await api.post(`/admin/payments/${paymentId}/resend-invoice`);
      setMsg({ type: 'success', text: res.data.message });
    } catch (err) {
      setMsg({ type: 'error', text: err.response?.data?.message || 'Gagal mengirim ulang email invoice.' });
    } finally {
      setResendingId('');
    }
  };

  const filteredRecipients = recipients.filter((r) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      String(r.user?.full_name || '').toLowerCase().includes(q) ||
      String(r.user?.email || '').toLowerCase().includes(q) ||
      String(r.transaction_code || '').toLowerCase().includes(q)
    );
  });

  return (
    <DashboardLayout title="Modul & Link Google Drive" navItems={adminNav}>
      <div className="space-y-6">
        {msg && (
          <div
            className={`p-4 rounded-xl border text-sm flex items-center gap-2 ${
              msg.type === 'success'
                ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                : 'bg-rose-50 border-rose-200 text-rose-800'
            }`}
          >
            {msg.type === 'success' ? <CheckCircle2 className="w-4 h-4 shrink-0" /> : <AlertCircle className="w-4 h-4 shrink-0" />}
            <span>{msg.text}</span>
          </div>
        )}

        <div className="grid lg:grid-cols-12 gap-6 items-start">
          {/* Google Drive Module Config Form */}
          <form onSubmit={handleSave} className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
            <div className="flex items-center gap-2.5 border-b border-slate-100 pb-3">
              <div className="w-9 h-9 rounded-xl bg-[#EFF6FF] text-[#2563EB] flex items-center justify-center">
                <FolderDown className="w-5 h-5" />
              </div>
              <div>
                <h2 className="font-extrabold text-slate-900">Link Google Drive Paket Bundle</h2>
                <p className="text-xs text-slate-500">
                  Otomatis dikirim ke email &amp; ditampilkan di dashboard peserta paket Modul &amp; Sertifikat setelah pembayaran lunas.
                </p>
              </div>
            </div>

            {loading ? (
              <p className="text-sm text-slate-500">Memuat pengaturan...</p>
            ) : (
              <>
                <div>
                  <label htmlFor="gdrive-url" className="block text-xs font-bold text-slate-700 mb-1.5">
                    URL Google Drive Modul (wajib https://)
                  </label>
                  <div className="flex gap-2">
                    <input
                      id="gdrive-url"
                      type="url"
                      value={form.gdrive_url}
                      onChange={(e) => setForm((f) => ({ ...f, gdrive_url: e.target.value }))}
                      placeholder="https://drive.google.com/drive/folders/..."
                      className="flex-1 min-h-[42px] px-3.5 rounded-xl border border-slate-200 text-sm focus:border-[#2563EB] outline-none"
                    />
                    {isSafeHttps(form.gdrive_url) && (
                      <a
                        href={form.gdrive_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="min-h-[42px] px-3.5 rounded-xl border border-slate-200 text-xs font-bold text-[#2563EB] hover:bg-[#EFF6FF] inline-flex items-center gap-1.5 shrink-0"
                      >
                        <span>Buka Link</span>
                        <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                    )}
                  </div>
                </div>

                <div>
                  <label htmlFor="module-title" className="block text-xs font-bold text-slate-700 mb-1.5">
                    Judul Paket Modul
                  </label>
                  <input
                    id="module-title"
                    type="text"
                    required
                    value={form.title}
                    onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
                    className="w-full min-h-[42px] px-3.5 rounded-xl border border-slate-200 text-sm focus:border-[#2563EB] outline-none"
                  />
                </div>

                <div>
                  <label htmlFor="module-notes" className="block text-xs font-bold text-slate-700 mb-1.5">
                    Catatan / Panduan Akses untuk Peserta
                  </label>
                  <textarea
                    id="module-notes"
                    rows={3}
                    value={form.notes}
                    onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))}
                    placeholder="Contoh: Pastikan folder Google Drive diset 'Anyone with the link can view'."
                    className="w-full p-3 rounded-xl border border-slate-200 text-sm focus:border-[#2563EB] outline-none"
                  />
                </div>

                <label className="flex items-center gap-2.5 text-sm text-slate-700 font-medium cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.is_active}
                    onChange={(e) => setForm((f) => ({ ...f, is_active: e.target.checked }))}
                    className="w-4 h-4 rounded border-slate-300 text-[#2563EB]"
                  />
                  <span>Aktifkan distribusi link modul di email invoice &amp; dashboard peserta</span>
                </label>

                <div className="pt-2">
                  <button
                    type="submit"
                    disabled={saving}
                    className="min-h-[42px] px-5 rounded-full bg-[#2563EB] text-white text-xs sm:text-sm font-bold hover:bg-[#1D4ED8] disabled:opacity-60 inline-flex items-center gap-2 transition-colors"
                  >
                    {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                    <span>{saving ? 'Menyimpan...' : 'Simpan Pengaturan Modul'}</span>
                  </button>
                </div>
              </>
            )}
          </form>

          {/* Hostinger SMTP Config & Test Email */}
          <div className="lg:col-span-5 bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
            <div className="flex items-center justify-between gap-2.5 border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center">
                  <Mail className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="font-extrabold text-slate-900">Pengirim Email Hostinger</h2>
                  <p className="text-xs text-slate-500">Isi kredensial SMTP di sini atau di file backend .env.</p>
                </div>
              </div>
              <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold ${smtpInfo.configured ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'}`}>
                {smtpInfo.configured ? 'Aktif' : 'Belum Lengkap'}
              </span>
            </div>

            <form
              onSubmit={async (e) => {
                e.preventDefault();
                setSavingSmtp(true);
                setSmtpSaveMsg(null);
                try {
                  const payload = {
                    smtp_host: smtpForm.smtp_host.trim(),
                    smtp_port: smtpForm.smtp_port.trim() || '465',
                    smtp_user: smtpForm.smtp_user.trim(),
                    smtp_from: smtpForm.smtp_from.trim(),
                  };
                  if (smtpForm.smtp_pass && smtpForm.smtp_pass !== '********') {
                    payload.smtp_pass = smtpForm.smtp_pass;
                  }
                  await api.put('/admin/settings', payload);
                  setSmtpSaveMsg({ type: 'success', text: 'Kredensial SMTP Hostinger berhasil disimpan.' });
                  await loadData();
                } catch (err) {
                  setSmtpSaveMsg({ type: 'error', text: err?.response?.data?.message || 'Gagal menyimpan pengaturan SMTP.' });
                } finally {
                  setSavingSmtp(false);
                }
              }}
              className="space-y-3"
            >
              <div className="grid grid-cols-3 gap-2.5">
                <div className="col-span-2">
                  <label htmlFor="smtp-host" className="block text-xs font-bold text-slate-700 mb-1">
                    SMTP Host
                  </label>
                  <input
                    id="smtp-host"
                    type="text"
                    value={smtpForm.smtp_host}
                    onChange={(e) => setSmtpForm((p) => ({ ...p, smtp_host: e.target.value }))}
                    placeholder="smtp.hostinger.com"
                    className="w-full min-h-[38px] px-3 rounded-xl border border-slate-200 text-xs font-mono focus:border-[#2563EB] outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="smtp-port" className="block text-xs font-bold text-slate-700 mb-1">
                    Port
                  </label>
                  <input
                    id="smtp-port"
                    type="number"
                    value={smtpForm.smtp_port}
                    onChange={(e) => setSmtpForm((p) => ({ ...p, smtp_port: e.target.value }))}
                    placeholder="465"
                    className="w-full min-h-[38px] px-3 rounded-xl border border-slate-200 text-xs font-mono focus:border-[#2563EB] outline-none"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="smtp-user" className="block text-xs font-bold text-slate-700 mb-1">
                  Email / Username SMTP
                </label>
                <input
                  id="smtp-user"
                  type="email"
                  value={smtpForm.smtp_user}
                  onChange={(e) => setSmtpForm((p) => ({ ...p, smtp_user: e.target.value }))}
                  placeholder="support@bintangcasn.com"
                  className="w-full min-h-[38px] px-3 rounded-xl border border-slate-200 text-xs font-mono focus:border-[#2563EB] outline-none"
                />
              </div>

              <div>
                <label htmlFor="smtp-pass" className="block text-xs font-bold text-slate-700 mb-1">
                  Password Email Hostinger {smtpForm.has_password ? '(sudah tersimpan)' : '(wajib diisi)'}
                </label>
                <input
                  id="smtp-pass"
                  type="password"
                  value={smtpForm.smtp_pass}
                  onChange={(e) => setSmtpForm((p) => ({ ...p, smtp_pass: e.target.value }))}
                  placeholder={smtpForm.has_password ? 'Kosongkan jika tidak ingin mengganti' : 'Masukkan password email support@bintangcasn.com'}
                  className="w-full min-h-[38px] px-3 rounded-xl border border-slate-200 text-xs focus:border-[#2563EB] outline-none"
                />
              </div>

              <div>
                <label htmlFor="smtp-from" className="block text-xs font-bold text-slate-700 mb-1">
                  Nama &amp; Alamat Pengirim (From)
                </label>
                <input
                  id="smtp-from"
                  type="text"
                  value={smtpForm.smtp_from}
                  onChange={(e) => setSmtpForm((p) => ({ ...p, smtp_from: e.target.value }))}
                  placeholder="Bintang CASN <support@bintangcasn.com>"
                  className="w-full min-h-[38px] px-3 rounded-xl border border-slate-200 text-xs focus:border-[#2563EB] outline-none"
                />
              </div>

              {smtpSaveMsg && (
                <div
                  className={`p-2.5 rounded-xl text-xs border ${
                    smtpSaveMsg.type === 'success'
                      ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                      : 'bg-rose-50 border-rose-200 text-rose-800'
                  }`}
                >
                  {smtpSaveMsg.text}
                </div>
              )}

              <button
                type="submit"
                disabled={savingSmtp}
                className="w-full min-h-[40px] px-4 rounded-full bg-blue-600 text-white text-xs font-bold hover:bg-blue-700 disabled:opacity-60 inline-flex items-center justify-center gap-2 transition-colors"
              >
                {savingSmtp && <Loader2 className="w-4 h-4 animate-spin" />}
                <span>{savingSmtp ? 'Menyimpan SMTP...' : 'Simpan Pengaturan Email'}</span>
              </button>
            </form>

            <form onSubmit={handleTestEmail} className="pt-3 border-t border-slate-100 space-y-3">
              <div>
                <label htmlFor="test-email-to" className="block text-xs font-bold text-slate-700 mb-1.5">
                  Email Tujuan Uji Coba (kosongkan untuk kirim ke email admin)
                </label>
                <input
                  id="test-email-to"
                  type="email"
                  value={testEmailTo}
                  onChange={(e) => setTestEmailTo(e.target.value)}
                  placeholder="nama@email.com"
                  className="w-full min-h-[40px] px-3.5 rounded-xl border border-slate-200 text-sm focus:border-[#2563EB] outline-none"
                />
              </div>

              {emailMsg && (
                <div
                  className={`p-3 rounded-xl text-xs border ${
                    emailMsg.type === 'success'
                      ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                      : 'bg-rose-50 border-rose-200 text-rose-800'
                  }`}
                >
                  {emailMsg.text}
                </div>
              )}

              <button
                type="submit"
                disabled={testingEmail}
                className="w-full min-h-[40px] px-4 rounded-full bg-[#1E2030] text-white text-xs font-bold hover:bg-slate-800 disabled:opacity-60 inline-flex items-center justify-center gap-2 transition-colors"
              >
                {testingEmail ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
                <span>{testingEmail ? 'Mengirim Uji Coba...' : 'Uji Kirim Email'}</span>
              </button>
            </form>
          </div>
        </div>

        {/* Recipients Table */}
        <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="font-extrabold text-slate-900">Daftar Peserta Paket Bundle (Modul &amp; Sertifikat)</h3>
              <p className="text-xs text-slate-500">Peserta berstatus PAID otomatis mendapat akses di dashboard &amp; dapat dikirimi ulang email invoice.</p>
            </div>
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cari nama, email, atau TRX..."
                className="min-h-[38px] px-3.5 rounded-xl border border-slate-200 text-xs focus:border-[#2563EB] outline-none"
              />
              <button
                type="button"
                onClick={loadData}
                className="min-h-[38px] px-3 rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50"
                aria-label="Muat ulang daftar penerima"
              >
                <RefreshCw className="w-4 h-4" />
              </button>
            </div>
          </div>

          {filteredRecipients.length === 0 ? (
            <p className="text-sm text-slate-500 py-6 text-center">Belum ada transaksi paket Bundle Modul &amp; Sertifikat.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-500 uppercase tracking-wider">
                    <th className="py-2.5 pr-4">Peserta</th>
                    <th className="py-2.5 pr-4">Batch</th>
                    <th className="py-2.5 pr-4">Transaksi</th>
                    <th className="py-2.5 pr-4">Status</th>
                    <th className="py-2.5 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredRecipients.map((item) => (
                    <tr key={item.id} className="hover:bg-slate-50/70">
                      <td className="py-3 pr-4">
                        <p className="font-bold text-slate-900">{item.user?.full_name || '-'}</p>
                        <p className="text-slate-500">{item.user?.email || '-'}</p>
                      </td>
                      <td className="py-3 pr-4">
                        <p className="font-semibold text-slate-800">{item.batch?.name || '-'}</p>
                        <p className="text-slate-500 font-mono">{item.registration?.registration_code || '-'}</p>
                      </td>
                      <td className="py-3 pr-4 font-mono">
                        <p className="font-bold text-slate-800">{item.transaction_code}</p>
                        <p className="text-slate-500">{formatRupiah(item.total_amount)}</p>
                      </td>
                      <td className="py-3 pr-4">
                        <span
                          className={`px-2.5 py-0.5 rounded-full font-bold ${
                            item.status === 'PAID'
                              ? 'bg-emerald-100 text-emerald-800'
                              : item.status === 'PENDING' || item.status === 'WAITING_VERIFICATION'
                                ? 'bg-amber-100 text-amber-800'
                                : 'bg-slate-100 text-slate-600'
                          }`}
                        >
                          {item.status}
                        </span>
                      </td>
                      <td className="py-3 text-right">
                        {item.status === 'PAID' ? (
                          <button
                            type="button"
                            disabled={resendingId === item.id}
                            onClick={() => handleResend(item.id)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#EFF6FF] text-[#1D4ED8] font-bold hover:bg-[#DBEAFE] disabled:opacity-60"
                          >
                            {resendingId === item.id ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
                            <span>Kirim Ulang Email</span>
                          </button>
                        ) : (
                          <span className="text-slate-400">Menunggu lunas</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </DashboardLayout>
  );
}
