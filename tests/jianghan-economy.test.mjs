import test from 'node:test';
import assert from 'node:assert/strict';
import { D, createWorld, pop, civ, army, level } from '../games/jianghan/core.js';
import * as econ from '../games/jianghan/economy.js';

function start(options) {
  const s = createWorld(options);
  econ.init(s);
  econ.open(s);
  const c = s.cities.C01, f = s.factions.F1;
  function issue(type,args) {
    assert.equal(econ.order(s,{ city:c.id, type:'economy.'+type, ...args }), undefined);
  }
  return {s,c,f,issue};
}

function nextMonth(s) {
  s.month++;
  for (const c of Object.values(s.cities)) {
    c.ledger = {};
    c.changed = false;
  }
  econ.open(s);
}

// Simulate the non-economic phases at their stated fixed QA values.
// Includes Linchuan's E01 field, army rations, army pay and two officeholders.
for (const plan of ['base','academy','military']) {
  test('First-year audit · '+plan, () => {
    const {s,c,f,issue} = start();
    assert.equal(D.qa.length,12);
    for (const row of D.qa) {
      assert.equal(s.month,row.month);
      if (plan==='academy') {
        if (s.month===1) issue('build',{id:'academy'});
        if (s.month===5) issue('tech',{id:'plow'});
      }
      if (plan==='military') {
        if (s.month===1) {
          f.cash-=200; c.labor-=40; c.troops.spear+=40; c.wood-=16; c.iron-=4;
        }
        if (s.month===4) issue('jobs',{farm:520,work:100,merchant:80,labor:110});
      }
      c.grain+=80;
      econ.produce(s);
      f.cash-=army(c)+60;
      c.grain-=army(c);
      econ.pay(s);
      econ.end(s);
      econ.capStores(s);
      assert.equal(c.ledger.tax,plan==='military'?432:449);
      assert.deepEqual([c.grain,f.cash,f.science,c.crop], ['food','cash','science','crop'].map(k=>row[plan+'_'+k]), 'month '+s.month);
      nextMonth(s);
    }
    if (plan==='base') {
      assert.deepEqual([c.wood,c.stone,c.iron,c.horse,c.goods],[540,320,100,30,160]);
      assert.deepEqual([c.approval,c.order,c.health,pop(c),c.labor],[69,65,75,1008,118]);
      assert.equal(econ.production(s,c).taxBase,423);
    }
  });
}

test('EC02 · crop ledger retains monthly weather and completed canal dates', () => {
  for (const [plan,expected] of [['none',4424],['built',4760],['new',4648]]) {
    const {s,c,issue}=start({seed:0});
    if (plan==='built') c.buildings.canal=1;
    if (plan==='new') issue('build',{id:'canal'});
    if (plan!=='new') assert.equal(econ.foodForecast(s,c).rows[4].harvest,expected);
    for (let i=1;i<=5;i++) {
      s.weather.C01=i>=2&&i<=4 ? {drought:35} : {};
      econ.produce(s);
      if (i<5) nextMonth(s);
    }
    assert.equal(c.ledger.harvest,expected);
    assert.equal(c.crop,0);
  }
});

test('EC03 · a paused canal holds land and payment but releases labor', () => {
  const {s,c,f,issue}=start();
  issue('build',{id:'canal',slot:3});
  assert.deepEqual([f.cash,c.wood,c.stone,c.project.labor,c.project.left],[5630,270,145,60,2]);
  const busy={city:'C01',type:'economy.jobs',farm:600,work:150,merchant:80,labor:20};
  assert.ok(econ.order(s,busy));
  econ.produce(s); nextMonth(s);
  issue('project',{mode:'pause'});
  assert.equal(econ.order(s,busy),undefined);
  assert.ok(econ.order(s,{city:'C01',type:'economy.project',mode:'resume'}));
  econ.produce(s); nextMonth(s);
  assert.equal(c.project.left,1);
  issue('jobs',{farm:560,work:100,merchant:80,labor:110});
  issue('project',{mode:'resume'});
  econ.produce(s);
  assert.equal(level(c,'canal'),0);
  assert.equal(c.ledger.completed,'canal');
  assert.ok(econ.order(s,{city:'C01',type:'economy.project',mode:'cancel'}));
  nextMonth(s);
  assert.equal(level(c,'canal'),1);
  assert.equal(c.lots.canal,3);
  assert.equal(f.cash,5630+3*449);
});

test('EC04 / EC12 · famine, foreign settlement capacity and no repeat credit', () => {
  const {s,c}=start();
  const b=s.cities.C02;
  s.deals={'F1|N02':{until:{commerce:20}}};
  c.grain=830-army(c);
  b.grain=3030+civ(b);
  econ.pay(s); econ.end(s);
  assert.deepEqual([c.foodCoverage,c.foodGap,c.approval,c.order,c.health],[80,170,60,62,71]);
  assert.deepEqual([c.ledger.deaths,c.ledger.departed,c.ledger.emigrated,b.ledger.immigrants],[0,14,4,10]);
  assert.equal(pop(c)+pop(b),1996);
  nextMonth(s);
  c.grain=5000;
  b.grain=680;
  econ.pay(s); econ.end(s);
  assert.equal(c.ledger.immigrated,15);
  assert.equal(c.ledger.immigrants,5);
});

test('EC05 / EC13 · capture and friendly handover use separate settlement rules', () => {
  for (const captured of [false,true]) {
    const {s,c,issue}=start();
    issue('build',{id:'canal'});
    econ.produce(s);
    if (!captured) {
      c.peacefulMonth=2;
      c.tax='heavy';
      nextMonth(s);
      assert.equal(c.tax,'standard');
      econ.produce(s);
      assert.equal(c.project.left,0);
      continue;
    }
    Object.assign(c,{changed:true,crop:4480,grain:16000,damaged:['granary']});
    s.month=5;
    econ.produce(s);
    c.grain-=army(c);
    econ.pay(s); econ.end(s); econ.capStores(s);
    assert.deepEqual([c.grain,c.ledger.lostStock.grain,c.crop,c.ledger.cropLoss,c.ledger.tax,c.project],[12000,3000,0,4480,0,null]);
    nextMonth(s);
    assert.equal(level(c,'barracks'),0);
  }
});

test('EC06 · a wharf branches at level two, damage and repair keep its specialty', () => {
  const {s,c,issue}=start();
  assert.ok(econ.quote(s,c,'dock','build','navy').problems.length);
  c.buildings.dock=1; c.lots.dock=1; c.buildings.hall=3;
  c.port='fish'; c.buildings.dock=2;
  assert.ok(econ.quote(s,c,'dock','build','navy').problems.length);
  assert.equal(econ.production(s,c).fish,90);
  s.blocked=['E03','E30'];
  assert.equal(econ.production(s,c).fish,0);
  s.blocked=[];
  c.damaged.push('dock');
  assert.equal(econ.production(s,c).fish,0);
  issue('build',{id:'dock',mode:'repair'});
  econ.produce(s); nextMonth(s);
  assert.equal(econ.production(s,c).fish,90);
  issue('build',{id:'dock',mode:'remove'});
  econ.produce(s); nextMonth(s);
  assert.deepEqual([c.port,level(c,'dock'),econ.limits(s,c).used],['',0,0]);
});

test('EC07 · ration thresholds use rounded-up demand and rounded-down coverage', () => {
  for (const [remaining,result] of [[765,[90,63,64,74,0]],[764,[89,60,62,71,7]]]) {
    const {s,c,issue}=start();
    issue('policy',{field:'ration',value:'short'});
    c.grain=remaining;
    econ.pay(s); econ.end(s);
    assert.deepEqual([c.foodCoverage,c.approval,c.order,c.health,c.ledger.departed],result);
    assert.equal(c.ledger.forcedShort,765-remaining);
  }
});

test('EC08 / EC09 · research uses available points and current active knowledge only', () => {
  const {s,c,f,issue}=start();
  f.science=10;
  const learn={type:'economy.tech',id:'plow',city:'C01'};
  assert.ok(econ.order(s,learn));
  econ.produce(s);
  nextMonth(s);
  issue('tech',{id:'plow'});
  c.buildings.hall=3; c.buildings.farm=2;
  c.labor=150; c.farm=520;
  assert.ok(econ.quote(s,c,'farm').problems.length);
  c.merchant=120; c.farm=480;
  nextMonth(s);
  assert.deepEqual(econ.quote(s,c,'farm').problems,[]);
  issue('jobs',{farm:560,work:100,merchant:80,labor:110});
  assert.equal(c.baseline.merchant,120);
  assert.equal(econ.production(s,c).taxBase,420);
});

test('EC10 · conservative food line checks minimum as well as the final month', () => {
  const {s,c}=start();
  const plan=econ.foodForecast(s,c);
  assert.deepEqual([plan.safe,plan.min,plan.end],[true,6500,13060]);
  c.grain=c.baseline.grain=5000;
  const risk=econ.foodForecast(s,c,{draft:40,auto:true});
  assert.deepEqual([risk.safe,risk.min,risk.shortBy],[false,1000,1000]);
  assert.equal(econ.foodForecast(s,c,{march:50}).min,950);
  assert.equal(c.grain,5000);
});

test('EC11 · changing the last tax month does not erase the rest of the quarter', () => {
  const {s,c,issue}=start();
  for (const value of ['heavy','heavy','exempt']) {
    issue('policy',{field:'tax',value});
    if (s.month===3) assert.deepEqual(econ.targets(s,c),{approval:65,order:59,health:75});
    econ.pay(s); econ.end(s);
    nextMonth(s);
  }
  assert.deepEqual([c.approval,c.order,c.taxHistory],[65,64,[]]);
});

test('Delegation preserves explicit orders, rotates winter jobs and respects the reserve', () => {
  const {s,c,f,issue}=start();
  s.month=10; f.science=12; f.cash=600;
  issue('manage',{field:'all'});
  issue('manage',{field:'tech'});
  issue('policy',{field:'tax',value:'heavy'});
  econ.auto(s,'F1');
  // Linchuan's medium trade district now supplies 30 extra market jobs.
  assert.deepEqual([c.tax,c.farm,c.work,c.merchant,c.labor,c.project],[ 'heavy',0,150,150,550,null ]);
  assert.deepEqual([f.cash,f.studying],[420,'wells']);
  nextMonth(s); c.grain=650;
  issue('jobs',{farm:520,work:100,merchant:80,labor:150});
  econ.auto(s,'F1');
  assert.deepEqual([c.farm,c.tax,c.ration],[520,'light','crisis']);
});

test('Emergency transfer rechecks the road and conserves homes, grain and import balances', () => {
  for (const block of [true,false]) {
    const {s,c,issue}=start();
    const b=s.cities.C02;
    Object.assign(b,{owner:'F1',labor:0,farm:0,work:0,merchant:80,imported:{}});
    c.imported={grain:50};
    const grain=c.grain+b.grain, people=pop(c)+pop(b);
    issue('move',{to:'C02',n:40});
    if (block) s.blocked.push('E01');
    econ.settle(s);
    assert.equal(b.labor,block?0:40);
    assert.equal(pop(c)+pop(b),people);
    assert.equal(c.grain+b.grain,grain);
    assert.equal((c.imported.grain||0)+(b.imported.grain||0),50);
    assert.equal(econ.production(s,b).taxBase,112);
  }
});
