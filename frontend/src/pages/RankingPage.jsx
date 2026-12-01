import React, { useEffect, useState } from 'react';
import { Trophy, Search } from 'lucide-react';
import api from '../services/api';
import DashboardLayout from '../layouts/DashboardLayout';
import Badge from '../components/Badge';
import Pagination from '../components/Pagination';
import { useAuth } from '../contexts/AuthContext';
import { participantNav } from './ParticipantDashboard';

export default function RankingPage() {
  const { user } = useAuth();
  const [batches, setBatches] = useState([]);
  const [periods, setPeriods] = useState([]);
  const [mode, setMode] = useState('BATCH');
  const [selectedId, setSelectedId] = useState('');
  const [rows, setRows] = useState([]);
  const [search, setSearch] = useState('');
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

  const myRow = rows.find((r) => r.user_id === user?.id);
  const filteredRows = search.trim()
    ? rows.filter((r) => String(r.full_name || '').toLowerCase().includes(search.trim().toLowerCase()))
    : rows;

  const totalPages = Math.max(1, Math.ceil(filteredRows.length / perPage));
  const pagedRows = filteredRows.slice((page - 1) * perPage, page * perPage);

  const handleModeChange = (nextMode) => {
    setMode(nextMode);
    if (nextMode === 'BATCH' && batches[0]) setSelectedId(batches[0].id);
    if (nextMode === 'PERIOD' && periods[0]) setSelectedId(periods[0].id);
  };

  return (
    <DashboardLayout title="Peringkat & Leaderboard" navItems={participantNav}>
      <div className="space-y-5">
        {myRow && (
          <div className="bg-gradient-to-r from-blue-700 to-indigo-700 text-white rounded-2xl p-5 flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-xl bg-white/15 flex items-center justify-center">
                <Trophy className="w-6 h-6 text-amber-300" />
              </div>
              <div>
                <p className="text-xs text-blue-100 font-semibold uppercase tracking-wide">Peringkat Anda</p>
                <p className="text-2xl font-extrabold">
                  #{myRow.rank} <span className="text-sm font-normal text-blue-100">dari {rows.length} Peserta</span>
                </p>
              </div>
            </div>
            <div className="flex items-center gap-4 text-sm">
              <div><span className="text-blue-200 text-xs block">TWK</span><strong>{myRow.twk_score}</strong></div>
              <div><span className="text-blue-200 text-xs block">TIU</span><strong>{myRow.tiu_score}</strong></div>
              <div><span className="text-blue-200 text-xs block">TKP</span><strong>{myRow.tkp_score}</strong></div>
              <div><span className="text-blue-200 text-xs block">Total</span><strong className="text-lg text-amber-300">{myRow.total_score}</strong></div>
            </div>
          </div>
        )}

        <div className="bg-white p-4 rounded-xl border border-slate-200 flex flex-wrap items-center justify-between gap-3">
          <div className="flex gap-2">
            <button
              onClick={() => handleModeChange('BATCH')}
              className={`px-4 py-2 rounded-lg text-sm font-semibold ${mode === 'BATCH' ? 'bg-blue-600 text-white' : 'bg-slate-100 text-slate-700'}`}
            >
              Ranking Per Batch
            </button>
            <button
              onClick={() => handleModeChange('PERIOD')}
              className={`px-4 py-2 rounded-lg text-sm font-semibold ${mode === 'PERIOD' ? 'bg-blue-600 text-white' : 'bg-slate-100 text-slate-700'}`}
            >
              Ranking Keseluruhan Periode
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => { setSearch(e.target.value); setPage(1); }}
                placeholder="Cari nama peserta..."
                className="pl-9 pr-3 py-2 rounded-lg border border-slate-300 text-sm"
              />
            </div>
            <select
              value={selectedId}
              onChange={(e) => setSelectedId(e.target.value)}
              className="px-3.5 py-2 rounded-lg border border-slate-300 text-sm"
            >
              {mode === 'BATCH'
                ? batches.map((b) => <option key={b.id} value={b.id}>{b.name} ({b.exam_date})</option>)
                : periods.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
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
                <th className="p-4">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {pagedRows.length === 0 ? (
                <tr><td colSpan="7" className="p-8 text-center text-slate-500">Belum ada data hasil ujian untuk pilihan ini.</td></tr>
              ) : pagedRows.map((r) => {
                const isMe = r.user_id === user?.id;
                return (
                  <tr key={r.user_id} className={isMe ? 'bg-blue-50/90 font-semibold' : ''}>
                    <td className="p-4 font-extrabold text-slate-900">#{r.rank}</td>
                    <td className="p-4 font-semibold">
                      {r.full_name}
                      {isMe && <span className="ml-2 text-[10px] px-2 py-0.5 rounded-full bg-blue-600 text-white font-bold">Anda</span>}
                    </td>
                    <td className="p-4">{r.twk_score}</td>
                    <td className="p-4">{r.tiu_score}</td>
                    <td className="p-4">{r.tkp_score}</td>
                    <td className="p-4 font-bold text-blue-700">{r.total_score}</td>
                    <td className="p-4">
                      <Badge variant={r.passed_all ? 'green' : 'yellow'}>
                        {r.passed_all ? 'Memenuhi PG' : 'Belum Memenuhi'}
                      </Badge>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          <Pagination page={page} totalPages={totalPages} total={filteredRows.length} onPageChange={setPage} />
        </div>
      </div>
    </DashboardLayout>
  );
}
