import React, { useId } from 'react';

export default function BrandLogo({ size = 'md', showSubtitle = false, className = '' }) {
  const gradId = useId();
  const iconSize = size === 'sm' ? 'w-8 h-8' : size === 'lg' ? 'w-10 h-10' : 'w-9 h-9';
  const textSize = size === 'sm' ? 'text-base sm:text-lg' : size === 'lg' ? 'text-xl sm:text-2xl' : 'text-lg sm:text-xl';

  return (
    <span className={`inline-flex items-center gap-2.5 select-none ${className}`}>
      <svg
        viewBox="0 0 40 40"
        fill="none"
        aria-hidden="true"
        className={`${iconSize} shrink-0 drop-shadow-[0_4px_10px_rgba(37,99,235,0.22)]`}
      >
        <defs>
          <linearGradient id={gradId} x1="4" y1="4" x2="36" y2="36" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#2563EB" />
            <stop offset="100%" stopColor="#1D4ED8" />
          </linearGradient>
        </defs>
        <rect x="2" y="2" width="36" height="36" rx="10" fill={`url(#${gradId})`} />
        <path
          d="M20 7.5L29.5 11.2V19.6C29.5 25.4 25.4 30.1 20 32C14.6 30.1 10.5 25.4 10.5 19.6V11.2L20 7.5Z"
          stroke="#BFDBFE"
          strokeOpacity="0.6"
          strokeWidth="1.4"
          fill="#1E40AF"
          fillOpacity="0.35"
        />
        <path
          d="M20 12.2L22.1 16.9L27.2 17.4L23.4 20.9L24.5 25.9L20 23.3L15.5 25.9L16.6 20.9L12.8 17.4L17.9 16.9L20 12.2Z"
          fill="#FFFFFF"
        />
      </svg>
      <span className="flex flex-col leading-none">
        <span className={`font-extrabold tracking-tight text-[#1E2030] ${textSize}`}>
          Bintang<span className="text-[#2563EB]">CASN</span>
        </span>
        {showSubtitle && (
          <span className="text-[10px] font-bold tracking-wider uppercase text-[#525866] mt-1">
            Tryout CAT SKD
          </span>
        )}
      </span>
    </span>
  );
}
