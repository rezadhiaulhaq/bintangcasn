import React, { useEffect, useRef, useState } from 'react';
import { Check, ChevronDown } from 'lucide-react';

export default function CustomSelect({
  id,
  value,
  onChange,
  options = [],
  placeholder = 'Pilih opsi',
  disabled = false,
  ariaLabel,
}) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef(null);

  const selectedOption = options.find((opt) => opt.value === value) || null;

  useEffect(() => {
    if (!open) return undefined;
    const handleClickOutside = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        setOpen(false);
      } else if (e.key === 'ArrowDown' && options.length > 0) {
        e.preventDefault();
        const curIdx = options.findIndex((o) => o.value === value);
        const nextIdx = curIdx < 0 ? 0 : (curIdx + 1) % options.length;
        onChange(options[nextIdx].value);
      } else if (e.key === 'ArrowUp' && options.length > 0) {
        e.preventDefault();
        const curIdx = options.findIndex((o) => o.value === value);
        const prevIdx = curIdx <= 0 ? options.length - 1 : curIdx - 1;
        onChange(options[prevIdx].value);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [open, options, value, onChange]);

  return (
    <div ref={containerRef} className="relative">
      <button
        id={id}
        type="button"
        disabled={disabled || options.length === 0}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={ariaLabel}
        onClick={() => setOpen((v) => !v)}
        className={`w-full min-h-[44px] px-3.5 py-2.5 rounded-xl border text-left text-xs sm:text-sm flex items-center justify-between gap-2 transition-colors ${
          open
            ? 'border-[#2563EB] ring-2 ring-[#2563EB]/20 bg-white'
            : 'border-slate-200 bg-white hover:border-[#93C5FD]'
        } disabled:bg-slate-50 disabled:text-slate-400`}
      >
        <span className={`truncate font-medium ${selectedOption ? 'text-[#1E2030]' : 'text-[#64697D]'}`}>
          {selectedOption ? selectedOption.label : placeholder}
        </span>
        <ChevronDown
          className={`w-4 h-4 text-[#2563EB] shrink-0 transition-transform ${open ? 'rotate-180' : ''}`}
          aria-hidden="true"
        />
      </button>

      {open && options.length > 0 && (
        <ul
          role="listbox"
          aria-labelledby={id}
          className="absolute left-0 right-0 mt-1.5 z-30 rounded-2xl border border-slate-200/90 bg-white p-1.5 shadow-[0_20px_48px_-14px_rgba(30,64,175,0.22)] max-h-64 overflow-y-auto space-y-0.5"
        >
          {options.map((opt) => {
            const isSelected = opt.value === value;
            return (
              <li key={opt.value} role="option" aria-selected={isSelected}>
                <button
                  type="button"
                  onClick={() => {
                    onChange(opt.value);
                    setOpen(false);
                  }}
                  className={`w-full text-left min-h-[42px] px-3 py-2 rounded-xl flex items-center justify-between gap-2 transition-colors ${
                    isSelected
                      ? 'bg-[#EFF6FF] text-[#1D4ED8]'
                      : 'text-[#1E2030] hover:bg-[#F4F8FF]'
                  }`}
                >
                  <div className="min-w-0">
                    <p className="text-xs sm:text-sm font-semibold truncate">{opt.label}</p>
                    {opt.sublabel && (
                      <p className="text-[11px] text-[#525866] mt-0.5 font-telemetry truncate">{opt.sublabel}</p>
                    )}
                  </div>
                  {isSelected && <Check className="w-4 h-4 text-[#2563EB] shrink-0" aria-hidden="true" />}
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
