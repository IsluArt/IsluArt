// Pure number work for the cards, plus the sample data used when nothing was fetched.

/** Small seeded random generator: the same seed always draws the same card, so daily runs only commit real changes. */
export function random(seed) {
  let state = [...seed].reduce((hash, char) => Math.imul(hash ^ char.charCodeAt(0), 16777619), 2166136261);
  return () => {
    state = state + 0x6d2b79f5 | 0;
    let t = Math.imul(state ^ state >>> 15, state | 1);
    t ^= t + Math.imul(t ^ t >>> 7, t | 61);
    return ((t ^ t >>> 14) >>> 0) / 2 ** 32;
  };
}

/** Longest and current run of days with contributions. An empty today does not end the current streak yet. */
export function streaks(days) {
  let run = [], longest = [], current = [];
  days.forEach((day, i) => {
    if (day.count) run = [...run, day];
    else if (i < days.length - 1) run = [];
    if (run.length > longest.length) longest = run;
    current = run;
  });
  return { longest, current };
}

/** Language bytes as whole squares out of 100 (largest remainder, so they always add up), rare ones as "Other". */
export function languageSquares(bytes, limit = 6) {
  const sorted = Object.entries(bytes).filter(([, size]) => size > 0).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
  const total = sorted.reduce((sum, [, size]) => sum + size, 0);
  const shown = sorted.length > limit
    ? [...sorted.slice(0, limit - 1), ['Other', sorted.slice(limit - 1).reduce((sum, [, size]) => sum + size, 0)]]
    : sorted;
  const list = shown.map(([name, size]) => ({ name, percent: size / total * 100, squares: Math.floor(size / total * 100) }));
  let left = 100 - list.reduce((sum, l) => sum + l.squares, 0);
  for (const l of [...list].sort((a, b) => b.percent % 1 - a.percent % 1)) if (left-- > 0) l.squares++;
  return list;
}

/** Tower heights on a log scale: each block doubles the number, so 1 is one block and 512 is ten. */
export function towerBlocks(values, max = 10) {
  const raw = values.map(v => v > 0 ? 1 + Math.log2(v) : 0);
  const scale = Math.min(1, max / Math.max(...raw, 1));
  return raw.map(r => r && Math.max(1, Math.floor(r * scale + 1e-9)));
}

export function sampleData(username) {
  const next = random('sample');
  const start = Date.UTC(2025, 11, 21);
  const days = Array.from({ length: 369 }, (_, i) => {
    const busy = .35 + .3 * Math.sin(i / 38) + i / 1100;
    const streak = i >= 292 && i < 315 || i > 363;
    const count = streak || next() < busy ? 1 + Math.floor(next() ** 2 * 14) : 0;
    return { date: new Date(start + i * 864e5).toISOString().slice(0, 10), count, level: Math.min(4, Math.ceil(count / 3.5)) };
  });
  return {
    sample: true, username, commits: 412, pullRequests: 23, issues: 9, stars: 37, repos: 14, followers: 21,
    languages: { JavaScript: 41200, Java: 28400, Python: 15100, 'C++': 8600, HTML: 4100, CSS: 2600 },
    contributions: days.reduce((sum, d) => sum + d.count, 0), days,
  };
}
