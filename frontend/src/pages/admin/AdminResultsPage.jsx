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

export default function AdminResultsPage() {
  const [batches, setBatches] = useState([]);
  const [periods, setPeriods] = useState([]);
  const [mode, setMode] = useState('BATCH');
  const [selectedId, setSelectedId] = useState('');
  const [rows, setRows] = useState([]);
  const [typeFilter, setTypeFilter] = useState('ALL'); // 'ALL' | 'REAL' | 'DUMMY'
  const [page, setPage] = useState(1);
  const perPage = 20;

  useEffect(() => {
    Promise.all([api.get('/batches'), api.get('/periods')]).then(([bRes, pRes]) => {
      const bList = bRes.data.data || [];
      const pList = pRes.data.data || [];
      setBatches(bList);
      setPeriods(pList);
      if (bList[0]) setSelectedId(bList[0].id);
    });
  }, []);

  useEffect(() => {
    if (!selectedId) return;
    setPage(1);
    const url = mode === 'BATCH' ? `/rankings/batch/${selectedId}` : `/rankings/period/${selectedId}`;
    api.get(url).then((res) => setRows(res.data.data || [])).catch(() => setRows([]));
  }, [mode, selectedId]);

  const realCount = rows.filter((r) => !r.is_dummy).length;
  const dummyCount = rows.filter((r) => r.is_dummy).length;
  const visibleRows = rows.filter((r) => {
    if (typeFilter === 'REAL') return !r.is_dummy;
    if (typeFilter === 'DUMMY') return Boolean(r.is_dummy);
    return true;
  });
  const totalPages = Math.max(1, Math.ceil(visibleRows.length / perPage));
  const pagedRows = visibleRows.slice((page - 1) * perPage, page * perPage);

  return (
    <DashboardLayout title="Hasil Ujian & Ranking Peserta" navItems={adminNav}>
      <div className="space-y-5">
        <div className="bg-white p-4 rounded-xl border border-slate-200 flex flex-wrap items-center justify-between gap-3">
          <div className="flex gap-2 flex-wrap">
            <button
              onClick={() => { setMode('BATCH'); if (batches[0]) setSelectedId(batches[0].id); }}
              className={`px-4 py-2 rounded-lg text-xs font-bold ${mode === 'BATCH' ? 'bg-blue-600 text-white' : 'bg-slate-100 text-slate-700'}`}
            >
              Per Batch
            </button>
            <button
              onClick={() => { setMode('PERIOD'); if (periods[0]) setSelectedId(periods[0].id); }}
              className={`px-4 py-2 rounded-lg text-xs font-bold ${mode === 'PERIOD' ? 'bg-blue-600 text-white' : 'bg-slate-100 text-slate-700'}`}
            >
              Keseluruhan Periode
            </button>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            {dummyCount > 0 && (
              <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1 text-xs font-bold">
                {[
                  { key: 'ALL', label: `Semua (${rows.length})` },
                  { key: 'REAL', label: `Real (${realCount})` },
                  { key: 'DUMMY', label: `Dummy (${dummyCount})` },
                ].map((opt) => (
                  <button
                    key={opt.key}
                    type="button"
                    onClick={() => { setTypeFilter(opt.key); setPage(1); }}
                    className={`px-2.5 py-1 rounded-md transition-colors ${
                      typeFilter === opt.key ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            )}
            <select value={selectedId} onChange={(e) => setSelectedId(e.target.value)} className="px-3 py-2 rounded-lg border border-slate-300 text-sm">
              {mode === 'BATCH'
                ? batches.map((b) => <option key={b.id} value={b.id}>{b.name} ({b.exam_date})</option>)
                : periods.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
            {selectedId && (
              <button
                onClick={() =>
                  downloadProtectedExcel(
                    mode === 'BATCH' ? `/admin/export/batch-ranking/${selectedId}` : `/admin/export/period-ranking/${selectedId}`,
                    mode === 'BATCH' ? 'ranking_batch.xlsx' : 'ranking_periode.xlsx'
                  )
                }
                className="px-4 py-2 rounded-lg bg-emerald-600 text-white text-xs font-bold flex items-center gap-1.5"
              >
                <Download className="w-4 h-4" /> Export Excel
              </button>
            )}
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
              <tr>
                <th className="p-4">Rank</th>
                <th className="p-4">Nama Peserta</th>
                <th className="p-4">TWK</th>
                <th className="p-4">TIU</th>
                <th className="p-4">TKP</th>
                <th className="p-4">Total</th>
                <th className="p-4">Waktu</th>
                <th className="p-4">Status PG</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {pagedRows.length === 0 ? (
                <tr><td colSpan="8" className="p-8 text-center text-slate-500">Belum ada hasil ujian pada pilihan ini.</td></tr>
              ) : pagedRows.map((r) => (
                <tr key={r.user_id}>
                  <td className="p-4 font-extrabold text-slate-900">#{r.rank}</td>
                  <td className="p-4">
                    <div className="flex items-center gap-2 flex-wrap">
                      <p className="font-semibold">{r.full_name}</p>
                      {r.is_dummy && (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800 border border-amber-200">
                          DUMMY
                        </span>
                      )}
                    </div>
                    {r.email && <p className="text-xs text-slate-500">{r.email} • {r.whatsapp}</p>}
                  </td>
                  <td className="p-4">{r.twk_score}</td>
                  <td className="p-4">{r.tiu_score}</td>
                  <td className="p-4">{r.tkp_score}</td>
                  <td className="p-4 font-bold text-blue-700">{r.total_score}</td>
                  <td className="p-4 text-xs text-slate-500">{Math.floor((r.completion_seconds || 0) / 60)}m {(r.completion_seconds || 0) % 60}d</td>
                  <td className="p-4">
                    <Badge variant={r.passed_all ? 'green' : 'yellow'}>
                      {r.passed_all ? 'Memenuhi PG' : 'Belum Memenuhi'}
                    </Badge>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <Pagination page={page} totalPages={totalPages} total={visibleRows.length} onPageChange={setPage} />
        </div>
      </div>
    </DashboardLayout>
  );
}

