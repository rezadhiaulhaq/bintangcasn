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
import RichQuestionEditor from '../../components/RichQuestionEditor';
import api, { BASE_ORIGIN } from '../../services/api';
import { getSocket } from '../../services/socket';
import { formatRupiah, formatTimeShort } from '../../utils/formatters';
import { adminNav, downloadProtectedExcel } from './adminShared';

const emptyQuestionForm = {
  mode: 'create',
  category_code: 'TWK',
  subcategory_id: '',
  difficulty: 'MEDIUM',
  question_text: '',
  image_url: '',
  video_url: '',
  explanation: '',
  reference_source: '',
  tags: '',
  is_active: true,
  options: ['A', 'B', 'C', 'D', 'E'].map((lbl) => ({
    option_label: lbl,
    option_text: '',
    image_url: '',
    is_correct: lbl === 'A',
    weight: lbl === 'A' ? 5 : 1,
  })),
};

export function AdminQuestionsPage() {
  const [questions, setQuestions] = useState([]);
  const [stats, setStats] = useState([]);
  const [categories, setCategories] = useState([]);
  const [category, setCategory] = useState('');
  const [search, setSearch] = useState('');
  const [noExpOnly, setNoExpOnly] = useState(false);
  const [page, setPage] = useState(1);
  const [meta, setMeta] = useState({ total: 0, totalPages: 1 });
  const [qModal, setQModal] = useState(null);
  const [previewQ, setPreviewQ] = useState(null);
  const [uploadingMedia, setUploadingMedia] = useState(null);
  const [subModalOpen, setSubModalOpen] = useState(false);
  const [newSubForm, setNewSubForm] = useState({ category_code: 'TWK', name: '' });
  const [reportsModalOpen, setReportsModalOpen] = useState(false);
  const [reports, setReports] = useState([]);
  const [openReportsCount, setOpenReportsCount] = useState(0);

  const load = async () => {
    const [qRes, sRes, cRes, rRes] = await Promise.all([
      api.get(`/admin/questions?category=${category}&search=${search}&no_explanation=${noExpOnly}&page=${page}&limit=20`),
      api.get('/admin/questions/stats'),
      api.get('/admin/questions/categories'),
      api.get('/admin/questions/reports').catch(() => ({ data: { data: { items: [], openCount: 0 } } })),
    ]);
    const qData = qRes.data.data;
    setQuestions(qData?.items || []);
    setMeta({ total: qData?.total || 0, totalPages: qData?.totalPages || 1 });
    setStats(sRes.data.data || []);
    setCategories(cRes.data.data || []);
    setReports(rRes.data.data?.items || []);
    setOpenReportsCount(rRes.data.data?.openCount || 0);
  };

  useEffect(() => { load(); }, [category, search, noExpOnly, page]);

  const handleImport = async (file) => {
    if (!file) return;
    const form = new FormData();
    form.append('file', file);
    try {
      const res = await api.post('/admin/questions/import', form, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      alert(res.data.message);
      load();
    } catch (err) {
      alert(err.response?.data?.message || 'Gagal import Excel.');
    }
  };

  const handleUploadMedia = async (file, target) => {
    if (!file) return;
    setUploadingMedia(target);
    try {
      const form = new FormData();
      form.append('image', file);
      const res = await api.post('/admin/questions/upload-media', form, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      const url = res.data.data.image_url;
      if (target === 'question') {
        setQModal((prev) => ({ ...prev, image_url: url }));
      } else if (target.startsWith('opt_')) {
        const idx = Number(target.split('_')[1]);
        setQModal((prev) => {
          const next = [...prev.options];
          next[idx] = { ...next[idx], image_url: url };
          return { ...prev, options: next };
        });
      }
    } catch (err) {
      alert(err.response?.data?.message || 'Gagal mengunggah gambar.');
    } finally {
      setUploadingMedia(null);
    }
  };

  const handleSaveQuestion = async (e) => {
    e.preventDefault();
    try {
      if (qModal.mode === 'create') {
        await api.post('/admin/questions', qModal);
      } else {
        await api.put(`/admin/questions/${qModal.id}`, qModal);
      }
      setQModal(null);
      load();
    } catch (err) {
      alert(err.response?.data?.message || 'Gagal menyimpan soal.');
    }
  };

  const handleDeleteQuestion = async (q) => {
    if (!window.confirm('Arsipkan/hapus soal ini?')) return;
    await api.delete(`/admin/questions/${q.id}`);
    load();
  };

  const handleCreateSubcategory = async (e) => {
    e.preventDefault();
    if (!newSubForm.name.trim()) return;
    try {
      await api.post('/admin/questions/subcategories', newSubForm);
      setNewSubForm((s) => ({ ...s, name: '' }));
      load();
    } catch (err) {
      alert(err.response?.data?.message || 'Gagal menambahkan subkategori.');
    }
  };

  const handleDeleteSubcategory = async (id, name) => {
    if (!window.confirm(`Hapus subkategori "${name}"?`)) return;
    try {
      await api.delete(`/admin/questions/subcategories/${id}`);
      load();
    } catch (err) {
      alert(err.response?.data?.message || 'Gagal menghapus subkategori.');
    }
  };

  const openEditQuestion = (q) => {
    const sortedOpts = [...(q.options || [])]
      .sort((a, b) => a.option_label.localeCompare(b.option_label))
      .map((o) => ({ ...o, image_url: o.image_url || '' }));
    setQModal({
      mode: 'edit',
      id: q.id,
      category_code: q.category?.code || 'TWK',
      subcategory_id: q.subcategory_id || '',
      difficulty: q.difficulty,
      question_text: q.question_text,
      image_url: q.image_url || '',
      video_url: q.video_url || '',
      explanation: q.explanation || '',
      reference_source: q.reference_source || '',
      tags: q.tags || '',
      is_active: q.is_active,
      options: sortedOpts.length === 5 ? sortedOpts : emptyQuestionForm.options,
    });
  };

  const currentSubs = categories.find((c) => c.code === qModal?.category_code)?.subcategories || [];

  return (
    <DashboardLayout title="Bank Soal & Import Excel" navItems={adminNav}>
      <div className="space-y-5">
        <div className="grid sm:grid-cols-3 gap-4">
          {stats.map((s) => (
            <div key={s.code} className="bg-white p-4 rounded-xl border border-slate-200 flex items-center justify-between">
              <div>
                <p className="text-xs font-bold text-blue-600">{s.code}</p>
                <p className="font-bold text-slate-900 text-lg">{s.active} Soal Aktif</p>
              </div>
              <span className="text-xs text-slate-500">Tanpa pembahasan: {s.noExplanation}</span>
            </div>
          ))}
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-200 flex flex-wrap items-center justify-between gap-3">
          <div className="flex gap-2 flex-wrap items-center">
            <select value={category} onChange={(e) => { setCategory(e.target.value); setPage(1); }} className="px-3 py-2 rounded-lg border border-slate-300 text-sm">
              <option value="">Semua Kategori</option>
              {(categories.length > 0 ? categories : [{ code: 'TWK' }, { code: 'TIU' }, { code: 'TKP' }]).map((c) => (
                <option key={c.code} value={c.code}>{c.code}</option>
              ))}
            </select>
            <input value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} placeholder="Cari pertanyaan..." className="px-3 py-2 rounded-lg border border-slate-300 text-sm" />
            <label className="text-xs flex items-center gap-1.5 text-slate-600">
              <input type="checkbox" checked={noExpOnly} onChange={(e) => { setNoExpOnly(e.target.checked); setPage(1); }} /> Tanpa Pembahasan
            </label>
          </div>

          <div className="flex gap-2 flex-wrap">
            <button onClick={() => setQModal({ ...emptyQuestionForm, options: emptyQuestionForm.options.map((o) => ({ ...o })) })} className="px-3 py-2 rounded-lg bg-slate-900 text-white text-xs font-bold flex items-center gap-1">
              <Plus className="w-3.5 h-3.5" /> Tambah Soal
            </button>
            <button onClick={() => setSubModalOpen(true)} className="px-3 py-2 rounded-lg bg-slate-100 text-slate-800 text-xs font-bold">
              Kelola Subkategori
            </button>
            <button onClick={() => setReportsModalOpen(true)} className="px-3 py-2 rounded-lg bg-rose-50 text-rose-700 border border-rose-200 text-xs font-bold flex items-center gap-1">
              <Flag className="w-3.5 h-3.5" /> Laporan Soal {openReportsCount > 0 ? `(${openReportsCount})` : ''}
            </button>
            <button onClick={() => downloadProtectedExcel('/admin/questions/template', 'template_import_soal.xlsx')} className="px-3 py-2 rounded-lg bg-slate-100 text-slate-800 text-xs font-bold flex items-center gap-1">
              <Download className="w-3.5 h-3.5" /> Template
            </button>
            <label className="cursor-pointer px-3 py-2 rounded-lg bg-blue-600 text-white text-xs font-bold flex items-center gap-1">
              <Upload className="w-3.5 h-3.5" /> Import Excel
              <input type="file" accept=".xlsx" className="hidden" onChange={(e) => handleImport(e.target.files[0])} />
            </label>
            <button onClick={() => downloadProtectedExcel('/admin/questions/export', 'bank_soal_cpns.xlsx')} className="px-3 py-2 rounded-lg bg-emerald-600 text-white text-xs font-bold flex items-center gap-1">
              <FileSpreadsheet className="w-3.5 h-3.5" /> Export
            </button>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
              <tr>
                <th className="p-4">Kategori</th>
                <th className="p-4">Pertanyaan</th>
                <th className="p-4">Kesulitan</th>
                <th className="p-4">Analisis Butir</th>
                <th className="p-4">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {questions.map((q) => (
                <tr key={q.id}>
                  <td className="p-4 font-bold text-blue-700">
                    {q.category?.code}
                    {q.image_url && <span className="ml-1.5 text-[10px] px-1.5 py-0.5 rounded bg-cyan-50 text-cyan-700 border border-cyan-200">IMG</span>}
                  </td>
                  <td className="p-4 max-w-md truncate">{q.question_text}</td>
                  <td className="p-4"><Badge>{q.difficulty}</Badge></td>
                  <td className="p-4 text-xs text-slate-600">
                    <span>Dipakai {q.usage_count}x</span>
                    {q.correct_rate !== null && q.correct_rate !== undefined && (
                      <span className={`block font-semibold ${q.correct_rate < 40 ? 'text-rose-600' : 'text-emerald-700'}`}>
                        Poin Penuh: {q.correct_rate}% ({q.answer_count})
                      </span>
                    )}
                  </td>
                  <td className="p-4 flex gap-1.5">
                    <button onClick={() => setPreviewQ(q)} className="p-1.5 rounded bg-blue-50 text-blue-700" title="Preview"><Eye className="w-3.5 h-3.5" /></button>
                    <button onClick={() => openEditQuestion(q)} className="p-1.5 rounded bg-slate-100 text-slate-700" title="Edit"><Pencil className="w-3.5 h-3.5" /></button>
                    <button onClick={() => handleDeleteQuestion(q)} className="p-1.5 rounded bg-rose-50 text-rose-700" title="Hapus"><Trash2 className="w-3.5 h-3.5" /></button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <Pagination page={page} totalPages={meta.totalPages} total={meta.total} onPageChange={setPage} />
        </div>

        {previewQ && (
          <div className="fixed inset-0 bg-slate-900/60 z-50 flex items-center justify-center p-4 overflow-y-auto" onClick={() => setPreviewQ(null)}>
            <div className="bg-white rounded-2xl p-6 max-w-xl w-full space-y-3 my-8" onClick={(e) => e.stopPropagation()}>
              <div className="flex justify-between items-center">
                <Badge variant="blue">{previewQ.category?.code} • {previewQ.difficulty}</Badge>
                <button onClick={() => setPreviewQ(null)} className="text-xs text-slate-500">Tutup</button>
              </div>
              <p className="font-medium text-slate-900 whitespace-pre-line">{previewQ.question_text}</p>
              {previewQ.image_url && (
                <img
                  src={previewQ.image_url.startsWith('http') ? previewQ.image_url : `${BASE_ORIGIN}${previewQ.image_url}`}
                  alt="Gambar Soal"
                  className="max-h-56 object-contain rounded-lg border border-slate-200 bg-slate-50"
                />
              )}
              <div className="space-y-1.5 text-sm">
                {(previewQ.options || []).map((o) => (
                  <div key={o.option_label} className={`p-2 rounded border ${o.is_correct ? 'bg-emerald-50 border-emerald-300 font-semibold' : 'bg-slate-50 border-slate-200'}`}>
                    <div>{o.option_label}. {o.option_text} (Bobot: {o.weight})</div>
                    {o.image_url && (
                      <img
                        src={o.image_url.startsWith('http') ? o.image_url : `${BASE_ORIGIN}${o.image_url}`}
                        alt={`Opsi ${o.option_label}`}
                        className="mt-1 max-h-24 object-contain rounded border border-slate-200 bg-white p-0.5"
                      />
                    )}
                  </div>
                ))}
              </div>
              {previewQ.explanation && <p className="text-xs bg-blue-50 p-3 rounded-lg text-slate-700"><strong>Pembahasan:</strong> {previewQ.explanation}</p>}
              {previewQ.video_url && (
                <a href={previewQ.video_url} target="_blank" rel="noreferrer" className="text-xs font-bold text-rose-600 underline inline-block">
                  Lihat Video Pembahasan →
                </a>
              )}
            </div>
          </div>
        )}

        {qModal && (
          <div className="fixed inset-0 bg-slate-900/60 z-50 flex items-center justify-center p-4 overflow-y-auto">
            <form onSubmit={handleSaveQuestion} className="bg-white rounded-2xl p-6 max-w-2xl w-full space-y-3 my-8">
              <h3 className="font-bold text-lg">{qModal.mode === 'create' ? 'Tambah Soal Baru' : 'Edit Soal'}</h3>
              <div className="grid grid-cols-3 gap-3 text-sm">
                <div>
                  <label className="block text-xs text-slate-500 mb-1">Kategori</label>
                  <select disabled={qModal.mode === 'edit'} value={qModal.category_code} onChange={(e) => setQModal({ ...qModal, category_code: e.target.value, subcategory_id: '' })} className="w-full px-3 py-2 rounded-lg border border-slate-300">
                    {(categories.length > 0 ? categories : [{ code: 'TWK' }, { code: 'TIU' }, { code: 'TKP' }]).map((c) => (
                      <option key={c.code} value={c.code}>{c.code}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs text-slate-500 mb-1">Subkategori</label>
                  <select value={qModal.subcategory_id} onChange={(e) => setQModal({ ...qModal, subcategory_id: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-300">
                    <option value="">-- Pilih --</option>
                    {currentSubs.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block text-xs text-slate-500 mb-1">Kesulitan</label>
                  <select value={qModal.difficulty} onChange={(e) => setQModal({ ...qModal, difficulty: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-300">
                    <option value="EASY">EASY</option>
                    <option value="MEDIUM">MEDIUM</option>
                    <option value="HARD">HARD</option>
                  </select>
                </div>
              </div>
              <RichQuestionEditor
                label="Pertanyaan (Mendukung Bold, Rumus $...$, & Tabel)"
                required
                rows={4}
                value={qModal.question_text}
                onChange={(val) => setQModal({ ...qModal, question_text: val })}
                placeholder="Tulis pertanyaan di sini..."
              />
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-slate-600">Gambar Soal (Opsional — untuk TIU Figural / Grafik / Tabel)</span>
                  <label className="cursor-pointer px-3 py-1 rounded-lg bg-white border border-slate-300 text-xs font-semibold hover:bg-slate-100">
                    {uploadingMedia === 'question' ? 'Mengunggah...' : qModal.image_url ? 'Ganti Gambar' : 'Upload Gambar'}
                    <input type="file" accept="image/*" className="hidden" onChange={(e) => handleUploadMedia(e.target.files[0], 'question')} />
                  </label>
                </div>
                {qModal.image_url && (
                  <div className="flex items-center gap-3">
                    <img
                      src={qModal.image_url.startsWith('http') ? qModal.image_url : `${BASE_ORIGIN}${qModal.image_url}`}
                      alt="Preview Soal"
                      className="h-20 object-contain rounded border border-slate-200 bg-white"
                    />
                    <button
                      type="button"
                      onClick={() => setQModal({ ...qModal, image_url: '' })}
                      className="text-xs text-rose-600 font-semibold hover:underline"
                    >
                      Hapus Gambar
                    </button>
                  </div>
                )}
              </div>
              <div className="space-y-2">
                <label className="block text-xs font-semibold text-slate-600">
                  Pilihan Jawaban {['TKP', 'MANAJERIAL', 'SOSIOKULTURAL', 'WAWANCARA'].includes(qModal.category_code) ? '(Isi bobot 1–5 tiap opsi)' : '(Pilih 1 kunci benar)'}
                </label>
                {qModal.options.map((opt, idx) => (
                  <div key={opt.option_label} className="space-y-1.5">
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-xs w-5">{opt.option_label}.</span>
                      <input
                        required={!opt.image_url}
                        value={opt.option_text}
                        onChange={(e) => {
                          const next = [...qModal.options];
                          next[idx] = { ...opt, option_text: e.target.value };
                          setQModal({ ...qModal, options: next });
                        }}
                        className="flex-1 px-3 py-1.5 rounded-lg border border-slate-300 text-sm"
                        placeholder={`Teks pilihan ${opt.option_label}`}
                      />
                      <label className="cursor-pointer px-2.5 py-1.5 rounded-lg border border-slate-300 bg-slate-50 text-[11px] font-semibold text-slate-700 hover:bg-slate-100 shrink-0">
                        {uploadingMedia === `opt_${idx}` ? '...' : opt.image_url ? 'Ganti Gbr' : '+ Gambar'}
                        <input type="file" accept="image/*" className="hidden" onChange={(e) => handleUploadMedia(e.target.files[0], `opt_${idx}`)} />
                      </label>
                      {['TKP', 'MANAJERIAL', 'SOSIOKULTURAL', 'WAWANCARA'].includes(qModal.category_code) ? (
                        <input
                          type="number"
                          min="1"
                          max="5"
                          value={opt.weight}
                          onChange={(e) => {
                            const next = [...qModal.options];
                            next[idx] = { ...opt, weight: Number(e.target.value) };
                            setQModal({ ...qModal, options: next });
                          }}
                          className="w-16 px-2 py-1.5 rounded-lg border border-slate-300 text-sm text-center"
                        />
                      ) : (
                        <input
                          type="radio"
                          name="correct_opt"
                          checked={opt.is_correct}
                          onChange={() => {
                            const next = qModal.options.map((o, i) => ({ ...o, is_correct: i === idx, weight: i === idx ? 5 : 0 }));
                            setQModal({ ...qModal, options: next });
                          }}
                        />
                      )}
                    </div>
                    {opt.image_url && (
                      <div className="pl-7 flex items-center gap-2">
                        <img
                          src={opt.image_url.startsWith('http') ? opt.image_url : `${BASE_ORIGIN}${opt.image_url}`}
                          alt={`Preview Opsi ${opt.option_label}`}
                          className="h-14 object-contain rounded border border-slate-200 bg-white"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            const next = [...qModal.options];
                            next[idx] = { ...opt, image_url: '' };
                            setQModal({ ...qModal, options: next });
                          }}
                          className="text-[11px] text-rose-600 hover:underline"
                        >
                          Hapus
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
              <RichQuestionEditor
                label="Pembahasan (Mendukung Rumus & Tabel)"
                rows={3}
                value={qModal.explanation}
                onChange={(val) => setQModal({ ...qModal, explanation: val })}
                placeholder="Tulis pembahasan kunci jawaban..."
              />
              <div>
                <label className="block text-xs text-slate-500 mb-1">Tautan Video Pembahasan (Opsional — YouTube / MP4 URL)</label>
                <input
                  type="url"
                  value={qModal.video_url || ''}
                  onChange={(e) => setQModal({ ...qModal, video_url: e.target.value })}
                  placeholder="https://www.youtube.com/watch?v=..."
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setQModal(null)} className="px-4 py-2 rounded-lg border text-sm">Batal</button>
                <button type="submit" className="px-4 py-2 rounded-lg bg-blue-600 text-white text-sm font-bold">Simpan Soal</button>
              </div>
            </form>
          </div>
        )}

        {subModalOpen && (
          <div className="fixed inset-0 bg-slate-900/60 z-50 flex items-center justify-center p-4 overflow-y-auto">
            <div className="bg-white rounded-2xl p-6 max-w-lg w-full space-y-4 my-8">
              <div className="flex items-center justify-between">
                <h3 className="font-bold text-lg text-slate-900">Kelola Subkategori Soal</h3>
                <button onClick={() => setSubModalOpen(false)} className="text-xs text-slate-500 hover:underline">Tutup</button>
              </div>
              <form onSubmit={handleCreateSubcategory} className="flex gap-2">
                <select
                  value={newSubForm.category_code}
                  onChange={(e) => setNewSubForm((s) => ({ ...s, category_code: e.target.value }))}
                  className="px-3 py-2 rounded-lg border border-slate-300 text-sm"
                >
                  {(categories.length > 0 ? categories : [{ code: 'TWK' }, { code: 'TIU' }, { code: 'TKP' }]).map((c) => (
                    <option key={c.code} value={c.code}>{c.code}</option>
                  ))}
                </select>
                <input
                  required
                  value={newSubForm.name}
                  onChange={(e) => setNewSubForm((s) => ({ ...s, name: e.target.value }))}
                  placeholder="Nama subkategori baru..."
                  className="flex-1 px-3 py-2 rounded-lg border border-slate-300 text-sm"
                />
                <button type="submit" className="px-4 py-2 rounded-lg bg-blue-600 text-white text-xs font-bold">Tambah</button>
              </form>
              <div className="space-y-3 max-h-80 overflow-y-auto pr-1">
                {categories.map((cat) => (
                  <div key={cat.id} className="border border-slate-200 rounded-xl p-3 space-y-2">
                    <p className="text-xs font-bold text-blue-700">{cat.code} — {cat.name}</p>
                    <div className="flex flex-wrap gap-1.5">
                      {(cat.subcategories || []).length === 0 ? (
                        <span className="text-xs text-slate-400">Belum ada subkategori</span>
                      ) : cat.subcategories.map((sub) => (
                        <span key={sub.id} className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-100 text-xs text-slate-800">
                          {sub.name}
                          <button
                            type="button"
                            onClick={() => handleDeleteSubcategory(sub.id, sub.name)}
                            className="text-rose-600 hover:text-rose-800 font-bold"
                            title="Hapus subkategori"
                          >
                            ×
                          </button>
                        </span>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {reportsModalOpen && (
          <div className="fixed inset-0 bg-slate-900/60 z-50 flex items-center justify-center p-4 overflow-y-auto">
            <div className="bg-white rounded-2xl p-6 max-w-3xl w-full space-y-4 my-8">
              <div className="flex items-center justify-between">
                <h3 className="font-bold text-lg text-slate-900">Laporan Soal Bermasalah ({openReportsCount} Belum Ditangani)</h3>
                <button onClick={() => setReportsModalOpen(false)} className="text-xs text-slate-500 hover:underline">Tutup</button>
              </div>
              <div className="max-h-[450px] overflow-y-auto space-y-3 pr-1">
                {reports.length === 0 ? (
                  <p className="text-sm text-slate-500 text-center py-6">Belum ada laporan soal dari peserta.</p>
                ) : reports.map((rep) => (
                  <div key={rep.id} className="p-4 rounded-xl border border-slate-200 space-y-2 text-xs">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <Badge variant={rep.status === 'OPEN' ? 'red' : rep.status === 'RESOLVED' ? 'green' : 'blue'}>{rep.status}</Badge>
                        <span className="font-bold text-slate-900">{rep.reason}</span>
                        <span className="text-slate-500">• [{rep.question?.category?.code}] oleh {rep.reporter?.full_name}</span>
                      </div>
                      <span className="text-slate-400">{new Date(rep.created_at).toLocaleString('id-ID')}</span>
                    </div>
                    <p className="text-slate-600 line-clamp-2 italic">"{rep.question?.question_text}"</p>
                    <p className="text-slate-800 bg-slate-50 p-2.5 rounded-lg">{rep.description}</p>
                    {rep.status === 'OPEN' && (
                      <div className="flex flex-wrap gap-2 pt-1">
                        <button
                          type="button"
                          onClick={async () => {
                            await api.patch(`/admin/questions/reports/${rep.id}`, { status: 'RESOLVED', admin_notes: 'Soal/kunci telah diperiksa dan diperbaiki.' });
                            load();
                          }}
                          className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white font-bold"
                        >
                          Tandai Selesai (Resolved)
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            await api.patch(`/admin/questions/reports/${rep.id}`, { status: 'REJECTED', admin_notes: 'Kunci dan pembahasan sudah sesuai referensi resmi.' });
                            load();
                          }}
                          className="px-3 py-1.5 rounded-lg bg-slate-200 text-slate-800 font-semibold"
                        >
                          Tolak Laporan
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    </DashboardLayout>
  );
}

export default AdminQuestionsPage;

