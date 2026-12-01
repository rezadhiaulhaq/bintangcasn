/**
 * BKN SKD passing-grade presets and evaluation helper by formation track.
 */
function getFormationTrackConfigs(period) {
  const defaults = {
    UMUM: {
      label: 'Umum / Reguler',
      twk: period?.passing_grade_twk ?? 65,
      tiu: period?.passing_grade_tiu ?? 80,
      tkp: period?.passing_grade_tkp ?? 166,
      min_total: 0,
    },
    CUMLAUDE: {
      label: 'Cumlaude / Lulusan Terbaik',
      twk: 0,
      tiu: 85,
      tkp: 0,
      min_total: 311,
    },
    DISABILITAS_PAPUA: {
      label: 'Disabilitas / Putra-Putri Papua',
      twk: 0,
      tiu: 60,
      tkp: 0,
      min_total: 286,
    },
  };

  const custom = period?.formation_tracks_json;
  if (!custom || typeof custom !== 'object') return defaults;

  const merged = { ...defaults };
  for (const key of Object.keys(defaults)) {
    if (custom[key] && typeof custom[key] === 'object') {
      merged[key] = {
        ...defaults[key],
        twk: Number(custom[key].twk ?? defaults[key].twk),
        tiu: Number(custom[key].tiu ?? defaults[key].tiu),
        tkp: Number(custom[key].tkp ?? defaults[key].tkp),
        min_total: Number(custom[key].min_total ?? defaults[key].min_total),
      };
    }
  }
  return merged;
}

function evaluatePassingGrade({ twkScore, tiuScore, tkpScore, period, formationTrack = 'UMUM' }) {
  const configs = getFormationTrackConfigs(period);
  const trackKey = configs[formationTrack] ? formationTrack : 'UMUM';
  const cfg = configs[trackKey];

  const totalScore = twkScore + tiuScore + tkpScore;
  const passedTwk = twkScore >= cfg.twk;
  const passedTiu = tiuScore >= cfg.tiu;
  const passedTkp = tkpScore >= cfg.tkp;
  const passedTotal = totalScore >= (cfg.min_total || 0);
  const passedAll = passedTwk && passedTiu && passedTkp && passedTotal;

  return {
    trackKey,
    thresholds: cfg,
    passedTwk,
    passedTiu,
    passedTkp,
    passedTotal,
    passedAll,
  };
}

module.exports = {
  getFormationTrackConfigs,
  evaluatePassingGrade,
};
