import React, { useRef, useState } from 'react';
import { Bold, Italic, Underline, List, Table, Superscript, Subscript, Eye, EyeOff } from 'lucide-react';
import RichContent from './RichContent';

export default function RichQuestionEditor({
  label,
  value = '',
  onChange,
  required = false,
  rows = 4,
  placeholder = '',
}) {
  const textareaRef = useRef(null);
  const [showPreview, setShowPreview] = useState(false);

  const insertSnippet = (before, after = '', sample = '') => {
    const el = textareaRef.current;
    if (!el) {
      onChange(`${value}${before}${sample}${after}`);
      return;
    }
    const start = el.selectionStart ?? value.length;
    const end = el.selectionEnd ?? value.length;
    const selected = value.slice(start, end) || sample;
    const next = value.slice(0, start) + before + selected + after + value.slice(end);
    onChange(next);
    requestAnimationFrame(() => {
      el.focus();
      const cursor = start + before.length + selected.length + after.length;
      el.setSelectionRange(cursor, cursor);
    });
  };

  const insertTable = () => {
    const tableTemplate =
      '\n| Kolom 1 | Kolom 2 | Kolom 3 |\n| --- | --- | --- |\n| Data 1 | Data 2 | Data 3 |\n| Data 4 | Data 5 | Data 6 |\n';
    insertSnippet(tableTemplate, '', '');
  };

  return (
    <div className="space-y-1.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <label className="block text-xs font-semibold text-slate-600">{label}</label>
        <button
          type="button"
          onClick={() => setShowPreview((p) => !p)}
          className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-semibold bg-slate-100 text-slate-700 hover:bg-slate-200"
        >
          {showPreview ? <><EyeOff className="w-3 h-3" /> Tutup Preview</> : <><Eye className="w-3 h-3" /> Preview Format</>}
        </button>
      </div>

      <div className="rounded-xl border border-slate-300 overflow-hidden bg-white">
        <div className="flex flex-wrap items-center gap-1 px-2.5 py-1.5 bg-slate-50 border-b border-slate-200 text-xs">
          <button
            type="button"
            title="Tebal (Bold)"
            onClick={() => insertSnippet('**', '**', 'teks tebal')}
            className="p-1.5 rounded hover:bg-slate-200 text-slate-700"
          >
            <Bold className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            title="Miring (Italic)"
            onClick={() => insertSnippet('*', '*', 'teks miring')}
            className="p-1.5 rounded hover:bg-slate-200 text-slate-700"
          >
            <Italic className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            title="Garis Bawah"
            onClick={() => insertSnippet('__', '__', 'garis bawah')}
            className="p-1.5 rounded hover:bg-slate-200 text-slate-700"
          >
            <Underline className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            title="Daftar Poin"
            onClick={() => insertSnippet('\n- ', '', 'Poin pertama\n- Poin kedua')}
            className="p-1.5 rounded hover:bg-slate-200 text-slate-700"
          >
            <List className="w-3.5 h-3.5" />
          </button>

          <span className="h-4 w-px bg-slate-300 mx-1" />

          <button
            type="button"
            title="Pangkat ($x^{2}$)"
            onClick={() => insertSnippet('$', '^{2}$', 'x')}
            className="p-1.5 rounded hover:bg-slate-200 text-slate-700"
          >
            <Superscript className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            title="Subscript ($x_{1}$)"
            onClick={() => insertSnippet('$', '_{1}$', 'x')}
            className="p-1.5 rounded hover:bg-slate-200 text-slate-700"
          >
            <Subscript className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            title="Pecahan ($\\frac{a}{b}$)"
            onClick={() => insertSnippet('$\\frac{', '}{b}$', 'a')}
            className="px-2 py-1 rounded hover:bg-slate-200 text-slate-700 font-serif font-semibold text-[11px]"
          >
            a/b
          </button>
          <button
            type="button"
            title="Akar ($\\sqrt{x}$)"
            onClick={() => insertSnippet('$\\sqrt{', '}$', 'x')}
            className="px-2 py-1 rounded hover:bg-slate-200 text-slate-700 font-serif font-semibold text-[11px]"
          >
            √x
          </button>
          <button
            type="button"
            title="Sisipkan Tabel"
            onClick={insertTable}
            className="inline-flex items-center gap-1 px-2 py-1 rounded hover:bg-slate-200 text-slate-700 font-semibold text-[11px]"
          >
            <Table className="w-3.5 h-3.5" /> Tabel
          </button>

          <span className="h-4 w-px bg-slate-300 mx-1" />

          {['×', '÷', '±', '≤', '≥', '≠', 'π'].map((sym) => (
            <button
              key={sym}
              type="button"
              onClick={() => insertSnippet(sym)}
              className="px-1.5 py-0.5 rounded hover:bg-slate-200 text-slate-700 font-semibold text-xs"
            >
              {sym}
            </button>
          ))}
        </div>

        <textarea
          ref={textareaRef}
          required={required}
          rows={rows}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          className="w-full px-3 py-2 text-sm outline-none resize-y"
        />

        {showPreview && (
          <div className="p-3 bg-slate-50 border-t border-slate-200">
            <p className="text-[10px] font-bold uppercase text-slate-400 mb-1.5">Preview Tampilan Peserta:</p>
            <div className="text-sm text-slate-800 leading-relaxed">
              {value ? <RichContent text={value} /> : <span className="text-slate-400 italic">Belum ada teks...</span>}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
