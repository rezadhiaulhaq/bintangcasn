import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard, Calendar, CreditCard, FileText, Trophy,
  User as UserIcon, Clock, CheckCircle2, AlertTriangle, Upload, Play, Copy, Check, XCircle, Tag, Zap, MessageCircle
} from 'lucide-react';
import { LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid, Legend } from 'recharts';
import DashboardLayout from '../../layouts/DashboardLayout';
import Badge from '../../components/Badge';
import Pagination from '../../components/Pagination';
import api, { BASE_ORIGIN } from '../../services/api';
import { getSocket } from '../../services/socket';
import { useAuth } from '../../contexts/AuthContext';
import { formatRupiah, formatTimeShort, formatSeconds } from '../../utils/formatters';
import { participantNav } from './participantNav';

export default function ParticipantHistoryPage() {
  const [results, setResults] = useState([]);
  const [page, setPage] = useState(1);
  const perPage = 10;
  useEffect(() => {
    api.get('/exams/my-history').then((res) => setResults(res.data.data || [])).catch(() => {});
  }, []);

  const chartData = [...results]
    .reverse()
    .map((r, idx) => ({
      name: `${r.batch?.name || `Tryout ${idx + 1}`}`,
      Total: r.total_score,
      TWK: r.twk_score,
      TIU: r.tiu_score,
      TKP: r.tkp_score,
    }));

  return (
    <DashboardLayout title="Riwayat & Hasil Tryout" navItems={participantNav}>
      <div className="space-y-6">
        {chartData.length > 0 && (
          <div className="bg-white p-6 rounded-2xl border border-slate-200">
            <h3 className="font-bold text-slate-900 mb-4">Grafik Progres Skor Antar Tryout</h3>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={chartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                  <YAxis />
                  <Tooltip />
                  <Legend />
                  <Line type="monotone" dataKey="Total" stroke="#1d4ed8" strokeWidth={2.5} dot={{ r: 4 }} />
                  <Line type="monotone" dataKey="TWK" stroke="#059669" strokeWidth={2} />
                  <Line type="monotone" dataKey="TIU" stroke="#d97706" strokeWidth={2} />
                  <Line type="monotone" dataKey="TKP" stroke="#7c3aed" strokeWidth={2} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>
        )}

        <div className="bg-white rounded-2xl border border-slate-200 overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
              <tr>
                <th className="p-4">Batch</th>
                <th className="p-4">TWK</th>
                <th className="p-4">TIU</th>
                <th className="p-4">TKP</th>
                <th className="p-4">Total</th>
                <th className="p-4">Ambang Batas</th>
                <th className="p-4">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {results.length === 0 ? (
                <tr><td colSpan="7" className="p-8 text-center text-slate-500">Belum ada riwayat ujian selesai.</td></tr>
              ) : results.slice((page - 1) * perPage, page * perPage).map((r) => (
                <tr key={r.id}>
                  <td className="p-4 font-semibold">{r.batch?.name} <span className="text-xs text-slate-500 block">{r.batch?.exam_date}</span></td>
                  <td className="p-4">{r.twk_score}</td>
                  <td className="p-4">{r.tiu_score}</td>
                  <td className="p-4">{r.tkp_score}</td>
                  <td className="p-4 font-bold text-blue-700">{r.total_score}</td>
                  <td className="p-4"><Badge variant={r.passed_all ? 'green' : 'yellow'}>{r.passed_all ? 'Memenuhi PG' : 'Belum Memenuhi'}</Badge></td>
                  <td className="p-4"><Link to={`/exam/result/${r.attempt_id}`} className="text-blue-600 font-semibold hover:underline">Detail & Pembahasan</Link></td>
                </tr>
              ))}
            </tbody>
          </table>
          <Pagination page={page} totalPages={Math.max(1, Math.ceil(results.length / perPage))} total={results.length} onPageChange={setPage} />
        </div>
      </div>
    </DashboardLayout>
  );
}

