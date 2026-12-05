import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { FileText, TrendingUp } from 'lucide-react';
import { LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid, Legend } from 'recharts';
import DashboardLayout from '../../layouts/DashboardLayout';
import Pagination from '../../components/Pagination';
import api from '../../services/api';
import { participantNav } from './participantNav';

export default function ParticipantHistoryPage() {
  const [results, setResults] = useState([]);
  const [passFilter, setPassFilter] = useState('ALL');
  const [page, setPage] = useState(1);
  const perPage = 10;

  useEffect(() => {
    api.get('/exams/my-history').then((res) => setResults(res.data.data || [])).catch(() => {});
  }, []);

  const chartData = [...results]
    .reverse()
    .map((r, idx) => ({
      shortLabel: `TO #${idx + 1}`,
      fullName: `${r.batch?.name || `Tryout ${idx + 1}`} (${r.batch?.exam_date || '-'})`,
      Total: r.total_score,
      TWK: r.twk_score,
      TIU: r.tiu_score,
      TKP: r.tkp_score,
    }));

  const filteredResults = results.filter((r) => {
    if (passFilter === 'PASS') return r.passed_all;
    if (passFilter === 'FAIL') return !r.passed_all;
    return true;
  });

  return (
    <DashboardLayout title="Riwayat & Hasil Tryout" navItems={participantNav}>
      <div className="space-y-5">
        {chartData.length > 0 && (
          <div className="bg-white p-6 rounded-2xl border border-slate-200">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
              <h3 className="font-extrabold text-[#1E2030] flex items-center gap-2">
                <TrendingUp className="w-4 h-4 text-[#2563EB]" /> Grafik Progres Skor Antar Tryout
              </h3>
              <span className="text-xs text-[#525866] font-telemetry">{chartData.length} sesi tercatat</span>
            </div>
            <div className="h-56">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={chartData} margin={{ top: 8, right: 20, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E2E8F0" />
                  <XAxis
                    dataKey="shortLabel"
                    padding={{ left: 20, right: 20 }}
                    tick={{ fill: '#525866', fontSize: 11, fontWeight: 600 }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis
                    domain={[0, 550]}
                    tick={{ fill: '#525866', fontSize: 11 }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip
                    labelFormatter={(_, payload) => payload?.[0]?.payload?.fullName || ''}
                    contentStyle={{ borderRadius: '12px', borderColor: '#E2E8F0', fontSize: '12px' }}
                  />
                  <Legend wrapperStyle={{ fontSize: '12px', paddingTop: '8px' }} />
                  <Line type="linear" dataKey="Total" stroke="#2563EB" strokeWidth={2.5} dot={{ r: 4, fill: '#2563EB' }} activeDot={{ r: 6 }} />
                  <Line type="linear" dataKey="TWK" stroke="#15803D" strokeWidth={2} dot={{ r: 3 }} />
                  <Line type="linear" dataKey="TIU" stroke="#D97706" strokeWidth={2} dot={{ r: 3 }} />
                  <Line type="linear" dataKey="TKP" stroke="#0F766E" strokeWidth={2} dot={{ r: 3 }} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>
        )}

        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
          <div className="p-4 sm:px-6 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3">
            <h3 className="font-extrabold text-[#1E2030]">Daftar Riwayat Ujian</h3>
            <div className="flex items-center gap-1.5">
              {[
                { k: 'ALL', l: 'Semua' },
                { k: 'PASS', l: 'Memenuhi PG' },
                { k: 'FAIL', l: 'Belum Memenuhi' },
              ].map((tab) => (
                <button
                  key={tab.k}
                  type="button"
                  onClick={() => { setPassFilter(tab.k); setPage(1); }}
                  className={`min-h-[34px] px-3.5 rounded-full text-xs font-bold border transition-colors ${
                    passFilter === tab.k
                      ? 'bg-[#2563EB] text-white border-[#2563EB]'
                      : 'bg-[#F8FAFC] text-[#525866] border-slate-200 hover:text-[#1E2030]'
                  }`}
                >
                  {tab.l}
                </button>
              ))}
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-[#F8FAFC] text-xs font-bold text-[#525866] border-b border-slate-200">
                <tr>
                  <th className="py-3.5 px-5">Batch</th>
                  <th className="py-3.5 px-4 text-center">TWK</th>
                  <th className="py-3.5 px-4 text-center">TIU</th>
                  <th className="py-3.5 px-4 text-center">TKP</th>
                  <th className="py-3.5 px-4 text-center">Total</th>
                  <th className="py-3.5 px-4">Ambang Batas</th>
                  <th className="py-3.5 px-5 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredResults.length === 0 ? (
                  <tr>
                    <td colSpan="7" className="p-8 text-center text-[#525866]">
                      Belum ada riwayat ujian pada filter ini.
                    </td>
                  </tr>
                ) : filteredResults.slice((page - 1) * perPage, page * perPage).map((r) => (
                  <tr key={r.id} className="hover:bg-[#F8FAFC]/60 transition-colors">
                    <td className="py-3.5 px-5">
                      <span className="font-bold text-[#1E2030] block">{r.batch?.name}</span>
                      <span className="text-xs text-[#525866] font-telemetry">{r.batch?.exam_date}</span>
                    </td>
                    <td className="py-3.5 px-4 text-center font-telemetry text-[#1E2030]">{r.twk_score}</td>
                    <td className="py-3.5 px-4 text-center font-telemetry text-[#1E2030]">{r.tiu_score}</td>
                    <td className="py-3.5 px-4 text-center font-telemetry text-[#1E2030]">{r.tkp_score}</td>
                    <td className="py-3.5 px-4 text-center font-telemetry font-extrabold text-[#1D4ED8]">{r.total_score}</td>
                    <td className="py-3.5 px-4">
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
                    <td className="py-3.5 px-5 text-right">
                      <Link
                        to={`/exam/result/${r.attempt_id}`}
                        className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#EFF6FF] text-[#1D4ED8] border border-[#DBEAFE] text-xs font-bold hover:bg-[#DBEAFE]/70 transition-colors whitespace-nowrap"
                      >
                        <FileText className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Detail & Pembahasan</span>
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="border-t border-slate-100">
            <Pagination
              page={page}
              totalPages={Math.max(1, Math.ceil(filteredResults.length / perPage))}
              total={filteredResults.length}
              onPageChange={setPage}
            />
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
}

