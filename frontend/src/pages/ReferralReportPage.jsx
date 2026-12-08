import React, { useCallback, useEffect, useState } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import { Check, Copy, RefreshCw, Users, CheckCircle2, Clock, Wallet, AlertCircle } from 'lucide-react';
import PublicNavbar from '../components/PublicNavbar';
import Badge from '../components/Badge';
import api from '../services/api';
import { formatRupiah } from '../utils/formatters';

function formatDate(val) {
  if (!val) return '-';
  try {
    return new Date(val).toLocaleString('id-ID', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return String(val);
  }
}

const STATUS_META = {
  PAID: { label: 'Lunas', variant: 'green' },
  WAITING_VERIFICATION: { label: 'Verifikasi', variant: 'blue' },
  PENDING: { label: 'Pending', variant: 'yellow' },
  REJECTED: { label: 'Ditolak', variant: 'red' },
  EXPIRED: { label: 'Expired', variant: 'red' },
};

export default function ReferralReportPage() {
  const { code } = useParams();
  const [searchParams] = useSearchParams();
  const key = searchParams.get('key') || '';

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [copiedRefLink, setCopiedRefLink] = useState(false);

  const loadReport = useCallback(async () => {
    if (!code || !key) {
      setError('Link laporan referal tidak lengkap. Gunakan link resmi yang diberikan oleh admin.');
      setLoading(false);
      return;
    }
    setLoading(true);
    setError('');
    try {
      const res = await api.get(`/public/referral-report/${encodeURIComponent(code)}`, {
        params: { key },
      });
      setData(res.data.data);
    } catch (err) {
      setError(err.response?.data?.message || 'Gagal memuat laporan referal.');
    } finally {
      setLoading(false);
    }
  }, [code, key]);

  useEffect(() => {
    loadReport();
  }, [loadReport]);

  const referralUrl = data?.referral?.code ? `${window.location.origin}/?ref=${data.referral.code}` : '';

  const handleCopyReferralUrl = async () => {
    if (!referralUrl) return;
    try {
      await navigator.clipboard.writeText(referralUrl);
      setCopiedRefLink(true);
      setTimeout(() => setCopiedRefLink(false), 2000);
    } catch {
      // ignore
    }
  };

  return (
    <div className="min-h-screen bg-[#F4F8FF] text-[#1E2030]">
      <PublicNavbar />

      <main className="max-w-5xl mx-auto px-4 py-8 sm:py-10 space-y-6">
        {loading ? (
          <div className="bg-white rounded-3xl border border-slate-200 p-10 text-center text-sm text-slate-500">
            Memuat laporan referal...
          </div>
        ) : error ? (
          <div className="bg-white rounded-3xl border border-[#FECACA] p-8 text-center space-y-3">
            <div className="w-12 h-12 rounded-2xl bg-[#FEF2F2] text-[#B91C1C] flex items-center justify-center mx-auto">
              <AlertCircle className="w-6 h-6" />
            </div>
            <h1 className="text-lg font-extrabold text-[#1E2030]">Akses Laporan Ditolak</h1>
            <p className="text-sm text-[#525866] max-w-md mx-auto">{error}</p>
          </div>
        ) : (
          <>
            <div className="bg-white rounded-3xl border border-slate-200/80 shadow-sm p-5 sm:p-7 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
              <div className="space-y-1.5">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="px-3 py-1 rounded-full text-xs font-extrabold font-telemetry bg-[#EFF6FF] text-[#1D4ED8] border border-[#BFDBFE]">
                    {data.referral.code}
                  </span>
                  <Badge variant={data.referral.is_active ? 'green' : 'red'}>
                    {data.referral.is_active ? 'Aktif' : 'Nonaktif'}
                  </Badge>
                  <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-slate-100 text-[#1E2030]">
                    Komisi {data.referral.commission_percent}%
                  </span>
                </div>
                <h1 className="text-xl sm:text-2xl font-extrabold text-[#1E2030]">
                  Laporan Referal: {data.referral.owner_name}
                </h1>
                {data.referral.description && (
                  <p className="text-xs sm:text-sm text-[#525866]">{data.referral.description}</p>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {referralUrl && (
                  <button
                    type="button"
                    onClick={handleCopyReferralUrl}
                    className="min-h-[40px] px-4 rounded-xl border border-[#BFDBFE] bg-[#EFF6FF] text-[#1D4ED8] text-xs font-bold hover:bg-[#DBEAFE] inline-flex items-center gap-1.5"
                  >
                    {copiedRefLink ? <Check className="w-3.5 h-3.5 text-[#15803D]" /> : <Copy className="w-3.5 h-3.5" />}
                    {copiedRefLink ? 'Link Referal Disalin' : 'Salin Link Promosi'}
                  </button>
                )}
                <button
                  type="button"
                  onClick={loadReport}
                  className="min-h-[40px] px-4 rounded-xl border border-slate-200 bg-white text-[#1E2030] text-xs font-bold hover:bg-slate-50 inline-flex items-center gap-1.5"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  Muat Ulang
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
              <div className="bg-white rounded-2xl border border-slate-200/80 p-4 sm:p-5">
                <div className="flex items-center justify-between text-xs text-[#525866] font-semibold">
                  <span>Daftar Akun</span>
                  <Users className="w-4 h-4 text-[#2563EB]" />
                </div>
                <p className="text-2xl font-extrabold font-telemetry text-[#1E2030] mt-2">
                  {data.registered_users || 0}
                </p>
                <p className="text-[11px] text-slate-500 mt-0.5">Total order: {data.counts?.total || 0}</p>
              </div>

              <div className="bg-white rounded-2xl border border-slate-200/80 p-4 sm:p-5">
                <div className="flex items-center justify-between text-xs text-[#525866] font-semibold">
                  <span>Transaksi Lunas</span>
                  <CheckCircle2 className="w-4 h-4 text-[#15803D]" />
                </div>
                <p className="text-2xl font-extrabold font-telemetry text-[#15803D] mt-2">
                  {data.counts?.PAID || 0}
                </p>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  Omzet: {formatRupiah(data.paid_revenue || 0)}
                </p>
              </div>

              <div className="bg-white rounded-2xl border border-slate-200/80 p-4 sm:p-5">
                <div className="flex items-center justify-between text-xs text-[#525866] font-semibold">
                  <span>Belum Lunas</span>
                  <Clock className="w-4 h-4 text-[#D97706]" />
                </div>
                <p className="text-2xl font-extrabold font-telemetry text-[#1E2030] mt-2">
                  {(data.counts?.PENDING || 0) + (data.counts?.WAITING_VERIFICATION || 0)}
                </p>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  Verifikasi: {data.counts?.WAITING_VERIFICATION || 0} · Pending: {data.counts?.PENDING || 0}
                </p>
              </div>

              <div className="bg-white rounded-2xl border border-[#A7F3D0] bg-[#ECFDF5]/60 p-4 sm:p-5">
                <div className="flex items-center justify-between text-xs text-[#15803D] font-bold">
                  <span>Estimasi Komisi</span>
                  <Wallet className="w-4 h-4 text-[#15803D]" />
                </div>
                <p className="text-2xl font-extrabold font-telemetry text-[#15803D] mt-2">
                  {formatRupiah(data.estimated_commission || 0)}
                </p>
                <p className="text-[11px] text-[#15803D]/80 mt-0.5">
                  {data.referral.commission_percent}% dari transaksi lunas
                </p>
              </div>
            </div>

            <div className="bg-white rounded-3xl border border-slate-200/80 shadow-sm overflow-hidden">
              <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between gap-2">
                <div>
                  <h2 className="text-sm sm:text-base font-extrabold text-[#1E2030]">
                    Riwayat Transaksi Terbaru
                  </h2>
                  <p className="text-[11px] text-slate-500">
                    Menampilkan maksimal 50 transaksi terbaru (data pribadi peserta disamarkan).
                  </p>
                </div>
                {data.generated_at && (
                  <span className="text-[11px] text-slate-400">
                    Diperbarui: {formatDate(data.generated_at)}
                  </span>
                )}
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs sm:text-sm">
                  <thead>
                    <tr className="bg-[#F8FAFC] text-[#525866] text-[11px] uppercase tracking-wider border-b border-slate-200">
                      <th className="p-3.5 font-bold">Peserta</th>
                      <th className="p-3.5 font-bold">Batch &amp; Paket</th>
                      <th className="p-3.5 font-bold">Nominal</th>
                      <th className="p-3.5 font-bold">Status</th>
                      <th className="p-3.5 font-bold">Waktu</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {(!data.items || data.items.length === 0) ? (
                      <tr>
                        <td colSpan="5" className="p-8 text-center text-slate-500 text-sm">
                          Belum ada transaksi yang tercatat dari kode referal ini.
                        </td>
                      </tr>
                    ) : (
                      data.items.map((item) => {
                        const st = STATUS_META[item.status] || { label: item.status, variant: 'gray' };
                        return (
                          <tr key={item.id} className="hover:bg-[#F8FAFC]/70">
                            <td className="p-3.5">
                              <p className="font-bold text-[#1E2030]">{item.participant_name}</p>
                              <p className="text-[11px] text-slate-500 font-telemetry">{item.participant_email}</p>
                            </td>
                            <td className="p-3.5">
                              <p className="font-semibold text-[#1E2030]">{item.batch_name}</p>
                              <p className="text-[11px] text-slate-500">
                                {item.package_plan === 'MODUL_SERTIFIKAT' ? 'Modul & Sertifikat' : 'Reguler'}
                              </p>
                            </td>
                            <td className="p-3.5 font-bold font-telemetry text-[#1E2030] whitespace-nowrap">
                              {formatRupiah(item.total_amount)}
                            </td>
                            <td className="p-3.5 whitespace-nowrap">
                              <Badge variant={st.variant}>{st.label}</Badge>
                            </td>
                            <td className="p-3.5 text-xs text-slate-500 whitespace-nowrap">
                              {formatDate(item.paid_at || item.created_at)}
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </>
        )}
      </main>
    </div>
  );
}
