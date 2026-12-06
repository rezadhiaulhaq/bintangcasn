import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Download,
  Inbox,
  Loader2,
  Mail,
  MailOpen,
  Paperclip,
  Plus,
  RefreshCw,
  Reply,
  Search,
  Send,
  Settings,
  Trash2,
  X,
} from 'lucide-react';
import DashboardLayout from '../../layouts/DashboardLayout';
import { adminNav } from './adminShared';
import api from '../../services/api';
import { getSocket } from '../../services/socket';

const FOLDERS = [
  { key: 'inbox', label: 'Kotak Masuk', icon: Inbox },
  { key: 'sent', label: 'Terkirim', icon: Send },
  { key: 'trash', label: 'Sampah', icon: Trash2 },
];

function formatAddressList(list) {
  if (!Array.isArray(list) || list.length === 0) return '-';
  return list
    .map((item) => (item.name ? `${item.name} <${item.address}>` : item.address))
    .filter(Boolean)
    .join(', ');
}

function formatPrimarySender(list) {
  if (!Array.isArray(list) || list.length === 0) return 'Tidak diketahui';
  return list[0].name || list[0].address || 'Tidak diketahui';
}

function formatDateShort(value) {
  if (!value) return '-';
  try {
    return new Date(value).toLocaleString('id-ID', {
      day: '2-digit',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return '-';
  }
}

function formatDateFull(value) {
  if (!value) return '-';
  try {
    return new Date(value).toLocaleString('id-ID', {
      dateStyle: 'full',
      timeStyle: 'short',
    });
  } catch {
    return '-';
  }
}

function formatBytes(bytes) {
  const n = Number(bytes || 0);
  if (!n) return '0 B';
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  return `${(n / (1024 * 1024)).toFixed(1)} MB`;
}

function buildIframeSrcDoc(html) {
  return `<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8" />
<base target="_blank" />
<style>
  body {
    margin: 0;
    padding: 4px;
    font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Arial, sans-serif;
    font-size: 14px;
    line-height: 1.6;
    color: #1e293b;
    word-break: break-word;
  }
  img { max-width: 100%; height: auto; }
  a { color: #0e62df; }
  blockquote { border-left: 3px solid #cbd5e1; margin: 12px 0; padding-left: 12px; color: #475569; }
</style>
</head>
<body>${html}</body>
</html>`;
}

export default function AdminMailPage() {
  const [folder, setFolder] = useState('inbox');
  const [searchInput, setSearchInput] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [page, setPage] = useState(1);

  const [mailStatus, setMailStatus] = useState({ configured: true, account: '', unseen: 0 });
  const [messages, setMessages] = useState([]);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [inboxUnseen, setInboxUnseen] = useState(0);

  const [listLoading, setListLoading] = useState(true);
  const [listError, setListError] = useState('');

  const [selectedUid, setSelectedUid] = useState(null);
  const [detail, setDetail] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState('');
  const [viewMode, setViewMode] = useState('html');
  const [downloadingIdx, setDownloadingIdx] = useState(null);

  const [composeOpen, setComposeOpen] = useState(false);
  const [composeForm, setComposeForm] = useState({
    to: '',
    cc: '',
    subject: '',
    body: '',
    inReplyTo: '',
    references: '',
  });
  const [composeFiles, setComposeFiles] = useState([]);
  const [sending, setSending] = useState(false);

  const [settingsOpen, setSettingsOpen] = useState(false);
  const [settingsForm, setSettingsForm] = useState({
    smtp_host: 'smtp.hostinger.com',
    smtp_port: '465',
    imap_host: 'imap.hostinger.com',
    imap_port: '993',
    smtp_user: 'support@bintangcasn.com',
    smtp_pass: '',
    smtp_from: 'Bintang CASN <support@bintangcasn.com>',
    has_password: false,
  });
  const [savingSettings, setSavingSettings] = useState(false);
  const [notice, setNotice] = useState(null);

  const loadFolderRef = useRef(null);

  const loadMailConfig = useCallback(async () => {
    try {
      const [statusRes, modRes] = await Promise.all([
        api.get('/admin/mail/status'),
        api.get('/admin/module-access'),
      ]);
      const st = statusRes.data?.data || {};
      setMailStatus(st);
      setInboxUnseen(Number(st.unseen || 0));

      const smtpCfg = modRes.data?.data?.smtpConfig;
      if (smtpCfg) {
        setSettingsForm((prev) => ({
          ...prev,
          smtp_host: smtpCfg.smtp_host || 'smtp.hostinger.com',
          smtp_port: String(smtpCfg.smtp_port || '465'),
          imap_host: smtpCfg.imap_host || 'imap.hostinger.com',
          imap_port: String(smtpCfg.imap_port || '993'),
          smtp_user: smtpCfg.smtp_user || 'support@bintangcasn.com',
          smtp_from: smtpCfg.smtp_from || 'Bintang CASN <support@bintangcasn.com>',
          smtp_pass: '',
          has_password: Boolean(smtpCfg.has_password),
        }));
      }
      if (!st.configured) {
        setSettingsOpen(true);
      }
    } catch {
      // handled on folder load
    }
  }, []);

  const loadMessages = useCallback(
    async (opts = {}) => {
      const targetFolder = opts.folder ?? folder;
      const targetPage = opts.page ?? page;
      const targetSearch = opts.search ?? searchQuery;

      setListLoading(true);
      setListError('');
      try {
        const res = await api.get('/admin/mail/messages', {
          params: {
            folder: targetFolder,
            page: targetPage,
            limit: 25,
            search: targetSearch || undefined,
          },
        });
        const data = res.data?.data || {};
        setMessages(data.items || []);
        setTotal(Number(data.total || 0));
        setTotalPages(Number(data.totalPages || 1));
        setInboxUnseen(Number(data.inboxUnseen ?? data.unseen ?? 0));
        setMailStatus((prev) => ({
          ...prev,
          configured: true,
          account: data.account || prev.account,
          imapHost: data.imapHost || prev.imapHost,
          imapPort: data.imapPort || prev.imapPort,
        }));
      } catch (err) {
        const message = err?.response?.data?.message || 'Gagal memuat kotak email.';
        setListError(message);
        setMessages([]);
        if (err?.response?.status === 400) {
          setMailStatus((prev) => ({ ...prev, configured: false }));
          setSettingsOpen(true);
        }
      } finally {
        setListLoading(false);
      }
    },
    [folder, page, searchQuery]
  );

  loadFolderRef.current = loadMessages;

  useEffect(() => {
    loadMailConfig();
  }, [loadMailConfig]);

  useEffect(() => {
    loadMessages();
  }, [loadMessages]);

  useEffect(() => {
    const socket = getSocket();
    const onNewInbox = () => {
      setNotice({ type: 'info', text: 'Ada email baru masuk di kotak masuk Hostinger.' });
      if (loadFolderRef.current) loadFolderRef.current();
    };
    socket.on('mail:new_inbox', onNewInbox);
    return () => {
      socket.off('mail:new_inbox', onNewInbox);
    };
  }, []);

  const handleSelectFolder = (nextFolder) => {
    setFolder(nextFolder);
    setPage(1);
    setSelectedUid(null);
    setDetail(null);
    setDetailError('');
  };

  const handleOpenMessage = async (msgItem) => {
    setSelectedUid(msgItem.uid);
    setDetailLoading(true);
    setDetailError('');
    try {
      const res = await api.get(`/admin/mail/messages/${msgItem.uid}`, {
        params: { folder },
      });
      const item = res.data?.data;
      setDetail(item);
      setViewMode(item?.html ? 'html' : 'text');
      if (!msgItem.seen) {
        setMessages((prev) => prev.map((m) => (m.uid === msgItem.uid ? { ...m, seen: true } : m)));
        if (folder === 'inbox') {
          setInboxUnseen((c) => Math.max(0, c - 1));
        }
      }
    } catch (err) {
      setDetailError(err?.response?.data?.message || 'Gagal membuka isi email.');
      setDetail(null);
    } finally {
      setDetailLoading(false);
    }
  };

  const handleToggleUnread = async () => {
    if (!detail) return;
    const nextSeen = !detail.seen;
    try {
      await api.patch(`/admin/mail/messages/${detail.uid}/read`, { folder, seen: nextSeen });
      setDetail((prev) => (prev ? { ...prev, seen: nextSeen } : prev));
      setMessages((prev) => prev.map((m) => (m.uid === detail.uid ? { ...m, seen: nextSeen } : m)));
      if (folder === 'inbox') {
        setInboxUnseen((c) => (nextSeen ? Math.max(0, c - 1) : c + 1));
      }
    } catch (err) {
      setNotice({ type: 'error', text: err?.response?.data?.message || 'Gagal memperbarui status baca.' });
    }
  };

  const handleDeleteMessage = async () => {
    if (!detail) return;
    const promptMsg =
      folder === 'trash'
        ? 'Hapus permanen email ini dari server Hostinger?'
        : 'Pindahkan email ini ke folder Sampah?';
    if (!window.confirm(promptMsg)) return;

    try {
      await api.delete(`/admin/mail/messages/${detail.uid}`, { params: { folder } });
      setNotice({
        type: 'success',
        text: folder === 'trash' ? 'Email dihapus permanen.' : 'Email dipindahkan ke Sampah.',
      });
      setSelectedUid(null);
      setDetail(null);
      await loadMessages();
    } catch (err) {
      setNotice({ type: 'error', text: err?.response?.data?.message || 'Gagal menghapus email.' });
    }
  };

  const handleDownloadAttachment = async (att) => {
    if (!detail) return;
    setDownloadingIdx(att.index);
    try {
      const res = await api.get(`/admin/mail/messages/${detail.uid}/attachments/${att.index}`, {
        params: { folder },
        responseType: 'blob',
      });
      const blobUrl = window.URL.createObjectURL(new Blob([res.data]));
      const anchor = document.createElement('a');
      anchor.href = blobUrl;
      anchor.setAttribute('download', att.filename || `lampiran-${att.index + 1}`);
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      window.URL.revokeObjectURL(blobUrl);
    } catch {
      setNotice({ type: 'error', text: 'Gagal mengunduh lampiran email.' });
    } finally {
      setDownloadingIdx(null);
    }
  };

  const openComposeNew = () => {
    setComposeForm({
      to: '',
      cc: '',
      subject: '',
      body: '',
      inReplyTo: '',
      references: '',
    });
    setComposeFiles([]);
    setComposeOpen(true);
  };

  const openReplyModal = () => {
    if (!detail) return;
    const replyTarget = detail.replyTo?.[0]?.address || detail.from?.[0]?.address || '';
    const rawSubject = detail.subject || '';
    const replySubject = /^re:/i.test(rawSubject) ? rawSubject : `Re: ${rawSubject}`;
    const refs = [...(detail.references || []), detail.messageId].filter(Boolean).join(' ');
    const quoted = detail.text
      ? `\n\n--- Pesan Sebelumnya (${formatDateFull(detail.date)}) ---\n${detail.text.slice(0, 1200)}`
      : '';

    setComposeForm({
      to: replyTarget,
      cc: '',
      subject: replySubject,
      body: quoted,
      inReplyTo: detail.messageId || '',
      references: refs,
    });
    setComposeFiles([]);
    setComposeOpen(true);
  };

  const handleSendMail = async (e) => {
    e.preventDefault();
    setSending(true);
    setNotice(null);
    try {
      const formData = new FormData();
      formData.append('to', composeForm.to.trim());
      if (composeForm.cc.trim()) formData.append('cc', composeForm.cc.trim());
      formData.append('subject', composeForm.subject.trim());
      formData.append('body', composeForm.body);
      if (composeForm.inReplyTo) formData.append('inReplyTo', composeForm.inReplyTo);
      if (composeForm.references) formData.append('references', composeForm.references);
      composeFiles.forEach((file) => formData.append('attachments', file));

      await api.post('/admin/mail/send', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });

      setComposeOpen(false);
      setComposeFiles([]);
      setNotice({ type: 'success', text: `Email berhasil dikirim ke ${composeForm.to.trim()}.` });
      if (folder === 'sent') {
        await loadMessages();
      }
    } catch (err) {
      setNotice({ type: 'error', text: err?.response?.data?.message || 'Gagal mengirim email.' });
    } finally {
      setSending(false);
    }
  };

  const handleSaveSettings = async (e) => {
    e.preventDefault();
    setSavingSettings(true);
    setNotice(null);
    try {
      const payload = {
        smtp_host: settingsForm.smtp_host.trim(),
        smtp_port: settingsForm.smtp_port.trim() || '465',
        imap_host: settingsForm.imap_host.trim(),
        imap_port: settingsForm.imap_port.trim() || '993',
        smtp_user: settingsForm.smtp_user.trim(),
        imap_user: settingsForm.smtp_user.trim(),
        smtp_from: settingsForm.smtp_from.trim(),
      };
      if (settingsForm.smtp_pass && settingsForm.smtp_pass !== '********') {
        payload.smtp_pass = settingsForm.smtp_pass;
        payload.imap_pass = settingsForm.smtp_pass;
      }
      await api.put('/admin/settings', payload);
      setNotice({ type: 'success', text: 'Konfigurasi IMAP & SMTP Hostinger disimpan. Memuat ulang kotak masuk...' });
      setSettingsOpen(false);
      await loadMailConfig();
      await loadMessages({ page: 1 });
    } catch (err) {
      setNotice({ type: 'error', text: err?.response?.data?.message || 'Gagal menyimpan konfigurasi email.' });
    } finally {
      setSavingSettings(false);
    }
  };

  return (
    <DashboardLayout title="Kotak Masuk & Kirim Email" navItems={adminNav}>
      <div className="space-y-4">
        {/* Top Action Bar */}
        <div className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={openComposeNew}
              className="min-h-[40px] px-4 rounded-xl bg-[#2563EB] text-white text-xs font-bold hover:bg-blue-700 inline-flex items-center gap-2 transition-colors"
            >
              <Plus className="w-4 h-4" />
              <span>Tulis Email Baru</span>
            </button>

            <div className="flex items-center bg-slate-100 p-1 rounded-xl gap-1">
              {FOLDERS.map((item) => {
                const Icon = item.icon;
                const active = folder === item.key;
                return (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => handleSelectFolder(item.key)}
                    className={`min-h-[34px] px-3 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition-colors ${
                      active ? 'bg-white text-[#1E2030] shadow-sm' : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    <span>{item.label}</span>
                    {item.key === 'inbox' && inboxUnseen > 0 && (
                      <span className="px-1.5 py-0.5 rounded-full bg-[#2563EB] text-white text-[10px] font-bold">
                        {inboxUnseen}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                setPage(1);
                setSearchQuery(searchInput.trim());
              }}
              className="relative flex-1 sm:flex-initial"
            >
              <label htmlFor="mail-search-input" className="sr-only">
                Cari email berdasarkan subjek atau pengirim
              </label>
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                id="mail-search-input"
                type="text"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Cari subjek / pengirim..."
                className="w-full sm:w-56 min-h-[38px] pl-9 pr-3 rounded-xl border border-slate-200 text-xs focus:border-[#2563EB] outline-none"
              />
            </form>

            <button
              type="button"
              onClick={() => loadMessages()}
              disabled={listLoading}
              aria-label="Muat ulang daftar email"
              className="min-h-[38px] px-3 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 inline-flex items-center gap-1.5"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${listLoading ? 'animate-spin' : ''}`} />
              <span>Sinkronkan</span>
            </button>

            <button
              type="button"
              onClick={() => setSettingsOpen((v) => !v)}
              className={`min-h-[38px] px-3 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 ${
                settingsOpen
                  ? 'border-[#2563EB] bg-blue-50 text-[#2563EB]'
                  : 'border-slate-200 text-slate-700 hover:bg-slate-50'
              }`}
            >
              <Settings className="w-3.5 h-3.5" />
              <span>Akun Hostinger</span>
            </button>
          </div>
        </div>

        {notice && (
          <div
            className={`p-3.5 rounded-xl text-xs border flex items-center justify-between gap-2 ${
              notice.type === 'success'
                ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                : notice.type === 'info'
                  ? 'bg-blue-50 border-blue-200 text-blue-800'
                  : 'bg-rose-50 border-rose-200 text-rose-800'
            }`}
          >
            <div className="flex items-center gap-2">
              {notice.type === 'error' ? (
                <AlertCircle className="w-4 h-4 shrink-0" />
              ) : (
                <CheckCircle2 className="w-4 h-4 shrink-0" />
              )}
              <span>{notice.text}</span>
            </div>
            <button type="button" onClick={() => setNotice(null)} aria-label="Tutup notifikasi">
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Collapsible IMAP/SMTP Hostinger Settings */}
        {settingsOpen && (
          <form onSubmit={handleSaveSettings} className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
            <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-3">
              <div>
                <h2 className="font-bold text-sm text-slate-900">Koneksi Email Hostinger (IMAP &amp; SMTP)</h2>
                <p className="text-xs text-slate-500">
                  Gunakan akun email yang Anda buat di hPanel Hostinger (misal: support@bintangcasn.com).
                </p>
              </div>
              <span
                className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                  mailStatus.configured ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'
                }`}
              >
                {mailStatus.configured ? `Aktif (${mailStatus.account || settingsForm.smtp_user})` : 'Belum Diisi'}
              </span>
            </div>

            <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <div>
                <label htmlFor="cfg-smtp-user" className="block text-xs font-bold text-slate-700 mb-1">
                  Email Hostinger
                </label>
                <input
                  id="cfg-smtp-user"
                  type="email"
                  required
                  value={settingsForm.smtp_user}
                  onChange={(e) => setSettingsForm((p) => ({ ...p, smtp_user: e.target.value }))}
                  placeholder="support@bintangcasn.com"
                  className="w-full min-h-[38px] px-3 rounded-xl border border-slate-200 text-xs font-mono focus:border-[#2563EB] outline-none"
                />
              </div>

              <div>
                <label htmlFor="cfg-smtp-pass" className="block text-xs font-bold text-slate-700 mb-1">
                  Password Email {settingsForm.has_password ? '(tersimpan)' : ''}
                </label>
                <input
                  id="cfg-smtp-pass"
                  type="password"
                  value={settingsForm.smtp_pass}
                  onChange={(e) => setSettingsForm((p) => ({ ...p, smtp_pass: e.target.value }))}
                  placeholder={settingsForm.has_password ? 'Kosongkan jika tidak ganti' : 'Password email Hostinger'}
                  className="w-full min-h-[38px] px-3 rounded-xl border border-slate-200 text-xs focus:border-[#2563EB] outline-none"
                />
              </div>

              <div>
                <label htmlFor="cfg-smtp-from" className="block text-xs font-bold text-slate-700 mb-1">
                  Nama Pengirim (From)
                </label>
                <input
                  id="cfg-smtp-from"
                  type="text"
                  value={settingsForm.smtp_from}
                  onChange={(e) => setSettingsForm((p) => ({ ...p, smtp_from: e.target.value }))}
                  placeholder="Bintang CASN <support@bintangcasn.com>"
                  className="w-full min-h-[38px] px-3 rounded-xl border border-slate-200 text-xs focus:border-[#2563EB] outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label htmlFor="cfg-imap-host" className="block text-xs font-bold text-slate-700 mb-1">
                    IMAP Host
                  </label>
                  <input
                    id="cfg-imap-host"
                    type="text"
                    value={settingsForm.imap_host}
                    onChange={(e) => setSettingsForm((p) => ({ ...p, imap_host: e.target.value }))}
                    className="w-full min-h-[38px] px-2.5 rounded-xl border border-slate-200 text-xs font-mono focus:border-[#2563EB] outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="cfg-imap-port" className="block text-xs font-bold text-slate-700 mb-1">
                    IMAP Port
                  </label>
                  <input
                    id="cfg-imap-port"
                    type="number"
                    value={settingsForm.imap_port}
                    onChange={(e) => setSettingsForm((p) => ({ ...p, imap_port: e.target.value }))}
                    className="w-full min-h-[38px] px-2.5 rounded-xl border border-slate-200 text-xs font-mono focus:border-[#2563EB] outline-none"
                  />
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-[11px] text-slate-500">
                Server SMTP bawaan: <span className="font-mono">smtp.hostinger.com:465</span> | IMAP:{' '}
                <span className="font-mono">imap.hostinger.com:993</span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setSettingsOpen(false)}
                  className="min-h-[38px] px-4 rounded-xl border border-slate-200 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                >
                  Tutup
                </button>
                <button
                  type="submit"
                  disabled={savingSettings}
                  className="min-h-[38px] px-4 rounded-xl bg-[#2563EB] text-white text-xs font-bold hover:bg-blue-700 disabled:opacity-60 inline-flex items-center gap-2"
                >
                  {savingSettings && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>{savingSettings ? 'Menyimpan...' : 'Simpan & Hubungkan'}</span>
                </button>
              </div>
            </div>
          </form>
        )}

        {/* Main Split-Pane Email Workspace */}
        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden grid lg:grid-cols-12 min-h-[560px]">
          {/* Left: Email List */}
          <div
            className={`lg:col-span-5 border-r border-slate-200 flex flex-col ${
              selectedUid ? 'hidden lg:flex' : 'flex'
            }`}
          >
            <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between text-xs text-slate-500">
              <span className="font-semibold text-slate-700">
                {FOLDERS.find((f) => f.key === folder)?.label} ({total})
              </span>
              {mailStatus.account && <span className="font-mono text-[11px]">{mailStatus.account}</span>}
            </div>

            <div className="flex-1 divide-y divide-slate-100 overflow-y-auto max-h-[600px]">
              {listLoading ? (
                <div className="p-8 text-center text-xs text-slate-500 flex flex-col items-center gap-2">
                  <Loader2 className="w-5 h-5 animate-spin text-[#2563EB]" />
                  <span>Mengambil email dari Hostinger...</span>
                </div>
              ) : listError ? (
                <div className="p-6 text-center space-y-3">
                  <AlertCircle className="w-7 h-7 text-rose-500 mx-auto" />
                  <p className="text-xs text-rose-700 leading-relaxed">{listError}</p>
                  <button
                    type="button"
                    onClick={() => setSettingsOpen(true)}
                    className="px-3.5 py-2 rounded-xl bg-slate-900 text-white text-xs font-semibold"
                  >
                    Atur Kredensial Hostinger
                  </button>
                </div>
              ) : messages.length === 0 ? (
                <div className="p-10 text-center text-xs text-slate-500 space-y-2">
                  <Mail className="w-8 h-8 text-slate-300 mx-auto" />
                  <p>Belum ada email di folder ini.</p>
                </div>
              ) : (
                messages.map((item) => {
                  const isSelected = selectedUid === item.uid;
                  const primaryParty =
                    folder === 'sent' ? `Ke: ${formatPrimarySender(item.to)}` : formatPrimarySender(item.from);

                  return (
                    <button
                      key={item.uid}
                      type="button"
                      onClick={() => handleOpenMessage(item)}
                      className={`w-full text-left px-4 py-3.5 transition-colors flex items-start gap-3 ${
                        isSelected
                          ? 'bg-blue-50/80 border-l-4 border-l-[#2563EB]'
                          : item.seen
                            ? 'hover:bg-slate-50'
                            : 'bg-sky-50/40 hover:bg-sky-50'
                      }`}
                    >
                      <span
                        className={`mt-1.5 w-2 h-2 rounded-full shrink-0 ${
                          item.seen ? 'bg-transparent' : 'bg-[#2563EB]'
                        }`}
                      />
                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex items-center justify-between gap-2">
                          <span
                            className={`text-xs truncate ${
                              item.seen ? 'font-medium text-slate-700' : 'font-extrabold text-slate-900'
                            }`}
                          >
                            {primaryParty}
                          </span>
                          <span className="text-[11px] text-slate-400 shrink-0">
                            {formatDateShort(item.date)}
                          </span>
                        </div>
                        <div className="flex items-center justify-between gap-2">
                          <p
                            className={`text-xs truncate ${
                              item.seen ? 'text-slate-600' : 'font-bold text-slate-900'
                            }`}
                          >
                            {item.subject}
                          </p>
                          {item.hasAttachments && <Paperclip className="w-3.5 h-3.5 text-slate-400 shrink-0" />}
                        </div>
                      </div>
                    </button>
                  );
                })
              )}
            </div>

            {totalPages > 1 && (
              <div className="px-4 py-2.5 border-t border-slate-100 flex items-center justify-between text-xs">
                <button
                  type="button"
                  disabled={page <= 1 || listLoading}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="px-2.5 py-1 rounded-lg border border-slate-200 disabled:opacity-40"
                >
                  Sebelumnya
                </button>
                <span className="text-slate-500">
                  Hal {page} / {totalPages}
                </span>
                <button
                  type="button"
                  disabled={page >= totalPages || listLoading}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  className="px-2.5 py-1 rounded-lg border border-slate-200 disabled:opacity-40"
                >
                  Berikutnya
                </button>
              </div>
            )}
          </div>

          {/* Right: Email Reader */}
          <div className={`lg:col-span-7 flex flex-col ${selectedUid ? 'flex' : 'hidden lg:flex'}`}>
            {!selectedUid ? (
              <div className="flex-1 flex flex-col items-center justify-center p-10 text-center text-slate-400 space-y-2">
                <MailOpen className="w-10 h-10 text-slate-300" />
                <p className="text-sm font-semibold text-slate-600">Pilih email untuk dibaca</p>
                <p className="text-xs max-w-xs">
                  Klik salah satu pesan di sebelah kiri atau klik Tulis Email Baru untuk mengirim pesan dari{' '}
                  {mailStatus.account || 'support@bintangcasn.com'}.
                </p>
              </div>
            ) : detailLoading ? (
              <div className="flex-1 flex flex-col items-center justify-center p-10 text-xs text-slate-500 gap-2">
                <Loader2 className="w-6 h-6 animate-spin text-[#2563EB]" />
                <span>Memuat isi email...</span>
              </div>
            ) : detailError ? (
              <div className="flex-1 p-8 text-center text-xs text-rose-700 space-y-3">
                <p>{detailError}</p>
                <button
                  type="button"
                  onClick={() => setSelectedUid(null)}
                  className="px-3 py-1.5 rounded-lg border border-slate-200 text-slate-700 lg:hidden"
                >
                  Kembali ke daftar
                </button>
              </div>
            ) : detail ? (
              <div className="flex flex-col h-full">
                {/* Reader Header Actions */}
                <div className="px-5 py-3.5 border-b border-slate-100 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setSelectedUid(null)}
                      className="lg:hidden min-h-[34px] px-2.5 rounded-lg border border-slate-200 text-xs inline-flex items-center gap-1"
                    >
                      <ArrowLeft className="w-3.5 h-3.5" />
                      <span>Kembali</span>
                    </button>

                    <button
                      type="button"
                      onClick={openReplyModal}
                      className="min-h-[34px] px-3 rounded-lg bg-[#2563EB] text-white text-xs font-bold hover:bg-blue-700 inline-flex items-center gap-1.5"
                    >
                      <Reply className="w-3.5 h-3.5" />
                      <span>Balas</span>
                    </button>

                    <button
                      type="button"
                      onClick={handleToggleUnread}
                      className="min-h-[34px] px-3 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 inline-flex items-center gap-1.5"
                    >
                      <Mail className="w-3.5 h-3.5" />
                      <span>{detail.seen ? 'Tandai Belum Dibaca' : 'Tandai Dibaca'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={handleDeleteMessage}
                      className="min-h-[34px] px-3 rounded-lg border border-rose-200 text-xs font-semibold text-rose-700 hover:bg-rose-50 inline-flex items-center gap-1.5"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>{folder === 'trash' ? 'Hapus Permanen' : 'Hapus'}</span>
                    </button>
                  </div>

                  {detail.html && detail.text && (
                    <button
                      type="button"
                      onClick={() => setViewMode((m) => (m === 'html' ? 'text' : 'html'))}
                      className="text-[11px] font-semibold text-slate-500 hover:text-slate-800 underline"
                    >
                      {viewMode === 'html' ? 'Lihat Teks Polos' : 'Lihat Tampilan HTML'}
                    </button>
                  )}
                </div>

                {/* Email Metadata */}
                <div className="px-5 py-4 border-b border-slate-100 space-y-2 bg-slate-50/60">
                  <h3 className="text-base font-extrabold text-slate-900">{detail.subject}</h3>
                  <div className="grid sm:grid-cols-2 gap-1 text-xs text-slate-600">
                    <div>
                      <span className="font-semibold text-slate-800">Dari: </span>
                      <span>{formatAddressList(detail.from)}</span>
                    </div>
                    <div className="sm:text-right text-slate-500">{formatDateFull(detail.date)}</div>
                    <div className="sm:col-span-2">
                      <span className="font-semibold text-slate-800">Kepada: </span>
                      <span>{formatAddressList(detail.to)}</span>
                    </div>
                    {detail.cc?.length > 0 && (
                      <div className="sm:col-span-2">
                        <span className="font-semibold text-slate-800">CC: </span>
                        <span>{formatAddressList(detail.cc)}</span>
                      </div>
                    )}
                  </div>
                </div>

                {/* Attachments */}
                {detail.attachments?.length > 0 && (
                  <div className="px-5 py-3 border-b border-slate-100 bg-white flex flex-wrap gap-2">
                    {detail.attachments.map((att) => (
                      <button
                        key={att.index}
                        type="button"
                        disabled={downloadingIdx === att.index}
                        onClick={() => handleDownloadAttachment(att)}
                        className="px-3 py-1.5 rounded-xl border border-slate-200 bg-slate-50 hover:bg-blue-50 hover:border-blue-200 text-xs text-slate-700 inline-flex items-center gap-2 transition-colors"
                      >
                        <Paperclip className="w-3.5 h-3.5 text-slate-500" />
                        <span className="font-medium max-w-[180px] truncate">{att.filename}</span>
                        <span className="text-[11px] text-slate-400">({formatBytes(att.size)})</span>
                        {downloadingIdx === att.index ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin text-[#2563EB]" />
                        ) : (
                          <Download className="w-3.5 h-3.5 text-[#2563EB]" />
                        )}
                      </button>
                    ))}
                  </div>
                )}

                {/* Email Body */}
                <div className="flex-1 p-5 overflow-y-auto">
                  {viewMode === 'html' && detail.html ? (
                    <iframe
                      title={`Isi email ${detail.subject}`}
                      sandbox="allow-popups allow-popups-to-escape-sandbox"
                      srcDoc={buildIframeSrcDoc(detail.html)}
                      className="w-full min-h-[380px] border-0 bg-white rounded-lg"
                    />
                  ) : (
                    <pre className="whitespace-pre-wrap font-sans text-sm text-slate-800 leading-relaxed">
                      {detail.text || '(Tidak ada isi pesan)'}
                    </pre>
                  )}
                </div>
              </div>
            ) : null}
          </div>
        </div>
      </div>

      {/* Compose / Reply Modal */}
      {composeOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 p-4 flex items-center justify-center">
          <div className="bg-white rounded-2xl border border-slate-200 w-full max-w-2xl shadow-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
              <div>
                <h2 className="font-extrabold text-base text-slate-900">
                  {composeForm.inReplyTo ? 'Balas Email' : 'Tulis Email Baru'}
                </h2>
                <p className="text-xs text-slate-500">
                  Dikirim melalui {mailStatus.account || settingsForm.smtp_user || 'support@bintangcasn.com'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setComposeOpen(false)}
                aria-label="Tutup jendela tulis email"
                className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSendMail} className="p-5 space-y-3.5 max-h-[82vh] overflow-y-auto">
              <div className="grid sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="compose-to" className="block text-xs font-bold text-slate-700 mb-1">
                    Kepada (To)
                  </label>
                  <input
                    id="compose-to"
                    type="email"
                    required
                    value={composeForm.to}
                    onChange={(e) => setComposeForm((p) => ({ ...p, to: e.target.value }))}
                    placeholder="penerima@email.com"
                    className="w-full min-h-[40px] px-3.5 rounded-xl border border-slate-200 text-sm focus:border-[#2563EB] outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="compose-cc" className="block text-xs font-bold text-slate-700 mb-1">
                    CC (Opsional, pisahkan dengan koma)
                  </label>
                  <input
                    id="compose-cc"
                    type="text"
                    value={composeForm.cc}
                    onChange={(e) => setComposeForm((p) => ({ ...p, cc: e.target.value }))}
                    placeholder="cc@email.com"
                    className="w-full min-h-[40px] px-3.5 rounded-xl border border-slate-200 text-sm focus:border-[#2563EB] outline-none"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="compose-subject" className="block text-xs font-bold text-slate-700 mb-1">
                  Subjek
                </label>
                <input
                  id="compose-subject"
                  type="text"
                  required
                  value={composeForm.subject}
                  onChange={(e) => setComposeForm((p) => ({ ...p, subject: e.target.value }))}
                  placeholder="Subjek email..."
                  className="w-full min-h-[40px] px-3.5 rounded-xl border border-slate-200 text-sm focus:border-[#2563EB] outline-none"
                />
              </div>

              <div>
                <label htmlFor="compose-body" className="block text-xs font-bold text-slate-700 mb-1">
                  Isi Pesan
                </label>
                <textarea
                  id="compose-body"
                  rows={8}
                  required
                  value={composeForm.body}
                  onChange={(e) => setComposeForm((p) => ({ ...p, body: e.target.value }))}
                  placeholder="Tulis pesan Anda di sini..."
                  className="w-full p-3.5 rounded-xl border border-slate-200 text-sm focus:border-[#2563EB] outline-none"
                />
              </div>

              <div>
                <label htmlFor="compose-files" className="block text-xs font-bold text-slate-700 mb-1">
                  Lampiran (Maksimal 5 file, masing-masing 10 MB)
                </label>
                <input
                  id="compose-files"
                  type="file"
                  multiple
                  onChange={(e) => {
                    const picked = Array.from(e.target.files || []).slice(0, 5);
                    setComposeFiles(picked);
                  }}
                  className="block w-full text-xs text-slate-600 file:mr-3 file:py-2 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-blue-50 file:text-blue-700 hover:file:bg-blue-100"
                />
                {composeFiles.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 mt-2">
                    {composeFiles.map((file, idx) => (
                      <span
                        key={`${file.name}-${idx}`}
                        className="px-2.5 py-1 rounded-lg bg-slate-100 text-xs text-slate-700 inline-flex items-center gap-1.5"
                      >
                        <span>{file.name}</span>
                        <button
                          type="button"
                          onClick={() => setComposeFiles((prev) => prev.filter((_, i) => i !== idx))}
                          aria-label={`Hapus lampiran ${file.name}`}
                          className="text-slate-500 hover:text-rose-600"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </span>
                    ))}
                  </div>
                )}
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setComposeOpen(false)}
                  className="min-h-[40px] px-4 rounded-xl border border-slate-200 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={sending}
                  className="min-h-[40px] px-5 rounded-xl bg-[#2563EB] text-white text-xs font-bold hover:bg-blue-700 disabled:opacity-60 inline-flex items-center gap-2"
                >
                  {sending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
                  <span>{sending ? 'Mengirim...' : 'Kirim Email'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </DashboardLayout>
  );
}
