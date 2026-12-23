import { initPeople, openPeople, personOrder, evacuateOffice, payPeople, updatePeople, staffAI } from './politics-officers.js';
import { initMarket, openMarket, marketOrder, lockTrades, deliverTrades, earnFair, payRetail, marketAI } from './trade.js';
import { initRelations, openRelations, diplomaticOrder, resolveLetters, settleRelations, strategy, diplomaticAI } from './politics-diplomacy.js';
import { clamp } from './core.js';
import {heroOrder} from './heroes.js';

export { declareWar } from './politics-diplomacy.js';
export { willing, affinity, support } from './politics-shared.js';

export function init(s) {
  initRelations(s);
  initPeople(s);
  initMarket(s);
}
export function open(s) {
  openRelations(s);
  openPeople(s);
  openMarket(s);
}
export function order(s,o) {
  const which=o.type.split('.')[1];
  if(which==='hero')return heroOrder(s,o);
  if(['hire','reward','dismiss','assign','release'].includes(which)) return personOrder(s,o,s.player);
  if(['buy','sell','cancelTrade','fair','autoTrade','retail'].includes(which)) return marketOrder(s,o,s.player);
  return diplomaticOrder(s,o,s.player);
}
export function auto(s,id) {
  if (!s.factions[id]?.alive) return;
  strategy(s,id); staffAI(s,id);
  diplomaticAI(s,id);
  marketAI(s,id);
}
export function lock(s) {
  resolveLetters(s);
  lockTrades(s);
}
export function deliver(s) {
  deliverTrades(s);
  evacuateOffice(s);
}
export const produce=earnFair;
export function pay(s) {
  payPeople(s);
  payRetail(s);
}
export function end(s) {
  for (const c of Object.values(s.cities)) if(!c.changed && c.fair==='people') c.approval=clamp(c.approval+1);
  updatePeople(s);
  settleRelations(s);
}


export { view, action } from './politics-ui.js';
