const { test } = require('node:test');
const assert = require('node:assert/strict');
const { DUMMY_PARTICIPANT_PROFILES } = require('../src/utils/dummyParticipants');
const { computeBatchOccupancy, generateVariedDummyScores } = require('../src/services/dummyBatchService');

test('DUMMY_PARTICIPANT_PROFILES provides 100 unique pre-defined profiles (slots 1..100)', () => {
  assert.equal(DUMMY_PARTICIPANT_PROFILES.length, 100);
  const names = new Set(DUMMY_PARTICIPANT_PROFILES.map((p) => p.full_name));
  const slots = new Set(DUMMY_PARTICIPANT_PROFILES.map((p) => p.slot_index));
  assert.equal(names.size, 100);
  assert.equal(slots.size, 100);
  assert.equal(DUMMY_PARTICIPANT_PROFILES[0].slot_index, 1);
  assert.equal(DUMMY_PARTICIPANT_PROFILES[99].slot_index, 100);
});

test('computeBatchOccupancy calculates initial remaining seats, real additions, and FULL boundary', () => {
  const initial = computeBatchOccupancy({ max_participants: 100, dummy_seats: 68 }, 0);
  assert.equal(initial.totalOccupied, 68);
  assert.equal(initial.maxParticipants - initial.totalOccupied, 32);
  assert.equal(initial.isFull, false);

  const after10Real = computeBatchOccupancy({ max_participants: 100, dummy_seats: 68 }, 10);
  assert.equal(after10Real.totalOccupied, 78);
  assert.equal(after10Real.maxParticipants - after10Real.totalOccupied, 22);
  assert.equal(after10Real.isFull, false);

  const fullBatch = computeBatchOccupancy({ max_participants: 100, dummy_seats: 68 }, 32);
  assert.equal(fullBatch.totalOccupied, 100);
  assert.equal(fullBatch.isFull, true);
  assert.equal(fullBatch.registrationStatus, 'FULL');
});

test('generateVariedDummyScores produces valid varied SKD scores per batch', () => {
  const period = {
    twk_count: 30,
    tiu_count: 35,
    tkp_count: 45,
    passing_grade_twk: 65,
    passing_grade_tiu: 80,
    passing_grade_tkp: 166,
  };
  const totals = new Set();
  for (let i = 0; i < 40; i += 1) {
    const s = generateVariedDummyScores({ period, maxDurationMinutes: 100, elapsedSeconds: 3000 });
    assert.equal(s.twk_score % 5, 0);
    assert.equal(s.tiu_score % 5, 0);
    assert.ok(s.twk_score >= 0 && s.twk_score <= 150);
    assert.ok(s.tiu_score >= 0 && s.tiu_score <= 175);
    assert.ok(s.tkp_score >= 45 && s.tkp_score <= 225);
    assert.equal(s.total_score, s.twk_score + s.tiu_score + s.tkp_score);
    assert.equal(s.passed_all, s.twk_score >= 65 && s.tiu_score >= 80 && s.tkp_score >= 166);
    assert.ok(s.completion_seconds >= 45 && s.completion_seconds <= 3000);
    totals.add(s.total_score);
  }
  assert.ok(totals.size > 10, 'Expected varied total scores across generated dummy results');
});
