import React, { useEffect, useState } from 'react';
import { Trophy, Search } from 'lucide-react';
import api from '../services/api';
import DashboardLayout from '../layouts/DashboardLayout';
import CustomSelect from '../components/CustomSelect';
import Pagination from '../components/Pagination';
import { useAuth } from '../contexts/AuthContext';
import { participantNav } from './ParticipantDashboard';

function maskName(name) {
  return String(name || '')
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .map((word) => (word.length <= 1 ? '*' : `${word[0]}${'*'.repeat(word.length - 1)}`))
    .join(' ');
}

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
    ? rows.filter((r) => {
        const displayName = r.user_id === user?.id ? r.full_name : maskName(r.full_name);
        return String(displayName || '').toLowerCase().includes(search.trim().toLowerCase());
      })
    : rows;

  const totalPages = Math.max(1, Math.ceil(filteredRows.length / perPage));
  const pagedRows = filteredRows.slice((page - 1) * perPage, page * perPage);

  const handleModeChange = (nextMode) => {
    setMode(nextMode);
    if (nextMode === 'BATCH' && batches[0]) setSelectedId(batches[0].id);
    if (nextMode === 'PERIOD' && periods[0]) setSelectedId(periods[0].id);
  };

  const selectOptions =
    mode === 'BATCH'
      ? batches.map((b) => ({ value: String(b.id), label: `${b.name} (${b.exam_date})` }))
      : periods.map((p) => ({ value: String(p.id), label: p.name }));

  return (
    <DashboardLayout title="Peringkat & Leaderboard" navItems={participantNav}>
      <div className="space-y-5">
        {myRow && (
          <div className="bg-[#2563EB] text-white rounded-2xl p-5 sm:p-6 flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3.5">
              <div className="w-11 h-11 rounded-2xl bg-white/15 flex items-center justify-center shrink-0">
                <Trophy className="w-6 h-6 text-[#FEF08A]" />
              </div>
              <div>
                <p className="text-[11px] text-[#DBEAFE] font-bold uppercase tracking-wider">Peringkat Anda</p>
                <p className="text-2xl font-extrabold font-telemetry">
                  #{myRow.rank} <span className="text-sm font-normal text-[#DBEAFE]">dari {rows.length} Peserta</span>
                </p>
              </div>
            </div>
            <div className="flex items-center gap-5 text-sm font-telemetry">
              <div><span className="text-[#DBEAFE] text-xs block">TWK</span><strong>{myRow.twk_score}</strong></div>
              <div><span className="text-[#DBEAFE] text-xs block">TIU</span><strong>{myRow.tiu_score}</strong></div>
              <div><span className="text-[#DBEAFE] text-xs block">TKP</span><strong>{myRow.tkp_score}</strong></div>
              <div><span className="text-[#DBEAFE] text-xs block">Total</span><strong className="text-lg text-[#FEF08A]">{myRow.total_score}</strong></div>
            </div>
          </div>
        )}

        <div className="bg-white p-4 sm:p-5 rounded-2xl border border-slate-200 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => handleModeChange('BATCH')}
              className={`min-h-[38px] px-4 rounded-full text-xs font-bold border transition-colors ${
                mode === 'BATCH'
                  ? 'bg-[#2563EB] text-white border-[#2563EB]'
                  : 'bg-[#F8FAFC] text-[#525866] border-slate-200 hover:text-[#1E2030]'
              }`}
            >
              Ranking Per Batch
            </button>
            <button
              type="button"
              onClick={() => handleModeChange('PERIOD')}
              className={`min-h-[38px] px-4 rounded-full text-xs font-bold border transition-colors ${
                mode === 'PERIOD'
                  ? 'bg-[#2563EB] text-white border-[#2563EB]'
                  : 'bg-[#F8FAFC] text-[#525866] border-slate-200 hover:text-[#1E2030]'
              }`}
            >
              Ranking Keseluruhan Periode
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative">
              <Search className="w-4 h-4 text-[#525866] absolute left-3.5 top-1/2 -translate-y-1/2" aria-hidden="true" />
              <input
                type="text"
                value={search}
                onChange={(e) => { setSearch(e.target.value); setPage(1); }}
                placeholder="Cari nama peserta..."
                className="min-h-[42px] pl-10 pr-3.5 rounded-xl border border-slate-200 text-xs sm:text-sm outline-none focus:border-[#2563EB]"
              />
            </div>
            <div className="min-w-[240px]">
              <CustomSelect
                ariaLabel="Pilih Batch atau Periode"
                value={String(selectedId)}
                onChange={(val) => setSelectedId(val)}
                options={selectOptions}
              />
            </div>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-[#F8FAFC] text-xs font-bold text-[#525866] border-b border-slate-200">
                <tr>
                  <th className="py-3.5 px-5">Rank</th>
                  <th className="py-3.5 px-4">Nama Peserta</th>
                  <th className="py-3.5 px-4 text-center">TWK</th>
                  <th className="py-3.5 px-4 text-center">TIU</th>
                  <th className="py-3.5 px-4 text-center">TKP</th>
                  <th className="py-3.5 px-4 text-center">Total</th>
                  <th className="py-3.5 px-5 text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {pagedRows.length === 0 ? (
                  <tr>
                    <td colSpan="7" className="p-8 text-center text-[#525866]">
                      Belum ada data hasil ujian untuk pilihan ini.
                    </td>
                  </tr>
                ) : pagedRows.map((r) => {
                  const isMe = r.user_id === user?.id;
                  return (
                    <tr key={r.user_id} className={isMe ? 'bg-[#EFF6FF]/70' : 'hover:bg-[#F8FAFC]/60 transition-colors'}>
                      <td className="py-3.5 px-5 font-extrabold font-telemetry text-[#1E2030]">#{r.rank}</td>
                      <td className="py-3.5 px-4 font-semibold text-[#1E2030]">
                        {isMe ? r.full_name : maskName(r.full_name)}
                        {isMe && (
                          <span className="ml-2 text-[10px] px-2.5 py-0.5 rounded-full bg-[#2563EB] text-white font-bold">
                            Anda
                          </span>
                        )}
                      </td>
                      <td className="py-3.5 px-4 text-center font-telemetry text-[#1E2030]">{r.twk_score}</td>
                      <td className="py-3.5 px-4 text-center font-telemetry text-[#1E2030]">{r.tiu_score}</td>
                      <td className="py-3.5 px-4 text-center font-telemetry text-[#1E2030]">{r.tkp_score}</td>
                      <td className="py-3.5 px-4 text-center font-telemetry font-extrabold text-[#1D4ED8]">{r.total_score}</td>
                      <td className="py-3.5 px-5 text-right">
                        <span
                          className={`inline-block px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${
                            r.passed_all
                              ? 'bg-[#ECFDF5] text-[#15803D] border-[#A7F3D0]'
                              : 'bg-[#FEF9C3] text-[#854D0E] border-[#FDE047]'
                          }`}
                        >
                          {r.passed_all ? 'Memenuhi PG' : 'Belum Memenuhi'}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <div className="border-t border-slate-100">
            <Pagination page={page} totalPages={totalPages} total={filteredRows.length} onPageChange={setPage} />
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
}
