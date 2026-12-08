/**
 * Shared schedule & duration helpers for FIXED and FLEXIBLE exam batches.
 */

function parseTimeMinutes(timeStr) {
  if (!timeStr) return null;
  const parts = String(timeStr).trim().split(':');
  if (parts.length < 2) return null;
  const hh = Number(parts[0]);
  const mm = Number(parts[1]);
  if (!Number.isInteger(hh) || !Number.isInteger(mm) || hh < 0 || hh > 23 || mm < 0 || mm > 59) {
    return null;
  }
  return hh * 60 + mm;
}

function addMinutesToTimeStr(startTime, minutes) {
  const startMin = parseTimeMinutes(startTime);
  if (startMin === null) return startTime;
  const total = (startMin + Math.max(1, Number(minutes) || 0)) % (24 * 60);
  const hh = String(Math.floor(total / 60)).padStart(2, '0');
  const mm = String(total % 60).padStart(2, '0');
  return `${hh}:${mm}:00`;
}

function computeClockDurationMinutes(startTime, endTime) {
  const startMin = parseTimeMinutes(startTime);
  const endMin = parseTimeMinutes(endTime);
  if (startMin === null || endMin === null || endMin <= startMin) {
    return null;
  }
  return endMin - startMin;
}

/**
 * Computes the effective start and end timestamps (WIB / UTC+07:00) for a batch.
 * Never lets an exam window extend past end_time when end_time is later than start_time.
 */
function computeBatchWindow(batch) {
  const startDt = new Date(`${batch.exam_date}T${batch.start_time}+07:00`);
  const durationMins = Math.max(1, Number(batch.duration_minutes || 100));
  const endByDuration = new Date(startDt.getTime() + durationMins * 60 * 1000);
  const endByClock = batch.end_time ? new Date(`${batch.exam_date}T${batch.end_time}+07:00`) : null;
  const endDt =
    endByClock && !Number.isNaN(endByClock.getTime()) && endByClock > startDt
      ? new Date(Math.min(endByClock.getTime(), endByDuration.getTime()))
      : endByDuration;
  return { startDt, endDt };
}

/**
 * Normalizes start_time, end_time, and duration_minutes for create/update batch calls.
 */
function resolveBatchDurationAndTimes({
  startTime,
  endTime,
  durationMinutes,
  scheduleMode = 'FIXED',
  endTimeProvided = true,
}) {
  let nextStart = startTime;
  let nextEnd = endTime;
  let nextDur = Math.max(1, Number(durationMinutes || 100));

  if (!endTimeProvided && nextStart) {
    nextEnd = addMinutesToTimeStr(nextStart, nextDur);
  }

  if (scheduleMode !== 'FLEXIBLE' && nextStart && nextEnd) {
    const startMin = parseTimeMinutes(nextStart);
    const endMin = parseTimeMinutes(nextEnd);
    if (startMin !== null && endMin !== null) {
      if (endMin <= startMin) {
        const err = new Error('Jam selesai harus lebih besar dari jam mulai.');
        err.statusCode = 400;
        throw err;
      }
      const clockDiff = endMin - startMin;
      if (clockDiff < nextDur) {
        nextDur = clockDiff;
      }
    }
  }

  return {
    start_time: nextStart,
    end_time: nextEnd,
    duration_minutes: nextDur,
  };
}

module.exports = {
  parseTimeMinutes,
  addMinutesToTimeStr,
  computeClockDurationMinutes,
  computeBatchWindow,
  resolveBatchDurationAndTimes,
};
