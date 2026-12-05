import React, { useEffect, useState, useCallback } from 'react';
import {
  Clock, ArrowDownCircle, CheckCircle2, Users, RefreshCw,
  MousePointerClick, BarChart3, TrendingUp, Flame, Globe
} from 'lucide-react';
import {
  ResponsiveContainer, AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, Legend
} from 'recharts';
import DashboardLayout from '../../layouts/DashboardLayout';
import api from '../../services/api';
import { getSocket } from '../../services/socket';
import { adminNav } from './adminShared';

const RANGE_OPTIONS = [
  { id: 'all', label: 'Semua' },
  { id: '24h', label: '24 Jam' },
  { id: '7d', label: '7 Hari' },
  { id: '14d', label: '14 Hari' },
  { id: '30d', label: '30 Hari' },
];

function formatDuration(sec) {
  const s = Math.max(0, Math.round(sec || 0));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  if (m === 0) return `${rem}d`;
  return `${m}m ${rem}d`;
}

export default function AdminAnalyticsPage() {
  const [range, setRange] = useState('all');
  const [activeTab, setActiveTab] = useState('interaction'); // 'interaction' | 'chart'
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const loadAnalytics = useCallback(async (targetRange = range, isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    try {
      const res = await api.get(`/admin/analytics/visitors?range=${targetRange}`);
      setData(res.data.data || null);
    } catch {
      setData(null);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [range]);

  useEffect(() => {
    loadAnalytics(range);
  }, [range, loadAnalytics]);

  useEffect(() => {
    const socket = getSocket();
    let throttleTimer = null;
    const onAnalyticsUpdated = () => {
      if (throttleTimer) return;
      throttleTimer = setTimeout(() => {
        throttleTimer = null;
        loadAnalytics(range, true);
      }, 2500);
    };
    socket.on('analytics:updated', onAnalyticsUpdated);
    const pollTimer = setInterval(() => {
      loadAnalytics(range, true);
    }, 5000);
    return () => {
      socket.off('analytics:updated', onAnalyticsUpdated);
      clearInterval(pollTimer);
      if (throttleTimer) clearTimeout(throttleTimer);
    };
  }, [range, loadAnalytics]);

  const summary = data?.summary || {
    totalSessions: 0,
    avgActiveSeconds: 0,
    avgScrollPct: 0,
    formViews: 0,
    formStarts: 0,
    formSubmits: 0,
    formConversionRate: 0,
    visitorToSubmitRate: 0,
    mobileCount: 0,
    desktopCount: 0,
  };

  const formFunnel = data?.formFunnel || [];
  const sectionScroll = data?.sectionScroll || [];
  const interestRanking = data?.interestRanking || [];
  const sourceBreakdown = data?.sourceBreakdown || [];
  const dailySeries = data?.dailySeries || [];
  const reachedSectionsCount = sectionScroll.filter((s) => s.count > 0).length;
  const topSource = sourceBreakdown[0]?.name || 'Organik / Langsung';

  return (
    <DashboardLayout
      title="Analitik Pengunjung"
      subtitle="Pantau jumlah pengunjung, kedalaman scroll per section, dan alur konversi pendaftaran landing page."
      navItems={adminNav}
    >
      <div className="space-y-5">
        {/* Top 4 KPI Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-xs">
            <div className="flex items-center gap-3">
              <span className="w-10 h-10 rounded-xl bg-[#FEF3C7] text-[#D97706] flex items-center justify-center shrink-0">
                <Clock className="w-5 h-5" />
              </span>
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#525866]">Waktu Aktif</p>
                <p className="text-2xl font-extrabold text-[#1E2030] font-telemetry mt-0.5">
                  {formatDuration(summary.avgActiveSeconds)}
                </p>
                <p className="text-[11px] text-[#64697D] mt-0.5">Rata-rata layar aktif</p>
              </div>
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-xs">
            <div className="flex items-center gap-3">
              <span className="w-10 h-10 rounded-xl bg-[#EFF6FF] text-[#2563EB] flex items-center justify-center shrink-0">
                <ArrowDownCircle className="w-5 h-5" />
              </span>
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#525866]">Rata-rata Scroll</p>
                <p className="text-2xl font-extrabold text-[#1E2030] font-telemetry mt-0.5">
                  {summary.avgScrollPct}%
                </p>
                <p className="text-[11px] text-[#64697D] mt-0.5">Panjang halaman terjelajahi</p>
              </div>
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-xs">
            <div className="flex items-center gap-3">
              <span className="w-10 h-10 rounded-xl bg-[#ECFDF5] text-[#16A34A] flex items-center justify-center shrink-0">
                <CheckCircle2 className="w-5 h-5" />
              </span>
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#525866]">Konversi Formulir</p>
                <p className="text-2xl font-extrabold text-[#16A34A] font-telemetry mt-0.5">
                  {summary.formConversionRate}%
                </p>
                <p className="text-[11px] text-[#64697D] mt-0.5">
                  {summary.formSubmits} submit dari {summary.formViews} yang lihat form
                </p>
              </div>
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-xs">
            <div className="flex items-center gap-3">
              <span className="w-10 h-10 rounded-xl bg-[#EEF2FF] text-[#4F46E5] flex items-center justify-center shrink-0">
                <Users className="w-5 h-5" />
              </span>
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#525866]">Total Pengunjung Web</p>
                <p className="text-2xl font-extrabold text-[#1E2030] font-telemetry mt-0.5">
                  {summary.totalSessions.toLocaleString('id-ID')} Sesi
                </p>
                <p className="text-[11px] text-[#64697D] mt-0.5">
                  {summary.mobileCount} mobile · {summary.desktopCount} desktop
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Sub-navigation & Time Range Toolbar */}
        <div className="bg-white rounded-2xl border border-slate-200/80 p-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex rounded-xl bg-[#F4F8FF] p-1 border border-slate-200/70">
              <button
                type="button"
                onClick={() => setActiveTab('interaction')}
                className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-bold transition ${
                  activeTab === 'interaction'
                    ? 'bg-[#2563EB] text-white shadow-xs'
                    : 'text-[#525866] hover:text-[#1E2030]'
                }`}
              >
                <MousePointerClick className="w-3.5 h-3.5" />
                <span>Interaksi Pengunjung</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('chart')}
                className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-bold transition ${
                  activeTab === 'chart'
                    ? 'bg-[#2563EB] text-white shadow-xs'
                    : 'text-[#525866] hover:text-[#1E2030]'
                }`}
              >
                <BarChart3 className="w-3.5 h-3.5" />
                <span>Grafik Analitik</span>
              </button>
            </div>

            <div className="inline-flex flex-wrap items-center gap-1 rounded-xl bg-[#F8FAFC] p-1 border border-slate-200/70">
              {RANGE_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setRange(opt.id)}
                  className={`px-3 py-1 rounded-lg text-xs font-bold transition ${
                    range === opt.id
                      ? 'bg-[#16A34A] text-white'
                      : 'text-[#525866] hover:text-[#1E2030]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <button
            type="button"
            onClick={() => loadAnalytics(range, true)}
            disabled={refreshing}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-bold text-[#1E2030] transition"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
            <span>Segarkan Data</span>
          </button>
        </div>

        {loading ? (
          <div className="bg-white rounded-2xl border border-slate-200/80 p-10 text-center text-sm text-[#525866]">
            Memuat data analitik pengunjung...
          </div>
        ) : activeTab === 'interaction' ? (
          <div className="space-y-4">
            <div>
              <h2 className="text-base font-extrabold text-[#1E2030]">Analitik Perilaku &amp; Interaksi Pengunjung</h2>
              <p className="text-xs text-[#525866] mt-0.5">
                Akumulasi interaksi scroll depth dan alur formulir pendaftaran dari seluruh pengunjung landing page.
              </p>
            </div>

            <div className="grid lg:grid-cols-3 gap-4">
              {/* Card 1: Alur Konversi Formulir */}
              <div className="bg-white rounded-2xl border border-slate-200/80 p-5 space-y-4 shadow-xs">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-sm font-extrabold text-[#1E2030]">Alur Konversi Formulir</h3>
                  <span className="px-2.5 py-1 rounded-full bg-[#ECFDF5] text-[#15803D] border border-[#A7F3D0] text-[11px] font-bold font-telemetry">
                    {summary.visitorToSubmitRate}% konversi
                  </span>
                </div>

                <div className="space-y-4">
                  {formFunnel.map((item) => (
                    <div key={item.step} className="space-y-1.5">
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="font-semibold text-[#1E2030] truncate">{item.step}</span>
                        <span className="text-[#525866] font-telemetry shrink-0">
                          {item.count.toLocaleString('id-ID')} dari {item.total.toLocaleString('id-ID')} ({item.pct}%)
                        </span>
                      </div>
                      <div className="w-full h-2 rounded-full bg-slate-100 overflow-hidden">
                        <div
                          className="h-full rounded-full bg-[#16A34A] transition-all"
                          style={{ width: `${Math.min(100, item.pct)}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Card 2: Jangkauan Scroll per Section */}
              <div className="bg-white rounded-2xl border border-slate-200/80 p-5 space-y-4 shadow-xs">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-sm font-extrabold text-[#1E2030]">Jangkauan Scroll per Section</h3>
                  <span className="px-2.5 py-1 rounded-full bg-[#EFF6FF] text-[#1D4ED8] border border-[#DBEAFE] text-[11px] font-bold font-telemetry">
                    {reachedSectionsCount} dari {sectionScroll.length || 7} section
                  </span>
                </div>

                <div className="space-y-3.5">
                  {sectionScroll.map((sec) => (
                    <div key={sec.key} className="space-y-1.5">
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="font-semibold text-[#1E2030] truncate">{sec.label}</span>
                        <span className="text-[#525866] font-telemetry shrink-0">
                          {sec.count.toLocaleString('id-ID')} dari {sec.total.toLocaleString('id-ID')} ({sec.pct}%)
                        </span>
                      </div>
                      <div className="w-full h-2 rounded-full bg-slate-100 overflow-hidden">
                        <div
                          className="h-full rounded-full bg-[#2563EB] transition-all"
                          style={{ width: `${Math.min(100, sec.pct)}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Card 3: Peringkat Minat Batch & Sumber Trafik */}
              <div className="bg-white rounded-2xl border border-slate-200/80 p-5 space-y-5 shadow-xs">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-sm font-extrabold text-[#1E2030]">Minat Batch &amp; Sumber</h3>
                  <span className="px-2.5 py-1 rounded-full bg-slate-100 text-[#525866] text-[11px] font-bold font-telemetry">
                    {summary.totalSessions} sesi
                  </span>
                </div>

                <div className="space-y-3">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-[#525866]">
                    Batch / Paket Paling Diminati
                  </p>
                  {interestRanking.length === 0 ? (
                    <p className="text-xs text-[#64697D]">Belum ada interaksi pilihan batch.</p>
                  ) : (
                    interestRanking.map((item, idx) => (
                      <div key={item.label} className="space-y-1.5">
                        <div className="flex items-center justify-between gap-2 text-xs">
                          <span className="font-semibold text-[#1E2030] truncate">
                            <span className="inline-flex items-center justify-center w-5 h-5 rounded-md bg-[#FEF3C7] text-[#B45309] font-bold text-[10px] mr-1.5">
                              #{idx + 1}
                            </span>
                            {item.label}
                          </span>
                          <span className="text-[#525866] font-telemetry shrink-0">
                            {item.count} ({item.pct}%)
                          </span>
                        </div>
                        <div className="w-full h-2 rounded-full bg-slate-100 overflow-hidden">
                          <div
                            className="h-full rounded-full bg-[#16A34A]"
                            style={{ width: `${Math.min(100, item.pct)}%` }}
                          />
                        </div>
                      </div>
                    ))
                  )}
                </div>

                <div className="pt-4 border-t border-slate-100 space-y-3">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-[#525866]">
                    Sumber Pengunjung
                  </p>
                  {sourceBreakdown.length === 0 ? (
                    <p className="text-xs text-[#64697D]">Belum ada data sumber.</p>
                  ) : (
                    sourceBreakdown.map((src) => (
                      <div key={src.name} className="flex items-center justify-between text-xs">
                        <span className="font-semibold text-[#1E2030] truncate">{src.name}</span>
                        <span className="font-telemetry text-[#2563EB] font-bold">
                          {src.count} ({src.pct}%)
                        </span>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="bg-white rounded-2xl border border-slate-200/80 p-4">
                <p className="text-[11px] font-bold uppercase text-[#525866] flex items-center gap-1.5">
                  <Users className="w-3.5 h-3.5 text-[#2563EB]" /> Total Pengunjung
                </p>
                <p className="text-xl font-extrabold text-[#1E2030] font-telemetry mt-1">
                  {summary.totalSessions.toLocaleString('id-ID')}
                </p>
              </div>
              <div className="bg-white rounded-2xl border border-slate-200/80 p-4">
                <p className="text-[11px] font-bold uppercase text-[#525866] flex items-center gap-1.5">
                  <TrendingUp className="w-3.5 h-3.5 text-[#16A34A]" /> Pendaftar Masuk
                </p>
                <p className="text-xl font-extrabold text-[#16A34A] font-telemetry mt-1">
                  {summary.formSubmits.toLocaleString('id-ID')} Orang
                </p>
              </div>
              <div className="bg-white rounded-2xl border border-slate-200/80 p-4">
                <p className="text-[11px] font-bold uppercase text-[#525866] flex items-center gap-1.5">
                  <Globe className="w-3.5 h-3.5 text-[#4F46E5]" /> Sumber Terpopuler
                </p>
                <p className="text-xl font-extrabold text-[#1E2030] mt-1 truncate">{topSource}</p>
              </div>
              <div className="bg-white rounded-2xl border border-slate-200/80 p-4">
                <p className="text-[11px] font-bold uppercase text-[#525866] flex items-center gap-1.5">
                  <Flame className="w-3.5 h-3.5 text-[#D97706]" /> Jam Emas Pendaftaran
                </p>
                <p className="text-xl font-extrabold text-[#D97706] font-telemetry mt-1">
                  {data?.peakHour || '-'}
                </p>
              </div>
            </div>

            <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-xs">
              <div className="mb-4">
                <h3 className="text-sm font-extrabold text-[#1E2030]">
                  Tren Harian Pengunjung, Lihat Form &amp; Pendaftar Masuk
                </h3>
                <p className="text-xs text-[#525866] mt-0.5">
                  Perbandingan volume pengunjung landing page, pengunjung yang melihat form, dan pendaftar berhasil.
                </p>
              </div>
              {dailySeries.length === 0 ? (
                <div className="py-12 text-center text-xs text-[#64697D]">
                  Belum ada data harian pada rentang waktu ini.
                </div>
              ) : (
                <div className="h-72 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={dailySeries} margin={{ top: 10, right: 16, left: 0, bottom: 0 }}>
                      <defs>
                        <linearGradient id="gradVisitors" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#2563EB" stopOpacity={0.25} />
                          <stop offset="95%" stopColor="#2563EB" stopOpacity={0.02} />
                        </linearGradient>
                        <linearGradient id="gradSubmits" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#16A34A" stopOpacity={0.25} />
                          <stop offset="95%" stopColor="#16A34A" stopOpacity={0.02} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                      <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#64748B' }} />
                      <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#64748B' }} />
                      <Tooltip />
                      <Legend wrapperStyle={{ fontSize: 12 }} />
                      <Area
                        type="monotone"
                        dataKey="visitors"
                        name="Pengunjung"
                        stroke="#2563EB"
                        strokeWidth={2}
                        fill="url(#gradVisitors)"
                      />
                      <Area
                        type="monotone"
                        dataKey="formViews"
                        name="Lihat Form"
                        stroke="#6366F1"
                        strokeWidth={2}
                        fillOpacity={0}
                      />
                      <Area
                        type="monotone"
                        dataKey="submits"
                        name="Pendaftar Masuk"
                        stroke="#16A34A"
                        strokeWidth={2}
                        fill="url(#gradSubmits)"
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </DashboardLayout>
  );
}
