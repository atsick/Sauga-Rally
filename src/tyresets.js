// (step 109, 23 Dec) THREE SETS OF TYRES FOR A RALLY: the set you start on and two more. A set taken off keeps its wear and can go back on.
// ts = { list: [{ c: compound, ty: the four wheels' state as tyres.js keeps it, or null = new }], cur: the set on the car }. Pure data (kept in the
// rally event) and pure functions (test/tyresets109.test.mjs).
export const MAX_SETS = 3;
const wearOf = (ty) => (ty ? ty.reduce((a, t) => a + t.wear, 0) / ty.length : 0);
export const startSets = (c) => ({ list: [{ c, ty: null }], cur: 0 });
export const setsLeft = (ts) => MAX_SETS - ts.list.length;
// what choosing compound c would mean: 'on' (it is on the car), 'used' (a set taken off earlier, the least worn), 'new' (a new set), 'none'
export function setFor(ts, c, tyNow) {
  if (ts.list[ts.cur].c === c) return { kind: 'on', wear: wearOf(tyNow) };
  let k = -1; ts.list.forEach((x, i) => { if (i !== ts.cur && x.c === c && (k < 0 || wearOf(x.ty) < wearOf(ts.list[k].ty))) k = i; });
  if (k >= 0) return { kind: 'used', k, wear: wearOf(ts.list[k].ty) };
  return { kind: setsLeft(ts) > 0 ? 'new' : 'none', wear: 0 };
}
// out of the service park with compound c on: the wheels' state for the car (null = new tyres). wantNew = a new set of the same compound
export function fitSet(ts, c, tyNow, wantNew) {
  const f = setFor(ts, c, tyNow), keep = () => { ts.list[ts.cur].ty = tyNow ? JSON.parse(JSON.stringify(tyNow)) : null; };
  if ((f.kind === 'on' && wantNew && setsLeft(ts) > 0) || f.kind === 'new') { keep(); ts.list.push({ c, ty: null }); ts.cur = ts.list.length - 1; return null; }
  if (f.kind === 'used') { keep(); ts.cur = f.k; return ts.list[f.k].ty; }
  return tyNow;
}
