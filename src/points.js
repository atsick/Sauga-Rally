// (step 91, 19 Dec) CHAMPIONSHIP POINTS (Ats's list): the rally's final classification 25-17-15-12-10-8-6-4-2-1, Super Sunday (the
// fastest over the rally's final day) 5-4-3-2-1 and the Power Stage (the fastest on the last stage) 5-4-3-2-1. Only crews that finish
// the rally score; the Super Sunday and Power Stage are ranked among them. Pure functions (test/points91.test.mjs).
export const RALLY_PTS = [25, 17, 15, 12, 10, 8, 6, 4, 2, 1], BONUS_PTS = [5, 4, 3, 2, 1];

// final: the rally classification [{ id, dnf }], fastest first; time(id, k): that crew's time on stage k (0-based); n: the number of
// stages; sundayN: how many of the last stages make the final day. Returns { id: { pos, rally, sunday, power, total } } for every
// crew in final (dnf: all 0, pos 0).
export function rallyPoints(final, time, n, sundayN) {
  const out = {}, fin = final.filter((r) => !r.dnf);
  for (const r of final) out[r.id] = { pos: 0, rally: 0, sunday: 0, power: 0, total: 0 };
  fin.forEach((r, k) => { out[r.id].pos = k + 1; out[r.id].rally = RALLY_PTS[k] || 0; });
  const days = [];
  for (let k = Math.max(0, n - Math.max(1, sundayN)); k < n; k++) days.push(k);
  const sum = (id) => days.reduce((a, k) => a + time(id, k), 0);
  const bySun = fin.map((r) => ({ id: r.id, t: sum(r.id) })).sort((a, b) => a.t - b.t);
  bySun.forEach((r, k) => { out[r.id].sunday = BONUS_PTS[k] || 0; });
  const byPow = fin.map((r) => ({ id: r.id, t: time(r.id, n - 1) })).sort((a, b) => a.t - b.t);
  byPow.forEach((r, k) => { out[r.id].power = BONUS_PTS[k] || 0; });
  for (const id of Object.keys(out)) { const p = out[id]; p.total = p.rally + p.sunday + p.power; }
  return out;
}

// the championship table. done: { rallyId: { pts: { id: { total, pos } } } } (the rallies driven so far), ids: [rallyId, ...] in
// order, crews: [{ id, name, car }]. Rows sorted by points; ties by the better best finish, then by more rally results.
export function champTable(done, ids, crews) {
  const rows = crews.map((c) => {
    const per = ids.map((rid) => (done[rid] && done[rid].pts && done[rid].pts[c.id] ? done[rid].pts[c.id] : null));
    const total = per.reduce((a, p) => a + (p ? p.total : 0), 0);
    const bestPos = Math.min(99, ...per.filter((p) => p && p.pos).map((p) => p.pos));
    return Object.assign({}, c, { per, total, bestPos });
  });
  return rows.sort((a, b) => b.total - a.total || a.bestPos - b.bestPos || a.name.localeCompare(b.name));
}

// (step 111) A SEASON: every rally once. c = the saved championship { rallies, closed, seasons: [{ champ, pos, pts, at }] }.
export const seasonDone = (c, ids) => ids.every((id) => !!c.rallies[id]);
export const nextRally = (c, ids) => (c.closed ? null : ids.find((id) => !c.rallies[id]) || null);
// the champion is crowned: the season goes into the history (once); rows = champTable(...)
export function closeSeason(c, rows, at) {
  if (c.closed) return c;
  const k = rows.findIndex((r) => r.me);
  return { ...c, closed: 1, seasons: (c.seasons || []).concat([{ champ: rows[0].name, pos: k + 1, pts: rows[k].total, at }]) };
}
export const newSeason = (c) => ({ rallies: {}, seasons: c.seasons || [] });
// a finished rally's result; after a closed season it is the first of a new one
export function addRally(c, id, rec) { const b = c.closed ? newSeason(c) : c; return { ...b, rallies: { ...b.rallies, [id]: rec } }; }
export const titles = (c) => (c.seasons || []).filter((s) => s.pos === 1).length;
