import { D, pair, hostile, cities, army, log, clamp, around } from './core.js';

export const goods = Object.fromEntries(D.market.map(x => [x.item, x]));
export const treaties = Object.fromEntries(D.treaties.map(x => [x.id, x]));
export const stats = ['command','might','intellect','politics','charm'];
export const holders = p => ['governor','general','idle','field'].includes(p.role);
export const court = (s, id) => Object.values(s.people).filter(p => p.owner === id && holders(p));
export const payroll = (s, id) => cities(s,id).reduce((v,c) => v + army(c), 0) + court(s,id).length * 30;
export const valid = (s, id) => !!s.factions[id]?.alive && !!cities(s,id).length;
const seats = [...new Set(D.cities.map(c=>c.owner))].sort();
export const ordered = s => {
  const offset = (s.month - 1) % seats.length;
  const extra=Object.keys(s.factions).filter(id=>!seats.includes(id)).sort();
  return [...seats.slice(offset), ...seats.slice(0,offset), ...extra];
};
export function notify(s, a, b, zh, en) {
  if (a === s.player || b === s.player) log(s, zh, en);
}
export function relation(s, a, b) {
  const key = pair(a, b);
  return s.deals[key] ??= { a, b, affinity: 0, until: {}, rejected: {} };
}
export const affinity = (s, a, b) => s.deals[pair(a,b)]?.affinity ?? 0;
export function adjust(s, a, b, delta) {
  const r = relation(s, a, b);
  r.affinity = clamp(r.affinity + delta, -100, 100);
}
export function rep(s, id, delta, breach = false) {
  const f = s.factions[id];
  f.rep = clamp(f.rep + delta);
  if (breach) f.breach = s.month;
}
export function willing(s, a, b, kind) {
  const r = s.deals[pair(a,b)];
  return (r?.until[kind] ?? 0) >= s.month && !hostile(s, a, b);
}
export function backing(s, id) {
  return Object.values(s.deals).find(r => r.backer === id && r.until.endorse >= s.month)?.candidate || '';
}
export function support(s,id) {
  const who = backing(s,id);
  return who && willing(s,id,who,'alliance') ? who : '';
}
export function localRecord(p, month, zh, en) {
  p.history.push({ month, zh, en });
  if (p.history.length > 32) p.history.shift();
}
export function freePerson(s,p) {
  const c = s.cities[p.city];
  if (c?.[p.role] === p.id) c[p.role] = '';
  Object.assign(p, { role: 'free', owner: '', loyalty: 0, left: s.month, captor:'', busy:false, low:0, idle:0 });
}
export function nearestHome(s,p) {
  let row=[s.cities[p.city]];
  const seen=new Set();
  while(row.length) {
    const dest=row.filter(c=>c.owner===p.owner).sort((a,b)=>a.id.localeCompare(b.id))[0];
    if(dest) return dest;
    for(const c of row) seen.add(c.id);
    row=[...new Set(row.flatMap(c=>around(s,c.id)).filter(c=>!seen.has(c.id)))];
  }
}
export function release(s,p) {
  const home = nearestHome(s,p);
  if (!home) return freePerson(s,p);
  Object.assign(p, { role:'idle', city:home.id,
    captor:'', released:s.month, loyalty:Math.max(50,p.loyalty), busy:true });
  localRecord(p,s.month,'获释归来','Returned from captivity');
}
export function importLoss(c, item, n) {
  c.imported[item] = Math.max(0, (c.imported[item] || 0) - n);
}
