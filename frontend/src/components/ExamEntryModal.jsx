import React, { useState } from 'react';
import { X, KeyRound, Loader2, ShieldCheck } from 'lucide-react';
import api from '../services/api';
import { formatTimeShort } from '../utils/formatters';

export default function ExamEntryModal({ reg, onClose, onSuccess }) {
  const [participantToken, setParticipantToken] = useState('');
  const [accessCode, setAccessCode] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  if (!reg) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!participantToken.trim() || !accessCode.trim()) {
      setError('Masukkan Token Peserta dan Kode Akses Batch.');
      return;
    }
    setSubmitting(true);
    setError('');
    try {
      const res = await api.post(`/exams/start/${reg.id}`, {
        participant_token: participantToken.trim().toUpperCase(),
        access_code: accessCode.trim().toUpperCase(),
      });
      onSuccess(res.data.data);
    } catch (err) {
      setError(err.response?.data?.message || 'Gagal memverifikasi akses ujian.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/55 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="exam-entry-title"
    >
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-md bg-white rounded-3xl border border-slate-200 shadow-2xl p-6 space-y-5"
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-[#2563EB]">
              Verifikasi Ruang Ujian
            </p>
            <h3 id="exam-entry-title" className="font-extrabold text-lg text-[#1E2030] mt-0.5">
              Masuk Ruang Ujian CAT
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup modal"
            className="inline-flex items-center justify-center w-9 h-9 rounded-full bg-slate-100 text-[#525866] hover:bg-slate-200"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 rounded-2xl bg-[#F4F8FF] border border-[#DBEAFE] text-xs space-y-1">
          <p className="font-extrabold text-[#1E2030] text-sm">{reg.batch?.name || 'Tryout SKD CPNS'}</p>
          <p className="text-[#525866] font-telemetry">
            {reg.batch?.exam_date} · {formatTimeShort(reg.batch?.start_time)}–{formatTimeShort(reg.batch?.end_time)} WIB
          </p>
          <p className="text-[#525866] font-telemetry">
            No. Peserta: <strong className="text-[#1E2030]">{reg.registration_code}</strong>
          </p>
        </div>

        <div className="space-y-3.5">
          <div>
            <label htmlFor="entry-participant-token" className="block text-xs font-bold text-[#1E2030] mb-1.5">
              Token Peserta <span className="font-normal text-[#525866]">(unik per peserta & jadwal)</span>
            </label>
            <div className="relative">
              <KeyRound className="w-4 h-4 text-[#2563EB] absolute left-3.5 top-1/2 -translate-y-1/2" aria-hidden="true" />
              <input
                id="entry-participant-token"
                type="text"
                value={participantToken}
                onChange={(e) => {
                  setParticipantToken(e.target.value.toUpperCase());
                  setError('');
                }}
                placeholder="Contoh: TK-A1B2C3"
                autoFocus
                className="w-full min-h-[44px] pl-10 pr-3 rounded-xl border border-slate-200 text-sm uppercase font-telemetry focus:border-[#2563EB] outline-none"
              />
            </div>
          </div>

          <div>
            <label htmlFor="entry-access-code" className="block text-xs font-bold text-[#1E2030] mb-1.5">
              Kode Akses Batch <span className="font-normal text-[#525866]">(sama untuk 1 batch)</span>
            </label>
            <div className="relative">
              <ShieldCheck className="w-4 h-4 text-[#2563EB] absolute left-3.5 top-1/2 -translate-y-1/2" aria-hidden="true" />
              <input
                id="entry-access-code"
                type="text"
                value={accessCode}
                onChange={(e) => {
                  setAccessCode(e.target.value.toUpperCase());
                  setError('');
                }}
                placeholder="Contoh: BC-XXXXXX"
                className="w-full min-h-[44px] pl-10 pr-3 rounded-xl border border-slate-200 text-sm uppercase font-telemetry focus:border-[#2563EB] outline-none"
              />
            </div>
          </div>

          {(reg.participant_token || reg.batch?.access_code) && (
            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200/80 text-[11px] text-[#525866] space-y-0.5">
              <p className="font-semibold text-[#1E2030]">Akses Anda (terkirim juga ke email):</p>
              <p className="font-telemetry">
                Token Peserta: <strong className="text-[#1D4ED8]">{reg.participant_token || '-'}</strong> · Kode Akses:{' '}
                <strong className="text-[#0F766E]">{reg.batch?.access_code || '-'}</strong>
              </p>
            </div>
          )}

          {error && (
            <div className="p-3 rounded-xl bg-[#FEE2E2] border border-[#FECACA] text-xs font-semibold text-[#B91C1C]">
              {error}
            </div>
          )}
        </div>

        <div className="flex justify-end gap-2.5 pt-1">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] px-5 rounded-full border border-slate-200 text-[#1E2030] text-xs sm:text-sm font-bold hover:bg-slate-50"
          >
            Batal
          </button>
          <button
            type="submit"
            disabled={submitting}
            className="min-h-[44px] px-6 rounded-full bg-[#2563EB] text-white text-xs sm:text-sm font-bold hover:bg-[#1D4ED8] disabled:opacity-60 inline-flex items-center gap-2 transition-colors"
          >
            {submitting && <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />}
            <span>{submitting ? 'Memverifikasi...' : 'Masuk Ujian'}</span>
          </button>
        </div>
      </form>
    </div>
  );
}
