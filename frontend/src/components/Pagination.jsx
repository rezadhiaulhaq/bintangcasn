import React from 'react';

export default function Pagination({ page, totalPages, total, onPageChange }) {
  if (!totalPages || totalPages <= 1) {
    return total ? <p className="text-xs text-slate-500 px-4 py-2">Total: {total} data</p> : null;
  }
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 border-t border-slate-200 bg-slate-50 rounded-b-xl text-xs">
      <span className="text-slate-600">
        Halaman <strong>{page}</strong> dari <strong>{totalPages}</strong> ({total} data)
      </span>
      <div className="flex items-center gap-1.5">
        <button
          disabled={page <= 1}
          onClick={() => onPageChange(page - 1)}
          className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white font-semibold disabled:opacity-40 hover:bg-slate-100"
        >
          ← Sebelumnya
        </button>
        <button
          disabled={page >= totalPages}
          onClick={() => onPageChange(page + 1)}
          className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white font-semibold disabled:opacity-40 hover:bg-slate-100"
        >
          Berikutnya →
        </button>
      </div>
    </div>
  );
}
