
import test from 'node:test';
import assert from 'node:assert/strict';
import {createWorld, pair} from '../games/jianghan/core.js';
import * as game from '../games/jianghan/politics.js';
import {relation, backing} from '../games/jianghan/politics-shared.js';
import {recruitQuote} from '../games/jianghan/politics-officers.js';
import {quote, snapshot, pricePerHundred} from '../games/jianghan/trade.js';

function world(opts) {
  const s=createWorld(opts);
  game.init(s);
  game.open(s);
  return s;
}
function next(s) {
  s.month++;
  for(const c of Object.values(s.cities)) c.ledger={};
  game.open(s);
}
const order=(s,type,options={})=>game.order(s,{type:'politics.'+type,city:'C01',...options});
const pass=(s,type,options)=>assert.equal(order(s,type,options),undefined);
const iron={from:'C05',to:'C01',item:'iron',n:20};
function openRoad() {
  const s=world();
  relation(s,'F1','F2').until.commerce=12;
  relation(s,'F1','N02').until.passage=12;
  s.cities.C05.iron=128;
  game.open(s);
  return s;
}

test('Recruitment, offer threshold, payroll and delayed appointment',()=>{
  const s=world(), p=s.people.P003;
  assert.deepEqual([recruitQuote(s,p,240).score,recruitQuote(s,p,360).threshold],[73,76]);
  assert.ok(order(s,'hire',{id:p.id,gift:240}));
  assert.equal(s.factions.F1.cash,6000);
  pass(s,'hire',{id:p.id,gift:360});
  game.pay(s);
  assert.equal(s.factions.F1.cash,5580);
  next(s);
  assert.deepEqual([p.role,p.owner,p.loyalty],['idle','F1',75]);
  pass(s,'assign',{id:p.id,to:'C01',role:'governor'});
  assert.equal(s.cities.C01.governor,'P001');
  next(s);
  assert.deepEqual([p.role,s.cities.C01.governor,s.people.P001.role],['governor','P003','idle']);
});

test('PE01 · Swap locks both posts until next opening',()=>{
  const s=world();
  pass(s,'assign',{id:'P001',to:'C01',role:'general',swap:true});
  assert.ok(s.people.P002.busy && s.people.P001.busy);
  assert.ok(order(s,'assign',{id:'P002',to:'C01',role:'idle'}));
  next(s);
  assert.deepEqual([s.cities.C01.general,s.cities.C01.governor],['P001','P002']);
});

test('PE02 / PE03 · Wages paid in full in roster order, rewards stop departures',()=>{
  const s=world();
  s.factions.F1.cash=59;
  game.pay(s);
  game.end(s);
  assert.deepEqual([s.factions.F1.cash,s.people.P001.loyalty,s.people.P002.loyalty,s.cities.C01.ledger.wageGap],[29,75,63,30]);
  s.factions.F1.cash=300;
  Object.assign(s.people.P002,{loyalty:19,low:1});
  next(s);
  pass(s,'reward',{id:'P002'});
  game.pay(s);
  game.end(s);
  assert.deepEqual([s.people.P002.loyalty,s.people.P002.low,s.people.P002.role],[29,0,'general']);
});

test('PE04 · A treaty permits shipping next month only. War reverses reservations',()=>{
  const s=world(), o={...iron,from:'C02'};
  pass(s,'letter',{kind:'commerce',other:'N02'});
  assert.ok(order(s,'buy',o));
  game.lock(s);
  next(s);
  game.lock(s);
  assert.equal(game.willing(s,'F1','N02','commerce'),true);
  assert.ok(order(s,'buy',o));
  next(s);
  pass(s,'buy',o);
  pass(s,'war',{other:'N02'});
  game.lock(s);
  assert.equal(s.factions.F1.cash,5940);
  assert.equal(s.cities.C02.market.sent,0);
  assert.equal(s.convoys.length,0);
});

test('PE05 · Military aid has a two-month deadline. Pay once or lose the alliance',()=>{
  for(const paid of [true,false]) {
    const s=world();
    s.month=8;
    const r=relation(s,'F1','N02');
    r.until.alliance=15;
    s.wars.push(pair('F2','N02'));
    s.marches=[{owner:'F2',enemy:'N02',n:100,type:'assault'}];
    game.end(s);
    assert.equal(s.duties[0].due,10);
    s.marches=[];
    next(s);game.end(s);next(s);
    if(paid) pass(s,'help',{id:s.duties[0].id});
    game.lock(s);game.end(s);
    assert.equal(s.factions.F1.rep,paid?52:38);
    assert.equal(r.affinity,paid?9:-23);
    assert.equal(s.factions.N02.cash,paid?6300:6000);
    assert.equal(game.willing(s,'F1','N02','alliance'),paid);
    next(s);assert.equal(s.duties.length,0);
  }
});

test('PE06 · Endorsement remains exclusive when alliance lapses',()=>{
  const s=world(), r=relation(s,'F1','N02');
  Object.assign(r,{backer:'N02',candidate:'F1',until:{alliance:1,endorse:12}});
  assert.equal(game.support(s,'N02'),'F1');
  next(s);
  assert.equal(game.support(s,'N02'),'');
  assert.equal(backing(s,'N02'),'F1');
  r.until.alliance=10;
  assert.equal(game.support(s,'N02'),'F1');
});

test('PE07 · Peaceful accession preserves work in progress and refunds a broken handover',()=>{
  for (const lost of [false,true]) {
    const s=world(), r=relation(s,'F1','N02');
    Object.assign(r,{affinity:92,backer:'N02',candidate:'F1',until:{alliance:12,endorse:12}});
    s.factions.F1.rep=70;
    const c=s.cities.C02;
    c.project={id:'canal',progress:1};
    pass(s,'letter',{kind:'accede',other:'N02'});
    next(s);
    game.lock(s);
    assert.equal(s.accessions.length,1);
    c.changed=lost;
    game.end(s);
    next(s);
    assert.equal(c.owner,lost?'N02':'F1');
    assert.equal(c.project.progress,1);
    assert.deepEqual(s.factions.F1.peaceful,lost?[]:[3]);
    assert.equal(s.factions.F1.cash,lost?6000:11400);
  }
});

test('PE08 · One sortie cannot fulfill multiple promises, 39 troops are insufficient',()=>{
  const s=world();
  relation(s,'F1','F2').until.alliance=12;
  s.duties=[{actor:'F1',ally:'F2',due:1,enemy:'N02',campaign:true,id:1},
    {actor:'F2',ally:'F1',due:1,enemy:'N02',campaign:true,id:2}];
  s.marches=[{owner:'F1',enemy:'N02',type:'assault',n:40},{owner:'F2',enemy:'N02',type:'assault',n:39}];
  game.end(s);
  assert.deepEqual([s.factions.F1.rep,s.factions.F2.rep],[52,38]);
  assert.equal(game.willing(s,'F1','F2','alliance'),false);
});

test('PE09 · Release takes priority over ransom and incurs a single refund',()=>{
  const s=world(), p=s.people.P002;
  s.cities.C01.general='';
  Object.assign(p,{role:'captive',captor:'F2',city:'C04',captureMonth:1});
  pass(s,'letter',{kind:'ransom',target:p.id,other:'F2'});
  next(s);
  s.player='F2';pass(s,'release',{id:p.id,city:'C04'});s.player='F1';
  game.lock(s);
  assert.deepEqual([p.role,p.city,s.cities.C01.general,s.factions.F1.cash],['idle','C01','',6000]);
});

test('Trade price, two-leg shipping, escrow, victory credit and idempotent delivery',()=>{
  const s=openRoad(), q=quote(s,iron);
  assert.equal(pricePerHundred(12,120,128),1152);
  assert.deepEqual([q.path,q.freight,q.total,q.load,q.value],['E04-E28',14,245,60,264]);
  pass(s,'buy',iron);
  game.lock(s);
  assert.deepEqual([s.cities.C05.iron,s.cities.C01.iron,s.factions.F1.cash],[108,100,5755]);
  game.deliver(s);
  game.deliver(s);
  assert.deepEqual([s.cities.C01.iron,s.cities.C01.imported.iron,s.factions.F2.cash],[120,20,12231]);
  assert.deepEqual(s.tradeHistory.map(x=>x.value),[230]);
});

test('A blockade loses one fifth of cargo. Freight and tolls remain paid',()=>{
  const s=openRoad(), o={...iron,path:'E29-E01'};
  s.wars.push(pair('F2','N02'));
  assert.equal(quote(s,o).risk,true);
  pass(s,'buy',o);
  game.lock(s);
  s.blocked.push('E29');
  game.deliver(s);
  assert.deepEqual([s.cities.C01.iron,s.cities.C05.iron,s.factions.F1.cash,s.factions.N02.cash],[100,124,5981,6005]);
  assert.equal(s.tradeHistory.length,0);
});

test('Capacity and min-fill guards. Imported stock cannot be used to farm victory credit',()=>{
  const s=openRoad(), o={...iron,path:'E04-E28'};
  s.roadUse.E28=571;
  const q=quote(s,o);
  assert.deepEqual([q.n,q.payment,q.freight],[9,104,8]);
  assert.ok(order(s,'buy',{...o,min:10}));
  s.cities.C05.imported.iron=35;
  pass(s,'buy',o);
  game.lock(s); game.deliver(s);
  assert.deepEqual([s.tradeHistory[0].value,s.cities.C05.imported.iron],[0,26]);
});

test('Automatic procurement and retail follow opening quotes and physical demand',()=>{
  const s=world();
  relation(s,'N03','F5').until.commerce=12;
  s.cities.C13.goods=133;
  game.open(s);
  s.cities.C03.autoTrade=true;
  s.cities.C03.retail=true;
  game.lock(s);
  assert.deepEqual(s.convoys.map(x=>[x.path,x.item,x.n,x.total]),[['E33','goods',20,189]]);
  game.deliver(s);game.pay(s);
  assert.equal(s.tradeHistory[0].value,186);
  assert.equal(s.cities.C03.ledger.retail,108);
  assert.equal(s.cities.C03.goods,111);
});

test('Views do not modify world state and resolve selected realms, officers and order fields',()=>{
  for(const lang of ['zh','en']) {
    const s=world({lang}), local={target:'F5'};
    const initial=JSON.stringify(s);
    for(const tab of ['diplomacy','trade','people']) {
      const html=game.view(s,'C04',tab,local);
      assert.doesNotMatch(html,/undefined|NaN/);
    }
    assert.equal(local.other,'F5');
    assert.equal(JSON.stringify(s),initial);
    game.action(s,'C01','people',local,'politics:set:person:P003');
    assert.match(game.view(s,'C01','people',local),/politics:hire:P003:360/);
  }
});
