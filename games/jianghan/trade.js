// Local prices use integer copper per hundred units. Route lengths are measured in edges.
import {merchantCap} from './locality.js'
import {draw} from './seed.js'
export function pricePerHundred(base, target, stock) {
  const pressure = Math.floor(60 * (target - stock) / Math.max(1, target));
  return base * (100 + Math.max(-40, Math.min(60, pressure)));
}

const pathCache = new WeakMap();
// Topology is static; never cache political permissions, capacities or prices.
function pathsFrom(edges, start) {
  if (!pathCache.has(edges)) pathCache.set(edges, new Map());
  const cache = pathCache.get(edges);
  if (cache.has(start)) return cache.get(start);
  const destinations = new Map();
  function visit(here, cities, road) {
    if (road.length === 3) return;
    for (const edge of edges) {
      const next = edge.a === here ? edge.b : edge.b === here ? edge.a : null;
      if (!next || cities.includes(next)) continue;
      const path = { cities: [...cities, next], road: [...road, edge] };
      path.id = path.road.map(e => e.edge).join('-');
      if (!destinations.has(next)) destinations.set(next, []);
      destinations.get(next).push(path);
      visit(next, path.cities, path.road);
    }
  }
  visit(start, [start], []);
  cache.set(start, destinations);
  return destinations;
}

export function routes(edges, start, end) {
  return pathsFrom(edges, start).get(end) ?? [];
}

export function transportFee(road, load, tolls, discount = 0) {
  const haul = road.reduce((acc, e) => acc + Math.ceil(load / (e.mode === 'water' ? 20 : 10)), 2);
  return Math.max(1, Math.ceil(haul * (100 - discount) / 100)) + 5 * tolls;
}


import { D, level, pop, civ, cities, around, hostile, tr, cityName, pair, log, clamp } from './core.js';
import { goods, willing, ordered, payroll, notify, importLoss } from './politics-shared.js';


const size = (c, n) => typeof n === 'number' ? n : parseInt(n, 10) * Math.max(1,pop(c));

export function snapshot(c,s) {
  const h = level(c,'market');
  c.market = {
    slots: clamp(Math.floor(Math.min(c.merchant, merchantCap(c))/40), 1, 6),
    merchants:c.merchant, level:h, owner:c.owner, sent:0, incoming:{}, stock:{}, price:{}, target:{}, reserve:{}, cap:{},
  };
  const m = c.market;
  for (const g of D.market) {
    const i = g.item;
    m.stock[i] = c[i];
    m.target[i] = size(c,g.target);
    m.price[i] = pricePerHundred(g.base,m.target[i],c[i]);
    m.reserve[i] = Math.max(size(c,g.reserve), c.sale[i]?.min || 0);
    m.cap[i] = i === 'grain' ? [12000,18000,26000,36000][level(c,'granary')] +
      (s.factions[c.owner].tech.includes('reserve') ? 4000 : 0) : g.cap0;
  }
}

export function initMarket(s) {
  Object.assign(s, { standing:[], tradeHistory:[], convoys:[], failedTrades:[], sentOrders:[], serialTrade:0 });
  for(const c of Object.values(s.cities)) {
    Object.assign(c,{ sale:{}, saleNext:{}, imported:{}, retail:false, autoTrade:false, fair:'', tradeProducer:false });
    for (const g of D.market) c.imported[g.item] = 0;
  }
}
export function openMarket(s) {
  s.convoys = [];
  s.failedTrades = [];
  s.sentOrders = [];
  s.roadUse = {};
  s.tradeAI = [];
  s.roadPermits = Object.values(s.deals).filter(r => r.until.commerce >= s.month || r.until.passage >= s.month)
    .reduce((all,r) => {
      all[pair(r.a,r.b)] = {commerce:r.until.commerce>=s.month,passage:r.until.passage>=s.month};
      return all;
    }, {});
  for (const c of Object.values(s.cities)) {
    c.fair = '';
    Object.assign(c.sale,c.saleNext);
    c.saleNext = {};
    snapshot(c,s);
  }
  s.standing = s.standing.filter(o => s.cities[o.to].owner === o.buyer && s.cities[o.from].owner === o.seller);
}
export function offered(c,item,domestic=false) {
  const v = Math.min(c[item], c.market.stock[item]);
  return domestic ? v : c.sale[item]?.off || !c.market.level ? 0 : Math.max(0,v-c.market.reserve[item]);
}
export function roadCapacity(s,e) {
  if (s.blocked.includes(e.edge)) return 0;
  if (e.mode === 'land') return 600;
  let n = e.node === 'ferry' ? 1100 : 900;
  for (const c of [s.cities[e.a],s.cities[e.b]]) {
    const d = level(c,'dock');
    if (d) n += 100;
    if (d>1 && c.port==='transport') n += 300*(d-1);
  }
  return n;
}
function allow(s,a,b,type) {
  return s.roadPermits[pair(a,b)]?.[type] && willing(s,a,b,type);
}
function routeInfo(s, route, seller, buyer) {
  const out = s.cities[route.cities[0]];
  const middle = route.cities.slice(1,-1).map(id=>s.cities[id].owner);
  const tolls = middle.filter(f=>f!==seller && f!==buyer);
  for (const id of route.cities.slice(1,-1)) {
    const other = s.cities[id].owner;
    if (other===seller || other===buyer) continue;
    if (!allow(s,buyer,other,'passage')) return {error:tr(s,'须获过境许可 · ','Transit rights needed · ')+cityName(s,id)};
  }
  const free = Math.min(...route.road.map(e=>roadCapacity(s,e)-(s.roadUse[e.edge] || 0)));
  const discount = out.port==='commercial' && route.road[0].mode==='water' ?
    Math.max(0,level(out,'dock')-1)*20 : 0;
  return { free, discount, tolls, risk:route.road.some(e=>hostile(s,s.cities[e.a].owner,s.cities[e.b].owner)) };
}
const positive = n => Number.isSafeInteger(n) && n>0;
export function quote(s, o, funds = s.factions[s.cities[o.to]?.owner]?.cash) {
  const a = s.cities[o.from], b = s.cities[o.to], k = o.item;
  if (!a || !b || a===b || !Object.hasOwn(goods,k)) return {error:tr(s,'请选择不同的起讫城和货物','Select distinct ports and a commodity')};
  const buyer=b.owner, seller=a.owner, same=buyer===seller;
  const min = o.min ?? 1;
  if(!positive(o.n) || !positive(min) || min>o.n || (o.limit!=null && !positive(o.limit)))
    return {error:tr(s,'数量、下限及总价上限须为正整数','Use positive whole quantities and a valid limit')};
  if (!same && (!a.market.level || !b.market.level)) return {error:tr(s,'双方均需有集市','Both cities need markets')};
  if (!same && !allow(s,buyer,seller,'commerce')) return {error:tr(s,'月初须有生效的通商约','A trade treaty must be in force at opening')};
  if (a.market.sent >= a.market.slots) return {error:tr(s,'出发城商队已用尽','No caravans left at origin')};
  const stock = offered(a,k,same);
  const room = b.market.cap[k] - Math.max(b.market.stock[k],b[k]) - (b.market.incoming[k] || 0);
  if (stock < min) return {error:tr(s,'低于保有量或可售不足','Insufficient surplus at origin')};
  if (room < min) return {error:tr(s,'到货仓容不足','Destination store is full')};
  const price = same ? 0 : a.market.price[k];
  const cash = Math.min(o.limit ?? Infinity, funds);
  const escort = !same && b.escortMonth === s.month && !b.market.escorted ? 30 : 0;
  const sellerEscort = !same && a.escortMonth===s.month && !a.market.escorted ? 30 : 0;
  if (sellerEscort > s.factions[seller].cash) return {error:tr(s,'卖方护卫费不足','Seller cannot afford escort')};
  const options = [];
  let reason = tr(s,'三段路内无可用路径','No route within three legs');
  for (const path of routes(D.edges,a.id,b.id)) {
    if (o.path && o.path !== path.id) continue;
    const info = routeInfo(s,path,seller,buyer);
    if (info.error) { reason=info.error; continue; }
    const cap = Math.min(stock,room,Math.floor(info.free/goods[k].load),o.n);
    if (cap < min) { reason=tr(s,'余运力不足或道路已封','Road blocked or capacity exhausted'); continue; }
    const fee = n => transportFee(path.road, n*goods[k].load, info.tolls.length, info.discount)+escort;
    const bill = n => Math.ceil(price*n/100);
    let lo = 0, hi = cap;
    while (lo < hi) {
      const mid = Math.ceil((hi+lo)/2);
      if (fee(mid)+bill(mid)<=cash) lo=mid; else hi=mid-1;
    }
    if (lo < min) { reason=tr(s,'预算不足或超出价格上限','Insufficient funds or price limit'); continue; }
    options.push({ path:path.id, ids:path.road.map(e=>e.edge), via:path.cities, n:lo, price, freight:fee(lo),
      payment:bill(lo), total:fee(lo)+bill(lo), risk:info.risk, capacity:info.free, tolls:info.tolls, escort, sellerEscort,
      value:Math.floor(b.market.price[k]*lo/100), load:lo*goods[k].load });
  }
  return options.sort((x,y)=> y.n-x.n || x.freight-y.freight || x.ids.length-y.ids.length ||
    x.path.localeCompare(y.path))[0] ?? {error:reason};
}

export function marketOrder(s,o,fid) {
  const c=s.cities[o.city];
  const fail=tr(s,'只能管理己方城市','Select a city you govern');
  if (!c || c.owner!==fid) return fail;
  if (o.type==='politics.buy') {
    if (c.id!==o.to) return fail;
    const q=quote(s,o);
    if (q.error) return q.error;
    const seller=s.cities[o.from].owner;
    const repeat={...o, buyer:fid, seller, orderId:++s.serialTrade, created:s.month, failures:0};
    if (o.repeat) s.standing.push(repeat);
    const reserved=q.total;
    s.factions[fid].cash-=reserved;
    s.sentOrders.push({...repeat,reserved});
    return;
  }
  if (o.type==='politics.cancelTrade') {
    const match=s.standing.find(x=>x.orderId===o.id && x.buyer===fid);
    if (!match) return fail;
    s.standing.splice(s.standing.indexOf(match),1);
    return;
  }
  if (o.type==='politics.sell' && Object.hasOwn(goods,o.item)) {
    if (!Number.isSafeInteger(o.min) || o.min < 0 || o.min>c.market.cap[o.item]) return tr(s,'请核对保有量','Check the reserve level');
    c.saleNext[o.item]={off:!!o.off,min:o.min};
    return;
  }
  if (o.type==='politics.autoTrade') { c.autoTrade=!c.autoTrade; return; }
  if (o.type==='politics.retail') {
    if (!c.retail && (!c.market.level || c.market.merchants<40)) return tr(s,'需要集市与至少 40 商户','Requires a market and 40 merchants');
    c.retail=!c.retail;
    return;
  }
  if (o.type==='politics.fair') {
    if (c.fair || !c.market.level || c.order<45 || s.month%3 || !['people','merchant'].includes(o.fair))
      return tr(s,'季末仅可开集一次，须有集市且治安达45','Only once per quarter end, with a market and order 45');
    const n=o.fair==='people'?10:10*c.market.level;
    if(c.goods<n) return tr(s,'商品不足','Insufficient goods');
    c.fair=o.fair;
    c.fairCount=n;
    c.goods-=n;
    importLoss(c,'goods',n);
    return;
  }
  return fail;
}

function buyFor(s,c,item,floor) {
  const missing=c.market.target[item]-c.market.stock[item]-(c.market.incoming[item]||0);
  if (missing<=0) return;
  const funds=s.factions[c.owner].cash-floor;
  if (funds<=0) return;
  const choices=[];
  for (const id of pathsFrom(D.edges,c.id).keys()) {
    const a=s.cities[id];
    const own=a.owner===c.owner;
    if (!own && !allow(s,c.owner,a.owner,'commerce')) continue;
    // On the delta, divert optional purchases from a rival about to win.
    // Honour alliances, critical stocks, and explicit orders.
    if (!own && !s.classic && s.scenario==='delta' && s.factions[a.owner]?.alerts?.includes('economy') &&
        c.market.stock[item]>=c.market.reserve[item]/2 && !(item==='grain' && c.grain<3*pop(c)) &&
        !willing(s,c.owner,a.owner,'alliance')) continue;
    const n=Math.min(missing, own ? a[item]-a.market.target[item] : offered(a,item));
    if (n<1) continue;
    const o={from:id,to:c.id,n,item,buyer:c.owner,seller:a.owner,auto:true};
    const q=quote(s,o,funds);
    if (q.error) continue;
    if (!own && q.total*100>q.value*(item==='grain' && c.grain<pop(c)*2 ? 150 : 100)) continue;
    choices.push({q,o,own});
  }
  return choices.sort((a,b)=>Number(b.own)-Number(a.own) || a.q.total*b.q.n-b.q.total*a.q.n ||
    a.q.ids.length-b.q.ids.length || a.o.from.localeCompare(b.o.from))[0];
}

function ship(s,o,q) {
  const a=s.cities[o.from], b=s.cities[o.to], k=o.item;
  s.factions[o.buyer].cash-=q.total;
  s.factions[o.seller].cash-=q.sellerEscort;
  if (q.escort) b.market.escorted=true;
  if (q.sellerEscort) a.market.escorted=true;
  a[k]-=q.n;
  const marked=Math.min(a.imported[k],q.n);
  importLoss(a,k,q.n);
  a.market.sent++;
  b.market.incoming[k]=(b.market.incoming[k]||0)+q.n;
  for (const id of q.ids) s.roadUse[id]=(s.roadUse[id]||0)+q.load;
  s.convoys.push({...q,from:a.id,to:b.id,buyer:o.buyer,seller:o.seller,item:k,marked,month:s.month,orderId:o.orderId});
}

function trackResult(s,o,failed) {
  const repeat=s.standing.find(x=>x.orderId===o.orderId);
  if(!repeat) return;
  repeat.failures=failed?repeat.failures+1:0;
  if (repeat.failures===3) log(s,'商路连续三次受阻，已暂停。','Standing order paused after three failed runs.',repeat.buyer);
}

export function lockTrades(s) {
  const order=ordered(s);
  for (const c of Object.values(s.cities)) {
    for(const k of Object.keys(goods)) c.imported[k]=Math.min(c.imported[k],c[k]);
  }
  const queue=[...s.sentOrders,...s.standing.filter(x=>x.created<s.month && x.failures<3)];
  const rank=o=>o.buyer!==o.seller?2:o.item==='grain' && s.cities[o.to].grain < 2*pop(s.cities[o.to])?0:1;
  queue.sort((a,b)=>rank(a)-rank(b)||order.indexOf(a.buyer)-order.indexOf(b.buyer)||a.orderId-b.orderId);
  for(const o of queue) {
    const f=s.factions[o.buyer];
    const funds=o.reserved ?? Math.max(0, f.cash-2*payroll(s,o.buyer));
    if(o.reserved) f.cash+=o.reserved;
    const q=quote(s,o,funds);
    if (q.error || s.cities[o.from].owner!==o.seller || s.cities[o.to].owner!==o.buyer) {
      trackResult(s,o,true);
      log(s,'商单未发车 · '+(q.error||'所属变更'),'Order cancelled · '+(q.error||'ownership changed'),o.buyer,o.to);
    } else ship(s,o,q);
  }
  for(const fid of order) {
    const active=cities(s,fid).filter(c=>s.tradeAI.includes(fid) || c.autoTrade);
    if(!active.length) continue;
    const floor=Math.max(payroll(s,fid)*2, s.factions[fid].guardBudget || 0);
    for(const c of active) {
      const sequence=c.retail?['grain','goods','iron','horse','wood','stone']:['grain','iron','horse','wood','stone','goods'];
      for (const item of sequence) {
        const best=buyFor(s,c,item,floor);
        if (best) ship(s,best.o,best.q);
      }
    }
  }
  for(const q of s.convoys) for(const f of q.tolls) s.factions[f].cash+=5;
  s.sentOrders=[];
}


export function deliverTrades(s) {
  const quota={}, opposing=new Map();
  for(const c of Object.values(s.cities)) {
    if(c.changed) {
      if(c.fair) c.goods+=c.fairCount;
      Object.assign(c,{sale:{},saleNext:{},retail:false,autoTrade:false,fair:'',tradeProducer:false});
    }
  }
  for(const x of s.convoys) {
    if(x.status) continue;
    const a=s.cities[x.from], b=s.cities[x.to], k=x.item;
    const cut=x.ids.some(id=>s.blocked.includes(id));
    const lostTransit=x.via.slice(1,-1).some(id=>{
      const f=s.cities[id].owner;
      return f!==x.buyer && f!==x.seller && !allow(s,x.buyer,f,'passage');
    });
    const label=x.via.map(id=>cityName(s,id)).join(' → ');
    if (cut || lostTransit || b.owner!==x.buyer || b.changed) {
      x.status=cut?'blockade':'return';
      x.lost=cut?Math.floor(x.n/5):0;
      a[k]+=x.n-x.lost;
      a.imported[k]+=Math.max(0,x.marked-x.lost);
      s.factions[x.buyer].cash+=x.payment;
      if(cut) s.failedTrades.push(x);
      trackResult(s,x,true);
      notify(s,x.buyer,x.seller,label+' • 退运，损失 '+x.lost+'，退还货款 '+x.payment+' 文',
        label+' • Returned, lost '+x.lost+', refunded '+x.payment);
      continue;
    }
    x.status='arrived';
    b[k]+=x.n;
    s.factions[x.seller].cash+=x.payment;
    trackResult(s,x,false);
    const key=x.to+'-'+k;
    quota[key] ??= Math.max(0,b.market.target[k]-b.market.stock[k]);
    if (x.buyer===x.seller) {
      b.imported[k]+=x.marked;
      quota[key]=Math.max(0,quota[key]-x.n);
    } else {
      b.imported[k]+=x.n;
      x.qualify=x.n-x.marked;
      const id=pair(x.buyer,x.seller)+k;
      if (!opposing.has(id)) opposing.set(id,{first:x.buyer, signed:0});
      const side=opposing.get(id);
      side.signed+=x.qualify*(side.first===x.buyer?1:-1);
    }
    notify(s,x.buyer,x.seller,label+' • '+goods[k].zh+' '+x.n+'，货款 '+x.payment+' 文，运费 '+x.freight,
      label+' • '+x.n+' '+goods[k].en+', payment '+x.payment+', freight '+x.freight);
  }
  // Net physical imports by pair before apportioning the destination's opening shortage.
  for(const x of s.convoys) {
    if(x.status!=='arrived' || x.buyer===x.seller || x.valueBooked) continue;
    const side=opposing.get(pair(x.buyer,x.seller)+x.item);
    const sign=side.first===x.buyer?1:-1, key=x.to+'-'+x.item;
    const count=Math.min(x.qualify,Math.max(0,side.signed*sign));
    side.signed-=sign*count;
    const eligible=Math.min(count,quota[key]);
    quota[key]-=eligible;
    const {month,buyer,seller,from,to,item,n}=x;
    x.score=Math.floor(x.price*eligible/100);
    s.tradeHistory.push({month,buyer,seller,from,to,item,n,value:x.score});
    x.valueBooked=true;
  }
}

export function marketAI(s,fid) {
  if(!s.tradeAI.includes(fid)) s.tradeAI.push(fid);
  const f=s.factions[fid], own=cities(s,fid);
  const tradeGoal=f.goal==='economy';
  const value=s.tradeHistory.reduce((v,x)=>v+(x.buyer===fid||x.seller===fid ? x.value : 0),0);
  // Merchant councils choose between early saving and reinvestment once
  // per world. Leave 280 coins for purchases while building the reserve.
  const saveEarly=f.aim==='economy' && draw(s.seed,15,Number(fid.slice(1)))%2===0;
  const longReserve=Math.min(saveEarly?42000:37000,Math.max(18000,f.cash-280));
  // Do not let routine market orders consume the envoys' operating fund.
  f.guardBudget=f.goal==='politics' && f.style==='intrigue' ? 3400
    : tradeGoal && value>=4800 ? (value>=7500&&!s.classic?longReserve:18000) : 0;
  let producer=0;
  for(const c of own) {
    const nearWar=around(s,c.id).some(a=>hostile(s,fid,a.owner));
    const shortage=c.grain < pop(c)*3;
    c.retail=s.month>=3 && !shortage && !nearWar && !!c.market.level && c.market.merchants>=40;
    c.tradeProducer=tradeGoal && !nearWar && !shortage && c.goods<240 && producer++<2;
    c.saleNext.iron={off:nearWar};
    c.saleNext.horse={off:nearWar};
    c.saleNext.grain={off:nearWar || c.grain<6*pop(c),min:Math.min(c.market.cap.grain,8*pop(c))};
    if(s.month%3===0 && !shortage) {
      const relief=c.approval<(f.goal==='welfare'?80:65);
      if(relief || c.goods>130) marketOrder(s,{type:'politics.fair',city:c.id,fair:relief?'people':'merchant'},fid);
    }
  }
}
export function earnFair(s) {
  for(const c of Object.values(s.cities)) if(c.fair==='merchant' && !c.changed) {
    const value=c.fairCount*(s.weather[c.id]?.fair?12:8);
    s.factions[c.owner].cash+=value;
    c.ledger.fair=value;
    log(s,c.name+'行商集 +'+value+' 文',cityName(s,c.id)+' fair +'+value,c.owner,c.id);
  }
}
export function payRetail(s) {
  for(const c of Object.values(s.cities)) {
    if(!c.retail || c.changed || !level(c,'market') || c.market.merchants<40) continue;
    const n=Math.ceil(civ(c)/100);
    if(c.goods<n) {
      log(s,c.name+'募商缺 '+(n-c.goods)+' 商品',cityName(s,c.id)+' needs '+(n-c.goods)+' more goods',c.owner,c.id);
      continue;
    }
    c.goods-=n;
    importLoss(c,'goods',n);
    c.ledger.retail=n*12;
    s.factions[c.owner].cash+=n*12;
  }
}
