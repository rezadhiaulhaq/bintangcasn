import React, { useEffect, useState } from 'react';
import { Upload, CheckCircle2, RotateCcw } from 'lucide-react';
import { formatRupiah } from '../utils/formatters';

/**
 * Two-step receipt uploader: selecting a file opens an inline image preview
 * and explicit confirmation step before uploading to the server.
 */
export default function ProofUploadConfirm({
  uploading = false,
  totalAmount,
  payerNotes = '',
  onConfirmUpload,
  buttonLabel = 'Pilih Bukti Transfer',
  className = '',
}) {
  const [pendingFile, setPendingFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState('');
  const [validationError, setValidationError] = useState('');

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  const clearSelection = () => {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setPendingFile(null);
    setPreviewUrl('');
    setValidationError('');
  };

  const handleFilePicked = (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    const allowedMime = ['image/jpeg', 'image/png', 'image/webp'];
    const allowedExt = /\.(jpe?g|png|webp)$/i;
    if (!allowedMime.includes(file.type) && !allowedExt.test(file.name || '')) {
      setValidationError('Format gambar harus JPG, JPEG, PNG, atau WEBP.');
      return;
    }
    if (file.size > 15 * 1024 * 1024) {
      setValidationError('Ukuran file terlalu besar. Maksimal 15 MB.');
      return;
    }

    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setValidationError('');
    setPendingFile(file);
    setPreviewUrl(URL.createObjectURL(file));
  };

  const handleConfirm = async () => {
    if (!pendingFile || uploading) return;
    await onConfirmUpload(pendingFile);
    clearSelection();
  };

  const formatFileSize = (bytes) => {
    if (!bytes) return '';
    if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  };

  return (
    <div className={`space-y-2.5 ${className}`}>
      {validationError && (
        <div
          role="alert"
          className="p-2.5 rounded-xl bg-[#FEE2E2] border border-[#FECACA] text-xs font-medium text-[#B91C1C]"
        >
          {validationError}
        </div>
      )}

      {pendingFile ? (
        <div className="p-3.5 rounded-2xl bg-[#F8FAFC] border border-[#BFDBFE] space-y-3">
          <div className="flex items-start gap-3">
            {previewUrl && (
              <img
                src={previewUrl}
                alt="Pratinjau bukti pembayaran"
                className="w-16 h-16 rounded-xl object-cover border border-slate-200 bg-white shrink-0"
              />
            )}
            <div className="min-w-0 flex-1 space-y-0.5">
              <p className="text-xs font-extrabold text-[#1E2030]">
                Konfirmasi: Apakah bukti sudah benar?
              </p>
              <p className="text-[11px] text-[#525866] truncate" title={pendingFile.name}>
                {pendingFile.name} ({formatFileSize(pendingFile.size)})
              </p>
              <p className="text-[11px] text-[#1D4ED8] font-semibold">
                Pastikan bukti transfer &amp; nominal {totalAmount ? formatRupiah(totalAmount) : ''} sudah sesuai sebelum dikirim.
                {payerNotes?.trim() ? ` Catatan: "${payerNotes.trim()}"` : ''}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              disabled={uploading}
              onClick={clearSelection}
              className="min-h-[40px] px-3 rounded-full border border-slate-200 bg-white text-[#525866] text-xs font-bold hover:bg-slate-50 inline-flex items-center justify-center gap-1.5 disabled:opacity-50"
            >
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Ganti File</span>
            </button>
            <button
              type="button"
              disabled={uploading}
              onClick={handleConfirm}
              className="min-h-[40px] px-3 rounded-full bg-[#15803D] text-white text-xs font-bold hover:opacity-95 inline-flex items-center justify-center gap-1.5 disabled:opacity-60"
            >
              <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{uploading ? 'Mengirim...' : 'Ya, Kirim Bukti'}</span>
            </button>
          </div>
        </div>
      ) : (
        <label className="w-full min-h-[42px] cursor-pointer inline-flex items-center justify-center gap-2 px-4 rounded-full bg-[#2563EB] text-white text-xs font-bold hover:bg-[#1D4ED8] transition-colors">
          <Upload className="w-4 h-4" aria-hidden="true" />
          <span>{buttonLabel}</span>
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp,image/*"
            disabled={uploading}
            className="hidden"
            onChange={handleFilePicked}
          />
        </label>
      )}
    </div>
  );
}
