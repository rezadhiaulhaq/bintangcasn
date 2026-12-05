import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Calendar as CalendarIcon, ChevronLeft, ChevronRight, X } from 'lucide-react';

const MONTH_NAMES = [
  'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
  'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember',
];
const DAY_NAMES = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'];

function toYmd(year, monthIdx, day) {
  const m = String(monthIdx + 1).padStart(2, '0');
  const d = String(day).padStart(2, '0');
  return `${year}-${m}-${d}`;
}

function formatReadableDate(ymd) {
  if (!ymd) return '';
  const [y, m, d] = ymd.split('-').map(Number);
  if (!y || !m || !d) return ymd;
  const shortMonth = MONTH_NAMES[m - 1]?.slice(0, 3) || '';
  return `${d} ${shortMonth} ${y}`;
}

export default function CustomDatePicker({
  value,
  onChange,
  highlightedDates = [],
  placeholder = 'Pilih Tanggal',
  minDate = '',
  maxDate = '',
}) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef(null);

  const initialDate = useMemo(() => {
    if (value) {
      const [y, m] = value.split('-').map(Number);
      if (y && m) return { year: y, month: m - 1 };
    }
    const now = new Date();
    return { year: now.getFullYear(), month: now.getMonth() };
  }, [value]);

  const [viewYear, setViewYear] = useState(initialDate.year);
  const [viewMonth, setViewMonth] = useState(initialDate.month);

  useEffect(() => {
    if (value) {
      const [y, m] = value.split('-').map(Number);
      if (y && m) {
        setViewYear(y);
        setViewMonth(m - 1);
      }
    }
  }, [value]);

  useEffect(() => {
    if (!open) return undefined;
    const onClickOutside = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    const onKeyDown = (e) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onClickOutside);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onClickOutside);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  const highlightSet = useMemo(() => new Set(highlightedDates), [highlightedDates]);
  const todayStr = new Date().toISOString().slice(0, 10);

  const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
  const firstDayJs = new Date(viewYear, viewMonth, 1).getDay(); // 0=Sun..6=Sat
  const leadingBlanks = (firstDayJs + 6) % 7; // Monday-first grid

  const handlePrevMonth = () => {
    if (viewMonth === 0) {
      setViewMonth(11);
      setViewYear((y) => y - 1);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const handleNextMonth = () => {
    if (viewMonth === 11) {
      setViewMonth(0);
      setViewYear((y) => y + 1);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  return (
    <div ref={containerRef} className="relative">
      <div className="flex items-center gap-1">
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-haspopup="dialog"
          aria-expanded={open}
          className={`min-h-[42px] px-3.5 rounded-full border text-xs font-bold inline-flex items-center gap-2 transition-colors whitespace-nowrap ${
            open || value
              ? 'border-[#2563EB] bg-[#EFF6FF] text-[#1D4ED8]'
              : 'border-slate-200 bg-white text-[#1E2030] hover:border-[#93C5FD]'
          }`}
        >
          <CalendarIcon className="w-3.5 h-3.5 text-[#2563EB] shrink-0" aria-hidden="true" />
          <span className="font-telemetry">{value ? formatReadableDate(value) : placeholder}</span>
        </button>

        {value && (
          <button
            type="button"
            aria-label="Hapus filter tanggal"
            onClick={() => {
              onChange('');
              setOpen(false);
            }}
            className="inline-flex items-center justify-center w-9 h-9 rounded-full border border-slate-200 bg-white text-[#525866] hover:text-[#B91C1C] hover:border-rose-200"
          >
            <X className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        )}
      </div>

      {open && (
        <div
          role="dialog"
          aria-label="Pilih tanggal jadwal"
          className="absolute right-0 mt-2 w-72 rounded-2xl border border-slate-200/90 bg-white p-4 shadow-[0_20px_48px_-14px_rgba(30,64,175,0.24)] z-40 space-y-3"
        >
          <div className="flex items-center justify-between">
            <button
              type="button"
              onClick={handlePrevMonth}
              aria-label="Bulan sebelumnya"
              className="inline-flex items-center justify-center w-8 h-8 rounded-full hover:bg-[#EFF6FF] text-[#1E2030]"
            >
              <ChevronLeft className="w-4 h-4" aria-hidden="true" />
            </button>
            <p className="text-xs font-extrabold text-[#1E2030]">
              {MONTH_NAMES[viewMonth]} {viewYear}
            </p>
            <button
              type="button"
              onClick={handleNextMonth}
              aria-label="Bulan berikutnya"
              className="inline-flex items-center justify-center w-8 h-8 rounded-full hover:bg-[#EFF6FF] text-[#1E2030]"
            >
              <ChevronRight className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>

          <div className="grid grid-cols-7 gap-1 text-center">
            {DAY_NAMES.map((d) => (
              <span key={d} className="text-[10px] font-bold text-[#525866] py-1">
                {d}
              </span>
            ))}

            {Array.from({ length: leadingBlanks }).map((_, i) => (
              <span key={`blank-${i}`} />
            ))}

            {Array.from({ length: daysInMonth }).map((_, idx) => {
              const day = idx + 1;
              const ymd = toYmd(viewYear, viewMonth, day);
              const isSelected = value === ymd;
              const isToday = ymd === todayStr;
              const isDisabled = Boolean((minDate && ymd < minDate) || (maxDate && ymd > maxDate));
              const hasBatch = !isDisabled && highlightSet.has(ymd);

              return (
                <button
                  key={ymd}
                  type="button"
                  disabled={isDisabled}
                  onClick={() => {
                    if (isDisabled) return;
                    onChange(ymd);
                    setOpen(false);
                  }}
                  className={`relative h-8 rounded-lg text-xs font-telemetry font-bold flex flex-col items-center justify-center transition-colors ${
                    isDisabled
                      ? 'text-slate-300 cursor-not-allowed'
                      : isSelected
                        ? 'bg-[#2563EB] text-white'
                        : isToday
                          ? 'bg-[#EFF6FF] text-[#1D4ED8] border border-[#93C5FD]'
                          : 'text-[#1E2030] hover:bg-[#F4F8FF]'
                  }`}
                >
                  <span>{day}</span>
                  {hasBatch && (
                    <span
                      className={`w-1 h-1 rounded-full absolute bottom-1 ${
                        isSelected ? 'bg-white' : 'bg-[#2563EB]'
                      }`}
                      aria-hidden="true"
                    />
                  )}
                </button>
              );
            })}
          </div>

          <div className="flex items-center justify-between pt-2 border-t border-slate-100 text-[11px]">
            <button
              type="button"
              onClick={() => {
                onChange(todayStr);
                setOpen(false);
              }}
              className="font-bold text-[#2563EB] hover:underline"
            >
              Hari Ini
            </button>
            {value && (
              <button
                type="button"
                onClick={() => {
                  onChange('');
                  setOpen(false);
                }}
                className="font-bold text-[#525866] hover:text-[#1E2030]"
              >
                Reset Tanggal
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
