import React, { useEffect, useState } from 'react';
import api from '../services/api';

/**
 * Fetches and displays an authenticated payment proof image via /api/payments/:id/proof.
 */
export default function AuthProofImage({ paymentId, alt = 'Bukti Transfer', className = '' }) {
  const [blobUrl, setBlobUrl] = useState(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    let active = true;
    let objectUrl = null;
    if (!paymentId) return undefined;

    setError(false);
    api.get(`/payments/${paymentId}/proof`, { responseType: 'blob' })
      .then((res) => {
        if (!active) return;
        objectUrl = URL.createObjectURL(res.data);
        setBlobUrl(objectUrl);
      })
      .catch(() => {
        if (active) setError(true);
      });

    return () => {
      active = false;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [paymentId]);

  if (error) {
    return (
      <div className="p-4 rounded-xl bg-slate-100 text-center text-xs text-slate-500">
        Gagal memuat pratinjau bukti transfer.
      </div>
    );
  }
  if (!blobUrl) {
    return (
      <div className="p-6 rounded-xl bg-slate-50 text-center text-xs text-slate-400">
        Memuat gambar bukti...
      </div>
    );
  }
  return <img src={blobUrl} alt={alt} className={className} />;
}
