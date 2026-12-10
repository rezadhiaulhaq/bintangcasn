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

export function computeBatchWindowMs(batch) {
  if (!batch?.exam_date || !batch?.start_time) return { startMs: 0, endMs: 0 };
  const isFlexible = batch.schedule_mode === 'FLEXIBLE';
  const startMs = new Date(
    isFlexible ? `${batch.exam_date}T00:00:00+07:00` : `${batch.exam_date}T${batch.start_time}+07:00`
  ).getTime();
  if (!Number.isFinite(startMs) || startMs <= 0) return { startMs: 0, endMs: 0 };
  if (isFlexible) return { startMs, endMs: 0 };
  const durationMins = Math.max(1, Number(batch.duration_minutes || 100));
  const endByDuration = startMs + durationMins * 60 * 1000;
  const endByClock = batch.end_time
    ? new Date(`${batch.exam_date}T${batch.end_time}+07:00`).getTime()
    : 0;
  const endMs =
    Number.isFinite(endByClock) && endByClock > startMs
      ? Math.min(endByClock, endByDuration)
      : endByDuration;
  return { startMs, endMs };
}

export function isBatchOpenForRegistration(batch, nowMs = Date.now()) {
  if (!batch) return false;
  if (!['OPEN', 'FULL'].includes(batch.registration_status)) return false;
  if (['ONGOING', 'COMPLETED', 'CANCELLED'].includes(batch.exam_status)) return false;
  if (batch.schedule_mode === 'FLEXIBLE') return true;
  const isTesting = String(batch.name || '').toLowerCase().includes('testing');
  if (isTesting || !batch.exam_date || !batch.start_time) return true;
  const { startMs } = computeBatchWindowMs(batch);
  return startMs <= 0 || nowMs < startMs;
}
