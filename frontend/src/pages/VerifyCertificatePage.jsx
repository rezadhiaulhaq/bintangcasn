import React, { useEffect, useState } from 'react';
import { useParams, useSearchParams, Link } from 'react-router-dom';
import { ShieldCheck, CheckCircle2, XCircle, AlertCircle } from 'lucide-react';
import api from '../services/api';
import Badge from '../components/Badge';

export default function VerifyCertificatePage() {
  const { attemptId } = useParams();
  const [params] = useSearchParams();
  const code = params.get('code') || '';
  const [state, setState] = useState({ loading: true, data: null, error: '' });

  useEffect(() => {
    const q = code ? `?code=${encodeURIComponent(code)}` : '';
    api.get(`/exams/verify-certificate/${attemptId}${q}`)
      .then((res) => setState({ loading: false, data: res.data.data, error: '' }))
      .catch((err) => setState({ loading: false, data: null, error: err.response?.data?.message || 'Sertifikat tidak valid atau tidak ditemukan.' }));
  }, [attemptId, code]);

  return (
    <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
      <div className="max-w-lg w-full bg-white rounded-2xl border border-slate-200 p-7 shadow-sm space-y-5">
        <div className="flex items-center gap-2.5 text-slate-900 font-extrabold text-lg">
          <ShieldCheck className="w-6 h-6 text-blue-600" />
          <span>Verifikasi Sertifikat Simulasi Bintang CASN</span>
        </div>

        {state.loading ? (
          <p className="text-sm text-slate-500">Memverifikasi keaslian sertifikat...</p>
        ) : state.error ? (
          <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-sm flex items-center gap-2">
            <AlertCircle className="w-5 h-5 shrink-0" />
            <span>{state.error}</span>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 flex items-center gap-2.5">
              <CheckCircle2 className="w-5 h-5 shrink-0 text-emerald-600" />
              <div className="text-sm">
                <p className="font-bold">Sertifikat Terdaftar & Valid</p>
                <p className="text-xs font-mono">{state.data.verification_code}</p>
              </div>
            </div>

            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2 text-sm">
              <div className="flex justify-between"><span className="text-slate-500">Nama Peserta</span><strong>{state.data.participant_name}</strong></div>
              <div className="flex justify-between"><span className="text-slate-500">Batch</span><strong>{state.data.batch_name} ({state.data.exam_date})</strong></div>
              <div className="flex justify-between"><span className="text-slate-500">Total Skor</span><strong className="text-blue-700 text-lg">{state.data.total_score}</strong></div>
              <div className="flex justify-between items-center">
                <span className="text-slate-500">Status PG</span>
                <Badge variant={state.data.passed_all ? 'green' : 'yellow'}>
                  {state.data.passed_all ? 'MEMENUHI PG' : 'BELUM MEMENUHI'}
                </Badge>
              </div>
            </div>

            {Array.isArray(state.data.category_breakdown) && state.data.category_breakdown.length > 0 && (
              <div className="grid grid-cols-3 gap-2 text-center text-xs">
                {state.data.category_breakdown.map((c) => (
                  <div key={c.category_code} className="p-2.5 rounded-xl border border-slate-200">
                    <p className="font-bold text-blue-700">{c.category_code}</p>
                    <p className="text-lg font-extrabold text-slate-900">{c.score}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        <Link to="/" className="block text-center text-xs font-semibold text-blue-600 hover:underline">
          Kembali ke Beranda Platform
        </Link>
      </div>
    </div>
  );
}
