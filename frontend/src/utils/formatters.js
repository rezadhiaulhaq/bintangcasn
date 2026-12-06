export function formatRupiah(amount) {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    minimumFractionDigits: 0,
  }).format(Number(amount || 0));
}

export function formatSeconds(sec) {
  const s = Math.max(0, Math.floor(sec || 0));
  const hrs = Math.floor(s / 3600);
  const mins = Math.floor((s % 3600) / 60);
  const rem = s % 60;
  return [hrs, mins, rem].map((v) => String(v).padStart(2, '0')).join(':');
}

export function formatCountdown(sec) {
  const s = Math.max(0, Math.floor(sec || 0));
  const days = Math.floor(s / 86400);
  const hrs = Math.floor((s % 86400) / 3600);
  const mins = Math.floor((s % 3600) / 60);
  const rem = s % 60;
  const clock = [hrs, mins, rem].map((v) => String(v).padStart(2, '0')).join(':');
  return days > 0 ? `${days} hari · ${clock}` : clock;
}

export function formatTimeShort(timeStr) {
  return timeStr ? timeStr.slice(0, 5) : '';
}
