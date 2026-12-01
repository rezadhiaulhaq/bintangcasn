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

export default function AdminMonitoringPage() {
  const [data, setData] = useState({ attempts: [], violations: [], totalAttempts: 0, totalPages: 1 });
  const [batches, setBatches] = useState([]);
  const [batchId, setBatchId] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [page, setPage] = useState(1);

  const load = () =>
    api
      .get(`/admin/monitoring?batch_id=${batchId}&status=${statusFilter}&page=${page}&limit=20`)
      .then((res) => setData(res.data.data || { attempts: [], violations: [], totalAttempts: 0, totalPages: 1 }));

  useEffect(() => {
    api.get('/batches').then((res) => setBatches(res.data.data || [])).catch(() => {});
  }, []);

  useEffect(() => {
    load();
    const socket = getSocket();
    socket.on('exam:violation', load);
    socket.on('exam:participant_started', load);
    socket.on('exam:submitted', load);
    return () => {
      socket.off('exam:violation', load);
      socket.off('exam:participant_started', load);
      socket.off('exam:submitted', load);
    };
  }, [batchId, statusFilter, page]);

  return (
    <DashboardLayout title="Monitoring Ujian Realtime" navItems={adminNav}>
      <div className="space-y-5">
        <div className="bg-white p-4 rounded-xl border border-slate-200 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={batchId}
              onChange={(e) => { setBatchId(e.target.value); setPage(1); }}
              className="px-3 py-2 rounded-lg border border-slate-300 text-sm"
            >
              <option value="">Semua Batch</option>
              {batches.map((b) => (
                <option key={b.id} value={b.id}>{b.name} ({b.exam_date})</option>
              ))}
            </select>
            <select
              value={statusFilter}
              onChange={(e) => { setStatusFilter(e.target.value); setPage(1); }}
              className="px-3 py-2 rounded-lg border border-slate-300 text-sm"
            >
              <option value="">Semua Status</option>
              <option value="IN_PROGRESS">IN_PROGRESS (Sedang Ujian)</option>
              <option value="SUBMITTED">SUBMITTED (Selesai)</option>
              <option value="AUTO_SUBMITTED">AUTO_SUBMITTED</option>
              <option value="FLAGGED">FLAGGED (Ditandai)</option>
            </select>
          </div>
          <span className="text-xs text-slate-500">Total sesi: <strong>{data.totalAttempts || 0}</strong></span>
        </div>

        <div className="grid lg:grid-cols-2 gap-6">
          <div className="bg-white p-5 rounded-2xl border border-slate-200 flex flex-col justify-between">
            <div>
              <h3 className="font-bold text-slate-900 mb-3">Peserta Ujian Aktif & Terbaru</h3>
              <div className="space-y-2.5 max-h-[500px] overflow-y-auto">
                {data.attempts.length === 0 ? (
                  <p className="text-sm text-slate-500">Belum ada peserta pada filter ini.</p>
                ) : data.attempts.map((a) => (
                  <div key={a.id} className="p-3.5 rounded-xl border border-slate-200 space-y-2.5 text-sm">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-2">
                          <p className="font-bold">{a.user?.full_name}</p>
                          <span className={`text-[10px] px-2 py-0.5 rounded-full font-bold ${a.connection_status === 'ONLINE' ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-500'}`}>
                            {a.connection_status || 'OFFLINE'}
                          </span>
                        </div>
                        <p className="text-xs text-slate-500">
                          {a.batch?.name} ({a.batch?.exam_date}) • Terjawab: <strong>{a.answered_count ?? 0}/{a.total_questions ?? 110}</strong> • Pelanggaran: {a.violation_count}
                        </p>
                      </div>
                      <Badge variant={a.status === 'IN_PROGRESS' ? 'blue' : a.status === 'FLAGGED' ? 'red' : 'green'}>
                        {a.status}
                      </Badge>
                    </div>

                    {a.status === 'IN_PROGRESS' && (
                      <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-blue-600"
                          style={{ width: `${Math.min(100, Math.round(((a.answered_count || 0) / (a.total_questions || 110)) * 100))}%` }}
                        />
                      </div>
                    )}

                    <div className="flex flex-wrap gap-1.5">
                      {a.status === 'IN_PROGRESS' && (
                        <>
                          <button
                            onClick={async () => {
                              await api.post(`/admin/attempts/${a.id}/extend-time`, { extra_minutes: 10 });
                              load();
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-blue-50 text-blue-700 border border-blue-200 text-xs font-semibold"
                          >
                            <Clock className="w-3 h-3" /> +10 Menit
                          </button>
                          <button
                            onClick={async () => {
                              if (!window.confirm(`Force submit ujian ${a.user?.full_name}?`)) return;
                              await api.post(`/admin/attempts/${a.id}/force-submit`);
                              load();
                            }}
                            className="px-2.5 py-1 rounded bg-amber-500 text-white text-xs font-semibold"
                          >
                            Force Submit
                          </button>
                        </>
                      )}
                      {a.status === 'FLAGGED' && (
                        <button
                          onClick={async () => {
                            await api.post(`/admin/attempts/${a.id}/review`, { decision: 'APPROVE_TO_RANKING' });
                            load();
                          }}
                          className="px-2.5 py-1 rounded bg-emerald-600 text-white text-xs font-semibold"
                        >
                          Sahkan ke Ranking
                        </button>
                      )}
                      <button
                        onClick={async () => {
                          if (!window.confirm(`Reset total sesi ujian ${a.user?.full_name}? Jawaban & hasil sebelumnya akan dihapus.`)) return;
                          await api.post(`/admin/attempts/${a.id}/reset`);
                          load();
                        }}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-rose-50 text-rose-700 border border-rose-200 text-xs font-semibold"
                      >
                        <RefreshCw className="w-3 h-3" /> Reset Sesi
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
            <div className="mt-3">
              <Pagination page={page} totalPages={data.totalPages || 1} total={data.totalAttempts || 0} onPageChange={setPage} />
            </div>
          </div>

          <div className="bg-white p-5 rounded-2xl border border-slate-200">
            <h3 className="font-bold text-slate-900 mb-3">Log Pelanggaran Anti-Cheating</h3>
            <div className="space-y-2.5 max-h-[500px] overflow-y-auto">
              {data.violations.length === 0 ? (
                <p className="text-sm text-slate-500">Belum ada catatan pelanggaran pada filter ini.</p>
              ) : data.violations.map((v) => (
                <div key={v.id} className="p-3 rounded-xl bg-rose-50/50 border border-rose-200 text-xs">
                  <div className="flex justify-between font-bold text-rose-800">
                    <span>{v.user?.full_name} — {v.violation_type}</span>
                    <span>#{v.violation_number} ({v.system_action})</span>
                  </div>
                  <p className="text-slate-600 mt-1">{v.details}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
}

