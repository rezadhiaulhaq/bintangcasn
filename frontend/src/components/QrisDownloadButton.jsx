import React, { useState } from 'react';
import { Download } from 'lucide-react';
import { BASE_ORIGIN } from '../services/api';

/**
 * Resolves a stored QRIS path or absolute URL against the configured API origin.
 */
export function resolveQrisImageUrl(imageUrl, baseOrigin = BASE_ORIGIN) {
  if (!imageUrl) return '';
  return imageUrl.startsWith('http') ? imageUrl : `${baseOrigin}${imageUrl}`;
}

/**
 * Builds a predictable download filename while preserving the uploaded image extension.
 */
export function buildQrisFilename(imageUrl, transactionCode) {
  const cleanUrl = String(imageUrl || '').split('?')[0];
  const extMatch = cleanUrl.match(/\.(png|jpe?g|webp|gif|svg)$/i);
  const ext = extMatch ? extMatch[1].toLowerCase() : 'png';
  const suffix = transactionCode ? `-${String(transactionCode).replace(/[^a-zA-Z0-9_-]/g, '')}` : '';
  return `QRIS-BintangCASN${suffix}.${ext}`;
}

export default function QrisDownloadButton({ imageUrl, transactionCode, className = '' }) {
  const [downloading, setDownloading] = useState(false);

  if (!imageUrl) return null;

  const resolvedUrl = resolveQrisImageUrl(imageUrl);
  const filename = buildQrisFilename(imageUrl, transactionCode);

  const handleDownload = async () => {
    if (downloading) return;
    setDownloading(true);
    try {
      const response = await fetch(resolvedUrl);
      if (!response.ok) throw new Error('Failed to fetch QRIS image');
      const blob = await response.blob();
      const objectUrl = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = objectUrl;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(objectUrl), 1500);
    } catch {
      const link = document.createElement('a');
      link.href = resolvedUrl;
      link.download = filename;
      link.target = '_blank';
      link.rel = 'noreferrer';
      document.body.appendChild(link);
      link.click();
      link.remove();
    } finally {
      setDownloading(false);
    }
  };

  return (
    <button
      type="button"
      onClick={handleDownload}
      disabled={downloading}
      className={`w-full min-h-[38px] px-3 py-1.5 rounded-xl bg-white border border-slate-200 hover:border-[#93C5FD] hover:bg-[#EFF6FF] text-xs font-bold text-[#1D4ED8] inline-flex items-center justify-center gap-1.5 transition-colors disabled:opacity-60 ${className}`}
    >
      <Download className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
      <span>{downloading ? 'Mengunduh...' : 'Download QRIS'}</span>
    </button>
  );
}
