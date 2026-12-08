const test = require('node:test');
const assert = require('node:assert/strict');
const {
  computeBatchWindow,
  resolveBatchDurationAndTimes,
} = require('../src/utils/batchSchedule');

test('resolveBatchDurationAndTimes clamps 07:00-07:05 to 5 minutes even when default 100 is sent', () => {
  const result = resolveBatchDurationAndTimes({
    startTime: '07:00:00',
    endTime: '07:05:00',
    durationMinutes: 100,
    scheduleMode: 'FIXED',
    endTimeProvided: true,
  });
  assert.equal(result.duration_minutes, 5);
  assert.equal(result.end_time, '07:05:00');
});

test('resolveBatchDurationAndTimes throws 400 when end_time is before or equal to start_time in FIXED mode', () => {
  assert.throws(
    () =>
      resolveBatchDurationAndTimes({
        startTime: '09:00:00',
        endTime: '09:00:00',
        durationMinutes: 100,
        scheduleMode: 'FIXED',
        endTimeProvided: true,
      }),
    (err) => err.statusCode === 400
  );
});

test('resolveBatchDurationAndTimes recalculates end_time when only durationMinutes is supplied', () => {
  const result = resolveBatchDurationAndTimes({
    startTime: '07:00:00',
    endTime: '08:40:00',
    durationMinutes: 60,
    scheduleMode: 'FIXED',
    endTimeProvided: false,
  });
  assert.equal(result.end_time, '08:00:00');
  assert.equal(result.duration_minutes, 60);
});

test('computeBatchWindow enforces end_time cap even if DB row still has duration_minutes=100', () => {
  const { startDt, endDt } = computeBatchWindow({
    exam_date: '2026-12-08',
    start_time: '07:00:00',
    end_time: '07:05:00',
    duration_minutes: 100,
  });
  assert.equal(startDt.toISOString(), new Date('2026-12-08T07:00:00+07:00').toISOString());
  assert.equal(endDt.toISOString(), new Date('2026-12-08T07:05:00+07:00').toISOString());
});

test('computeBatchWindow uses exact duration when end_time aligns', () => {
  const { endDt } = computeBatchWindow({
    exam_date: '2026-12-08',
    start_time: '09:00:00',
    end_time: '10:40:00',
    duration_minutes: 100,
  });
  assert.equal(endDt.toISOString(), new Date('2026-12-08T10:40:00+07:00').toISOString());
});
