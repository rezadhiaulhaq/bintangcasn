import React, { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Clock, Copy, Check, QrCode
} from 'lucide-react';
import DashboardLayout from '../../layouts/DashboardLayout';
import Pagination from '../../components/Pagination';
import QrisPaymentModal from '../../components/QrisPaymentModal';
import api from '../../services/api';
import { getSocket } from '../../services/socket';
import { useAuth } from '../../contexts/AuthContext';
import { formatRupiah, formatSeconds } from '../../utils/formatters';
import { participantNav } from './participantNav';

function getPaymentStatusMeta(status) {
  switch (status) {
    case 'PAID':
      return { label: 'Lunas', cls: 'bg-[#ECFDF5] text-[#15803D] border-[#A7F3D0]' };
    case 'WAITING_VERIFICATION':
      return { label: 'Menunggu Verifikasi', cls: 'bg-[#EFF6FF] text-[#1D4ED8] border-[#DBEAFE]' };
    case 'PENDING':
      return { label: 'Menunggu Bayar', cls: 'bg-[#FEF9C3] text-[#854D0E] border-[#FDE047]' };
    case 'REJECTED':
      return { label: 'Ditolak', cls: 'bg-[#FEE2E2] text-[#B91C1C] border-[#FECACA]' };
    case 'EXPIRED':
      return { label: 'Kedaluwarsa', cls: 'bg-slate-100 text-[#525866] border-slate-200' };
    default:
      return { label: status, cls: 'bg-slate-100 text-[#525866] border-slate-200' };
  }
}

export default function ParticipantPaymentsPage() {
  const { refreshParticipantAccess } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const [payments, setPayments] = useState([]);
  const [qrisInfo, setQrisInfo] = useState({});
  const [copiedId, setCopiedId] = useState(null);
  const [nowMs, setNowMs] = useState(Date.now());
  const [feedback, setFeedback] = useState(null);
  const [detailPaymentId, setDetailPaymentId] = useState(null);
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [page, setPage] = useState(1);
  const perPage = 8;

  const load = async () => {
    const [pRes, qRes] = await Promise.all([api.get('/payments/my'), api.get('/payments/qris-info')]);
    const list = pRes.data.data || [];
    setPayments(list);
    setQrisInfo(qRes.data.data || {});
    const targetPayId = searchParams.get('payment');
    if (targetPayId) {
      const target = list.find((item) => item.id === targetPayId);
      if (target) setDetailPaymentId(target.id);
      setSearchParams({}, { replace: true });
    }
  };

  const loadRef = useRef(load);
  loadRef.current = load;

  useEffect(() => {
    load();
    const timer = setInterval(() => setNowMs(Date.now()), 1000);
    const socket = getSocket();
    const onPaymentChanged = () => loadRef.current();
    socket.on('payment:status_changed', onPaymentChanged);
    return () => {
      clearInterval(timer);
      socket.off('payment:status_changed', onPaymentChanged);
    };
  }, []);

  const handleCopyNominal = async (paymentId, amount) => {
    try {
      await navigator.clipboard.writeText(String(amount));
      setCopiedId(paymentId);
      setTimeout(() => setCopiedId((cur) => (cur === paymentId ? null : cur)), 2000);
    } catch {
      setFeedback({ type: 'error', text: `Silakan salin nominal manual: ${amount}` });
    }
  };

  const filteredPayments = payments.filter((p) => {
    if (statusFilter === 'PENDING') return ['PENDING', 'WAITING_VERIFICATION', 'REJECTED'].includes(p.status);
    if (statusFilter === 'PAID') return p.status === 'PAID';
    if (statusFilter === 'EXPIRED') return ['EXPIRED', 'CANCELLED'].includes(p.status);
    return true;
  });
  const detailPayment = payments.find((p) => p.id === detailPaymentId) || null;

  return (
    <DashboardLayout title="Pembayaran Saya" navItems={participantNav}>
      <div className="space-y-5">
        {feedback && (
          <div className={`p-3.5 rounded-2xl border text-sm font-medium ${
            feedback.type === 'success'
              ? 'bg-[#ECFDF5] border-[#A7F3D0] text-[#15803D]'
              : 'bg-[#FEE2E2] border-[#FECACA] text-[#B91C1C]'
          }`}>
            {feedback.text}
          </div>
        )}

        {/* Filter Bar */}
        <div className="bg-white p-4 sm:p-5 rounded-2xl border border-slate-200 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="font-extrabold text-[#1E2030]">Riwayat Transaksi & Pembayaran</h3>
            <p className="text-xs text-[#525866] mt-0.5">
              Klik <strong>Detail</strong> pada transaksi untuk melihat kode QRIS dan rincian pembayaran.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            {[
              { k: 'ALL', l: 'Semua' },
              { k: 'PENDING', l: 'Menunggu Bayar' },
              { k: 'PAID', l: 'Lunas' },
              { k: 'EXPIRED', l: 'Kedaluwarsa' },
            ].map((tab) => (
              <button
                key={tab.k}
                type="button"
                onClick={() => { setStatusFilter(tab.k); setPage(1); }}
                className={`min-h-[36px] px-3.5 rounded-full text-xs font-bold border transition-colors ${
                  statusFilter === tab.k
                    ? 'bg-[#2563EB] text-white border-[#2563EB]'
                    : 'bg-[#F8FAFC] text-[#525866] border-slate-200 hover:text-[#1E2030]'
                }`}
              >
                {tab.l}
              </button>
            ))}
          </div>
        </div>

        {/* Payments List */}
        {filteredPayments.length === 0 ? (
          <div className="bg-white p-10 rounded-2xl border border-slate-200 text-center text-sm text-[#525866]">
            Belum ada riwayat transaksi pada filter ini.
          </div>
        ) : (
          <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
            <ul className="divide-y divide-slate-100">
              {filteredPayments.slice((page - 1) * perPage, page * perPage).map((p) => {
                const expMs = p.expires_at ? new Date(p.expires_at).getTime() : 0;
                const leftSec = p.status === 'PENDING' && expMs > nowMs ? Math.floor((expMs - nowMs) / 1000) : 0;
                const statusMeta = getPaymentStatusMeta(p.status);
                const needsPayment = ['PENDING', 'REJECTED'].includes(p.status);

                return (
                  <li
                    key={p.id}
                    onClick={() => setDetailPaymentId(p.id)}
                    className="p-4 sm:p-5 flex flex-col md:flex-row md:items-center justify-between gap-4 hover:bg-[#F8FAFC]/70 transition-colors cursor-pointer"
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-xs font-telemetry font-bold text-[#525866]">{p.transaction_code}</span>
                        <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${statusMeta.cls}`}>
                          {statusMeta.label}
                        </span>
                        {p.package_plan === 'MODUL_SERTIFIKAT' && (
                          <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-[#EFF6FF] text-[#1D4ED8] border border-[#DBEAFE]">
                            Bundle Modul &amp; Sertifikat
                          </span>
                        )}
                        {p.status === 'PENDING' && expMs > 0 && (
                          <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-telemetry font-bold border ${
                            leftSec > 0
                              ? 'bg-[#FEF9C3] text-[#854D0E] border-[#FDE047]'
                              : 'bg-[#FEE2E2] text-[#B91C1C] border-[#FECACA]'
                          }`}>
                            <Clock className="w-3 h-3" />
                            {leftSec > 0 ? `Sisa ${formatSeconds(leftSec)}` : 'Kedaluwarsa'}
                          </span>
                        )}
                      </div>
                      <h4 className="font-extrabold text-[#1E2030] text-sm sm:text-base truncate">
                        {p.batch?.name} <span className="font-telemetry font-semibold text-[#525866] text-xs">({p.batch?.exam_date})</span>
                      </h4>
                      <p className="text-xs text-[#525866] font-telemetry">
                        Total Transfer (kode unik +{p.unique_code}):{' '}
                        <strong className="text-[#1D4ED8] text-sm">{formatRupiah(p.total_amount)}</strong>
                      </p>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleCopyNominal(p.id, p.total_amount);
                        }}
                        className="min-h-[38px] px-3.5 rounded-full bg-white border border-slate-200 text-xs font-bold text-[#525866] hover:bg-slate-50 inline-flex items-center gap-1.5"
                      >
                        {copiedId === p.id ? <><Check className="w-3.5 h-3.5 text-[#15803D]" /> Tersalin</> : <><Copy className="w-3.5 h-3.5" /> Salin Nominal</>}
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setDetailPaymentId(p.id);
                        }}
                        className={`min-h-[38px] px-4 rounded-full text-xs font-bold inline-flex items-center gap-1.5 transition-colors ${
                          needsPayment
                            ? 'bg-[#2563EB] text-white hover:bg-[#1D4ED8]'
                            : 'border border-slate-200 bg-white text-[#1E2030] hover:bg-slate-50'
                        }`}
                      >
                        <QrCode className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>{needsPayment ? 'Bayar & QRIS' : 'Detail'}</span>
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
            <div className="border-t border-slate-100">
              <Pagination
                page={page}
                totalPages={Math.max(1, Math.ceil(filteredPayments.length / perPage))}
                total={filteredPayments.length}
                onPageChange={setPage}
              />
            </div>
          </div>
        )}
      </div>

      {detailPayment && (
        <QrisPaymentModal
          payment={detailPayment}
          qrisInfo={qrisInfo}
          onClose={() => setDetailPaymentId(null)}
          onUpdated={async (action, _updatedPayment, message) => {
            await Promise.all([load(), refreshParticipantAccess()]);
            if (action === 'uploaded') {
              setFeedback({
                type: 'success',
                text: 'Bukti pembayaran berhasil diunggah. Menunggu verifikasi admin.',
              });
            } else if (action === 'cancelled') {
              setFeedback({
                type: 'success',
                text: message || 'Reservasi berhasil dibatalkan.',
              });
            } else if (action === 'paid') {
              setFeedback({
                type: 'success',
                text: 'Pembayaran terkonfirmasi otomatis!',
              });
            }
          }}
        />
      )}
    </DashboardLayout>
  );
}

