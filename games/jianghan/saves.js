// IndexedDB stores the JSON envelope used for file exports as well. A single
// transaction publishes both the validated snapshot and the lightweight slot list.
import { D, pair } from './core.js';
import {initHeroes,validateHeroes} from './heroes.js';
import {validate as validateAdventure,migrate as migrateAdventure} from './adventure-rules.js';

import {validSeed} from './seed.js'
const slots=['current','start','previous','battle',...Array.from({length:10},(_,i)=>String(i+1))];
const cities=new Set(D.cities.map(c=>c.city));
const seats=new Set(D.cities.map(c=>c.owner));
const realms=new Set([...seats,...D.cities.map(c=>'N'+c.city.slice(1))]);
const people=new Set(D.officers.map(p=>p.id));
const officerTemplates=new Map(D.officers.map(p=>[p.id,p]));
const goods=new Set(D.market.map(g=>g.item));
const troops=new Set(D.units.map(u=>u.id));
const edges=new Set(D.edges.map(e=>e.edge));
const buildings=new Set(D.buildings.map(b=>b.id));
const tech=new Set(D.tech.map(t=>t.id));
const policies=group=>new Set(D.policy.filter(p=>p.group===group).map(p=>p.id));
const tax=policies('tax'), ration=policies('food');
const treaties=new Set(D.treaties.map(t=>t.id));
const fields=new Set(D.fields.map(f=>f.field_id));
const array=Array.isArray;
const object=v=>v!==null && typeof v==='object' && !array(v);
const whole=(v,max=Number.MAX_SAFE_INTEGER)=>Number.isSafeInteger(v)&&v>=0&&v<=max;
const positive=v=>whole(v)&&v>0;
const known=(v,set)=>typeof v==='string' && set.has(v);
const optional=(v,set)=>v==null||v===''||known(v,set);
const unique=list=>new Set(list).size===list.length;
const validPair=k=>{ const [a,b]=k.split('|'); return realms.has(a)&&realms.has(b)&&a!==b&&k===pair(a,b); };
const assert=(ok,field='')=>{
  if(!ok) throw Error('存档数据无效 / Invalid save'+(field?' · '+field:''));
};
function checkSlot(slot) {
  if(!slots.includes(slot)) throw Error('存档位置无效 / Unknown save slot');
}
const forbiddenKeys=new Set(['__proto__','prototype','constructor']);
const unsafe=/[<>\u0000]/;
// Do not pass executable markup, prototype keys, or pathological nesting to the UI or merger.
function clean(value,depth=0) {
  assert(depth<=48);
  if(typeof value==='string') assert(value.length<=65536 && !unsafe.test(value));
  else if(typeof value==='number') assert(Number.isFinite(value)&&Math.abs(value)<=Number.MAX_SAFE_INTEGER);
  else if(array(value)) for(const v of value) clean(v,depth+1);
  else if(object(value)) for(const k of Object.keys(value)) {
    assert(!forbiddenKeys.has(k) && k.length<=256 && !unsafe.test(k));
    clean(value[k],depth+1);
  }
}
function checkDictionary(map,keys) {
  assert(object(map) && Object.keys(map).length===keys.size);
  for(const id of keys) assert(map[id]?.id===id,id);
}
function checkTroops(v) {
  assert(object(v));
  for(const [k,n] of Object.entries(v)) assert(troops.has(k)&&whole(n,1000000),'troops');
}
function checkMarch(m) {
  assert(object(m)&&cities.has(m.from)&&cities.has(m.to)&&realms.has(m.owner)&&optional(m.general,people),'march');
  if(m.edge) assert(edges.has(m.edge));
  if(m.enemy) assert(realms.has(m.enemy));
  checkTroops(m.units);
}
function checkCity(c,s) {
  const id=c.id;
  assert(c.city===id && realms.has(c.owner) && optional(c.governor,people) && optional(c.general,people),id);
  assert(!c.general || c.general!==c.governor,id);
  assert(['farm','work','merchant','labor','reserve','recruits','crop','wall'].every(k=>whole(c[k])),id);
  assert(['order','approval','health'].every(k=>whole(c[k],100)),id);
  assert(tax.has(c.tax) && ration.has(c.ration) && ['mixed','goods','timber','quarry'].includes(c.craft),id);
  assert(object(c.buildings) && array(c.damaged) && c.damaged.every(k=>buildings.has(k)),id);
  for(const [k,n] of Object.entries(c.buildings)) assert(buildings.has(k)&&whole(n,3),id);
  assert(object(c.sale)&&object(c.saleNext)&&object(c.baseline)&&object(c.ledger)&&object(c.imported)&&object(c.market),id);
  for(const k of goods) {
    assert(whole(c[k])&&whole(c.imported[k]),id);
    for(const n of ['price','stock','target','cap','reserve']) assert(whole(c.market[n]?.[k]),id);
  }
  checkTroops(c.troops);
  for(const u of troops) if(u!=='levy') assert(whole(c.troops[u]),id);
  assert(array(c.training)&&c.training.every(x=>positive(x.n)&&troops.has(x.kind)&&whole(x.remaining)),id);
  assert(array(c.wounded)&&c.wounded.every(x=>positive(x.n)&&positive(x.due)),id);
  if(c.project) assert((buildings.has(c.project.id)||c.project.mode==='fort')&&whole(c.project.left),id);
  if(c.march) checkMarch(c.march);
  // During P3 a garrison can be detached, so office/roster consistency is required only at planning.
  if(s.phase==='plan') for(const k of ['governor','general']) if(c[k]) {
    const p=s.people[c[k]];
    assert(p.role===k&&p.city===c.id&&p.owner===c.owner,id);
  }
}
function checkBoat(b) {
  const c=b.crossing;
  assert(cities.has(b.from)&&cities.has(b.to)&&realms.has(b.owner)&&array(b.options)&&b.options.every(k=>cities.has(k)));
  assert(positive(c.day)&&c.day<=12&&array(c.history)&&whole(c.boats,6)&&whole(c.gate,3)&&whole(c.grain));
  assert(array(c.force)&&c.force.length===2&&c.force.every(n=>whole(n,6)));
}
function checkEncounter(e) {
  assert(fields.has(e.field));
  checkMarch(e.left); checkMarch(e.right);
}
function checkBattle(s) {
  const f=s.front, b=s.battle;
  assert(object(f)&&object(b)&&['edges','sieges','evacuate'].includes(f.stage),'battle');
  for(const key of ['meetings','returns','sieges','retreats','crossings']) assert(array(f[key]));
  f.meetings.forEach(checkEncounter);
  for(const m of [...f.returns,...f.sieges,...f.retreats]) checkMarch(m);
  f.crossings.forEach(checkBoat);
  if(b.type==='crossing') { checkBoat(b); return; }
  assert(b.type==='field'&&[0,1].includes(b.human));
  checkEncounter(b.task);
  const z=b.board;
  if(z.terrain!==undefined){
    const zone=D.localities.find(c=>c.city===b.task.right.from)?.zone;
    assert(z.field==='siege' && ((zone==='south'&&z.terrain==='grove') ||
      (zone==='west'&&z.terrain==='slope')),'battle terrain');
  }
  assert(z.field===b.task.field && positive(z.round) && array(z.log) && array(z.sides) && z.sides.length===2);
  for(const [i,side] of z.sides.entries())if(side.origin!==undefined)assert(side.origin===(i?b.task.right:b.task.left).from,'battle origin');
  assert(['deploy','orders','move','done'].includes(z.step)&&array(z.units)&&array(z.queue));
  assert(unique(z.units.map(u=>u.id)) && unique(z.queue));
  for(const u of z.units) assert(troops.has(u.kind)&&whole(u.side,1)&&u.id===u.side+':'+u.kind&&whole(u.hp)&&whole(u.at,44));
  assert(z.queue.every(id=>z.units.some(u=>u.id===id)));
}
function checkTrade(m) {
  assert(cities.has(m.from)&&cities.has(m.to)&&realms.has(m.buyer)&&realms.has(m.seller)&&goods.has(m.item)&&positive(m.n),'trade');
  if(m.ids) assert(array(m.ids)&&m.ids.every(k=>edges.has(k))&&array(m.via)&&m.via.every(k=>cities.has(k)));
}
function checkWorld(s) {
  assert(s?.counsel===undefined||typeof s.counsel==='boolean','counsel')
  if(s?.version!==1) throw Error('存档版本不兼容，原文件请留作备份 / Unsupported save version. Keep the original file.');
  if(s.expansion===undefined){
    // Retain old appointments and add only the 54 new free officers.
    if(Object.keys(s.people).length===81)for(const p of D.officers.slice(81)){
      s.people[p.id]={...p,city:p.home,owner:'',role:'free',loyalty:0,history:[],merit:0,low:0,idle:0,rank:0,award:-3,idealMonth:-6,left:-3,months:0}
    }
    initHeroes(s)
    s.expansion=2
  }else assert(object(s.adventure),'adventure')
  assert(s.expansion===2||s.expansion===3,'expansion')
  assert(positive(s.month)&&validSeed(s.seed)&&['standard','frontier','delta'].includes(s.scenario),'campaign');
  assert(['zh','en'].includes(s.lang)&&realms.has(s.player)&&s.player.startsWith('F'),'player');
  assert(['plan','battle','asylum','over'].includes(s.phase),'phase');
  checkDictionary(s.cities,cities);
  const active=new Set(Object.keys(s.factions));
  assert([...active].every(id=>realms.has(id))&&[...seats].every(id=>active.has(id)),'factions');
  checkDictionary(s.factions,active);
  for(const c of Object.values(s.cities))assert(active.has(c.owner),'owner');
  checkDictionary(s.people,people);
  validateHeroes(s);
  if(s.expansion===2)migrateAdventure(s);
  validateAdventure(s);
  for(const name of ['logs','wars','blocked','history','events','claims','letters','duties','accessions','transfers',
    'standing','tradeHistory','convoys','failedTrades','sentOrders','relocations','campaigns','marches','clashes','tradeAI'])
    assert(array(s[name]),name);
  for(const name of ['weather','deals','friends','intel','roadUse','roadPermits','asylum','opening']) assert(object(s[name]),name);
  for(const c of Object.values(s.cities)) checkCity(c,s);
  for(const f of Object.values(s.factions)) {
    assert(typeof f.alive==='boolean'&&optional(f.capital,cities)&&whole(f.cash)&&whole(f.science)&&whole(f.rep,100),f.id);
    assert(array(f.tech)&&unique(f.tech)&&f.tech.every(x=>tech.has(x)),f.id);
    assert(array(f.actions)&&f.actions.every(a=>realms.has(a))&&array(f.peaceful),f.id);
  }
  for(const p of Object.values(s.people)) {
    const template=officerTemplates.get(p.id);
    assert(p.home===template.home && p.talent===template.talent && p.ideal===template.ideal,p.id);
    assert(cities.has(p.city)&&cities.has(p.home)&&optional(p.owner,realms)&&optional(p.captor,realms),p.id);
    assert(['governor','general','field','free','idle','captive'].includes(p.role)&&array(p.history)&&whole(p.loyalty,100),p.id);
    assert(['command','might','intellect','charm','politics'].every(k=>whole(p[k],100)),p.id);
    if(p.role!=='free') assert(realms.has(p.owner),p.id);
    if(p.role==='captive') assert(realms.has(p.captor),p.id);
  }
  assert(s.blocked.every(k=>edges.has(k))&&s.wars.every(validPair)&&unique(s.wars),'roads');
  for(const [k,d] of Object.entries(s.deals)) {
    assert(validPair(k)&&pair(d.a,d.b)===k&&object(d.until)&&object(d.rejected),'deals');
    assert(Object.keys(d.until).every(t=>treaties.has(t)&&whole(d.until[t])),'treaties');
  }
  for(const m of s.letters) {
    assert(realms.has(m.a)&&realms.has(m.b)&&m.a!==m.b&&treaties.has(m.kind)&&optional(m.envoy,people)&&whole(m.fee),'letters');
    if(m.kind==='ransom') assert(people.has(m.target));
    if(m.kind==='campaign') assert(realms.has(m.target));
  }
  for(const d of s.duties) assert(realms.has(d.actor)&&realms.has(d.ally)&&realms.has(d.enemy)&&positive(d.due));
  for(const m of s.accessions) assert(realms.has(m.a)&&realms.has(m.b)&&cities.has(m.city)&&cities.has(m.receiver));
  for(const x of s.transfers) assert(realms.has(x.owner)&&array(x.steps)&&x.steps.every(m=>people.has(m.id)&&cities.has(m.city)&&cities.has(m.from)));
  for(const m of s.events) assert(whole(m.id,11)&&cities.has(m.city)&&realms.has(m.owner)&&optional(m.person,people));
  for(const n of ['standing','tradeHistory','convoys','failedTrades','sentOrders']) s[n].forEach(checkTrade);
  for(const n of ['standing','sentOrders']) assert(unique(s[n].map(o=>o.orderId)) && s[n].every(o=>positive(o.orderId)));
  assert(unique(s.letters.map(m=>m.id))&&unique(s.duties.map(m=>m.id)));
  s.marches.forEach(checkMarch);
  if(s.phase==='battle') checkBattle(s);
  if(s.phase==='asylum') assert(realms.has(s.request?.id)&&cities.has(s.request?.city));
  if(s.phase==='over') assert(array(s.result?.rank)&&optional(s.result.winner,realms));
}

export function decode(text) {
  assert(typeof text==='string'&&text.length>0&&text.length<=16*1024*1024);
  let result;
  try { result=JSON.parse(text); } catch { throw Error('存档不是有效的 JSON / Invalid JSON save'); }
  try {
    clean(result);
    assert(object(result)&&cities.has(result.cid)&&array(result.orders));
    if(result.archive!==undefined) {
      assert(array(result.archive)&&result.archive.length<=120,'archive');
      for(const chapter of result.archive) assert(positive(chapter.month)&&array(chapter.data)&&chapter.data.length<=512&&
        chapter.data.every(x=>typeof x==='string'&&/^[a-zA-Z0-9+/]+=*$/.test(x)),'archive');
    }
    assert(result.name==null || typeof result.name==='string'&&result.name.length<=120);
    checkWorld(result.s);
    if(result.base!=null) {
      checkWorld(result.base);
      assert(result.base.phase==='plan'&&['month','seed','scenario','player'].every(k=>result.base[k]===result.s[k]),'base');
    }
    for(const {o,label,advice} of result.orders) {
      assert(advice===undefined||typeof advice==='string'&&advice.length<=100,'advice')
      assert(object(o)&&typeof label==='string'&&optional(o.city,cities),'order');
      assert(o.type==='event'||/^(?:economy|war|politics|adventure)\.[a-zA-Z]+$/.test(o.type),'order type');
      assert(optional(o.to,cities) && optional(o.from,cities) && optional(o.other,realms),'order references');
    }
  } catch(error) {
    if(error instanceof TypeError) throw Error('存档数据不完整 / Incomplete save');
    throw error;
  }
  return result;
}


const databaseName='jianghan-chunqiu';
const ioError=error=>error?.name==='QuotaExceededError'?
  Error('空间不足，原存档已保留。请导出或删除副本 / Storage full. The previous save was kept. Export or delete a copy.'):
  Error('存档读写失败，请检查浏览器存储权限 / Cannot access saves. Check browser storage permissions.');
let opening;
function database() {
  if(!opening) opening=new Promise((resolve,reject)=>{
    let req, blocked=false;
    try { req=globalThis.indexedDB.open(databaseName,1); } catch(e) { reject(ioError(e)); return; }
    req.onupgradeneeded=()=>{
      const db=req.result;
      db.createObjectStore('files');
      db.createObjectStore('headers',{keyPath:'slot'});
    };
    req.onblocked=()=>{
      blocked=true;
      reject(Error('另一个窗口正在使用旧版存档，请关闭后重试 / Close older game tabs and retry.'));
    };
    req.onerror=()=>reject(ioError(req.error));
    req.onsuccess=()=>{
      const db=req.result;
      if(blocked) { db.close(); return; }
      db.onversionchange=()=>{ db.close(); opening=null; };
      db.onclose=()=>{ opening=null; };
      resolve(db);
    };
  }).catch(e=>{ opening=null; throw e; });
  return opening;
}
async function transaction(mode,run) {
  const db=await database();
  return new Promise((resolve,reject)=>{
    let tx, result;
    try {
      tx=db.transaction(['files','headers'],mode);
      tx.oncomplete=()=>resolve(result?.result);
      tx.onabort=()=>reject(ioError(tx.error));
      result=run(tx.objectStore('files'),tx.objectStore('headers'));
    } catch(error) {
      tx?.abort();
      reject(ioError(error));
    }
  });
}

export async function save(slot,record) {
  checkSlot(slot);
  // Freeze the caller's mutable world before the first asynchronous step.
  const text=JSON.stringify(record);
  const {s,name}=decode(text);
  const {month,player,phase,scenario,seed,gameId}=s;
  const meta={slot,name:name||'',month,player,date:Date.now(),phase,scenario,seed,gameId};
  await transaction('readwrite',(files,headers)=>{
    const put=()=>{
      files.put(text,slot);
      headers.put(meta);
    };
    if(slot!=='start') { put(); return; }
    const read=headers.get('start');
    read.onsuccess=()=>{
      const last=read.result;
      if(last && last.month<month && last.player===player && last.scenario===scenario &&
        last.seed===seed && last.gameId===gameId) {
        const prior=files.get('start');
        prior.onsuccess=()=>{
          if(prior.result) {
            files.put(prior.result,'previous');
            headers.put({...last,slot:'previous'});
          }
          put();
        };
      } else put();
    };
  });
}

export async function load(slot) {
  checkSlot(slot);
  const text=await transaction('readonly',files=>files.get(slot));
  return text===undefined?null:decode(text);
}

export async function list() {
  const entries=await transaction('readonly',(_,headers)=>headers.getAll());
  return entries.filter(row=>slots.includes(row.slot)).sort((a,b)=>slots.indexOf(a.slot)-slots.indexOf(b.slot))
    .map(({slot,name,month,player,date,phase,scenario})=>({slot,name,month,player,date,phase,scenario}));
}

export async function erase(slot) {
  checkSlot(slot);
  await transaction('readwrite',(files,headers)=>{
    files.delete(slot);
    headers.delete(slot);
  });
}
