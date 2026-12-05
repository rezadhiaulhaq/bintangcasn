import React, { useEffect, useRef, useState } from 'react';
import { Check, ChevronDown } from 'lucide-react';

export function buildBatchSelectOption(batch, formatTimeShort) {
  const max = Number(batch.max_participants || 100);
  const reg = Number(batch.registered_count || 0);
  const rem = Math.max(0, max - reg);

  let badgeText = `Sisa ${rem} kursi`;
  let badgeClass = 'bg-[#ECFDF5] text-[#15803D] border border-[#A7F3D0]';
  let disabled = false;

  if (rem === 0) {
    badgeText = '0 kursi · Penuh';
    badgeClass = 'bg-slate-200 text-slate-500 border border-slate-300';
    disabled = true;
  } else if (rem <= 19) {
    badgeClass = 'bg-[#FEE2E2] text-[#B91C1C] border border-[#FECACA]';
  } else if (rem <= 50) {
    badgeClass = 'bg-[#FEF9C3] text-[#854D0E] border border-[#FDE047]';
  }

  return {
    value: batch.id,
    triggerLabel: `${batch.name} · ${batch.exam_date}`,
    label: batch.name,
    sublabel: `${batch.exam_date} · ${formatTimeShort(batch.start_time)}–${formatTimeShort(batch.end_time)} WIB`,
    badgeText,
    badgeClass,
    disabled,
  };
}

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
  const enabledOptions = options.filter((opt) => !opt.disabled);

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
      } else if (e.key === 'ArrowDown' && enabledOptions.length > 0) {
        e.preventDefault();
        const curIdx = enabledOptions.findIndex((o) => o.value === value);
        const nextIdx = curIdx < 0 ? 0 : (curIdx + 1) % enabledOptions.length;
        onChange(enabledOptions[nextIdx].value);
      } else if (e.key === 'ArrowUp' && enabledOptions.length > 0) {
        e.preventDefault();
        const curIdx = enabledOptions.findIndex((o) => o.value === value);
        const prevIdx = curIdx <= 0 ? enabledOptions.length - 1 : curIdx - 1;
        onChange(enabledOptions[prevIdx].value);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [open, enabledOptions, value, onChange]);

  return (
    <div ref={containerRef} className="relative w-full min-w-0">
      <button
        id={id}
        type="button"
        disabled={disabled || options.length === 0}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={ariaLabel}
        onClick={() => setOpen((v) => !v)}
        className={`w-full min-w-0 min-h-[44px] px-3.5 py-2.5 rounded-xl border text-left text-xs sm:text-sm flex items-center justify-between gap-2 transition-colors ${
          open
            ? 'border-[#2563EB] ring-2 ring-[#2563EB]/20 bg-white'
            : 'border-slate-200 bg-white hover:border-[#93C5FD]'
        } disabled:bg-slate-50 disabled:text-slate-400`}
      >
        <div className="min-w-0 flex items-center justify-between gap-2 flex-1">
          <span className={`truncate font-medium ${selectedOption ? 'text-[#1E2030]' : 'text-[#64697D]'}`}>
            {selectedOption ? (selectedOption.triggerLabel || selectedOption.label) : placeholder}
          </span>
          {selectedOption?.badgeText && (
            <span className={`shrink-0 px-2.5 py-0.5 rounded-full text-[10px] font-bold font-telemetry ${selectedOption.badgeClass}`}>
              {selectedOption.badgeText}
            </span>
          )}
        </div>
        <ChevronDown
          className={`w-4 h-4 text-[#2563EB] shrink-0 transition-transform ${open ? 'rotate-180' : ''}`}
          aria-hidden="true"
        />
      </button>

      {open && options.length > 0 && (
        <ul
          role="listbox"
          aria-labelledby={id}
          className="absolute left-0 right-0 mt-1.5 z-30 rounded-2xl border border-slate-200/90 bg-white p-1.5 shadow-[0_20px_48px_-14px_rgba(30,64,175,0.22)] max-h-64 overflow-y-auto space-y-1"
        >
          {options.map((opt) => {
            const isSelected = opt.value === value;
            const isDisabled = Boolean(opt.disabled);
            return (
              <li key={opt.value} role="option" aria-selected={isSelected} aria-disabled={isDisabled}>
                <button
                  type="button"
                  disabled={isDisabled}
                  onClick={() => {
                    if (isDisabled) return;
                    onChange(opt.value);
                    setOpen(false);
                  }}
                  className={`w-full min-w-0 text-left min-h-[42px] px-3 py-2 rounded-xl flex items-center justify-between gap-2.5 transition-colors ${
                    isDisabled
                      ? 'bg-slate-100 text-slate-400 cursor-not-allowed'
                      : isSelected
                        ? 'bg-[#EFF6FF] text-[#1D4ED8]'
                        : 'text-[#1E2030] hover:bg-[#F4F8FF]'
                  }`}
                >
                  <div className="min-w-0 flex-1">
                    <p className={`text-xs sm:text-sm font-semibold truncate ${isDisabled ? 'text-slate-400' : ''}`}>
                      {opt.label}
                    </p>
                    {opt.sublabel && (
                      <p className={`text-[11px] mt-0.5 font-telemetry ${isDisabled ? 'text-slate-400' : 'text-[#525866]'}`}>
                        {opt.sublabel}
                      </p>
                    )}
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    {opt.badgeText && (
                      <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold font-telemetry ${opt.badgeClass}`}>
                        {opt.badgeText}
                      </span>
                    )}
                    {isSelected && !isDisabled && <Check className="w-4 h-4 text-[#2563EB] shrink-0" aria-hidden="true" />}
                  </div>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
