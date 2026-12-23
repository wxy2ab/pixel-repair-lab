
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { chromium } from 'playwright';
import { newGame, advance, order } from '../games/jianghan/engine.js';
import { battleAction } from '../games/jianghan/war.js';
import { openCrossing, crossingDay, autoCrossing, evacuate } from '../games/jianghan/war-crossing.js';
import { decode, save, erase } from '../games/jianghan/saves.js';

const record=(s=newGame())=>({s,cid:'C01',base:null,orders:[],name:'江汉春秋 · Ⅰ'});
const roundtrip=r=>decode(JSON.stringify(r));

test('A draft with personnel transfers and letters survives a file round trip',()=>{
  const r=record();
  r.base=structuredClone(r.s);
  for(const [o,label] of [[{type:'politics.hire',city:'C01',id:'P003',gift:360},'登庸'],
    [{type:'politics.letter',city:'C01',kind:'commerce',other:'N02'},'通商']]) {
    assert.equal(order(r.s,o),undefined);
    r.orders.push({o,label});
  }
  const result=roundtrip(r);
  assert.equal(result.s.letters.length,1);
  assert.equal(result.s.transfers.length,1);
  assert.deepEqual(result.orders,r.orders);
  assert.equal(result.base.factions.F1.cash,6000);
  advance(result.s);
  advance(r.s);
  assert.deepEqual(roundtrip(record(result.s)),roundtrip(record(r.s)));
});

test('In-progress tactical turns keep their board, task and input cursor',()=>{
  const r=record(newGame({testing:true}));
  const o={type:'war.march',city:'C01',declare:true,lead:true,to:'C02',mission:'assault',units:{spear:60,bow:40}};
  assert.equal(order(r.s,o),undefined);
  advance(r.s);
  assert.equal(r.s.phase,'battle');
  for(const act of ['deploy','order:wait','one','auto']) {
    const resumed=roundtrip(r);
    assert.ok(battleAction(r.s,'battle:'+act));
    assert.ok(battleAction(resumed.s,'battle:'+act));
    assert.deepEqual(roundtrip(resumed),roundtrip(r));
  }
});

test('Six crossings resumes on day six, with the same reserve troops, fire boat and rescue result',()=>{
  const r=record();
  const c=openCrossing();
  for(let i=0;i<5;i++) assert.equal(crossingDay(c,autoCrossing(c)),true);
  assert.equal(c.day,6);
  Object.assign(r.s,{
    phase:'battle',
    front:{stage:'evacuate',meetings:[],returns:[],sieges:[],retreats:[],crossings:[]},
    battle:{type:'crossing',owner:'F1',from:'C02',to:'C01',options:['C01'],n:10,crossing:c}
  });
  const copy=roundtrip(r);
  assert.deepEqual(evacuate(copy.s.battle.crossing),evacuate(c));
});

test('Refuse damaged files, invalid domain values, forged tags, duplicate orders, and unknown versions',async()=>{
  const r=record();
  for(const damage of [
    x=>x.s.version++,
    x=>x.cid='C99',
    x=>x.s.cities.C01.owner='F99',
    x=>x.s.people.P001.city='C99',
    x=>x.s.phase='battle',
    x=>x.s.factions.F1.cash=-1,
    x=>x.s.cities.C01.troops.spear=0.5,
    x=>x.s.cities.C01.general='P001',
    x=>x.s.logs.push({zh:'<b>unsafe</b>'}),
    x=>x.s.orders=JSON.parse('{"__proto__":{"x":1}}'),
    x=>x.s.letters=[1,1].map(id=>({id,a:'F1',b:'N02',kind:'commerce',fee:60})),
    x=>x.orders=[{label:'missing',o:{type:'politics.war',other:'N99'}}],
  ]) {
    const copy=structuredClone(r); damage(copy);
    assert.throws(()=>roundtrip(copy));
  }
  assert.throws(()=>decode('{'));
  await assert.rejects(save('11',r));
  await assert.rejects(erase('0'));
});

test('All scenarios remain loadable after automated turns',()=>{
  for(const scenario of ['standard','frontier','delta']) {
    const r=record(newGame({scenario,auto:true,manual:false}));
    for(let n=0;n<12 && r.s.phase==='plan';n++) advance(r.s);
    const restored=roundtrip(r);
    advance(r.s); advance(restored.s);
    assert.deepEqual(roundtrip(restored),roundtrip(r));
  }
});

const binary=[process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH,chromium.executablePath(),
  'C:/Program Files/Google/Chrome/Application/chrome.exe','C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  '/usr/bin/chromium','/usr/bin/google-chrome'].find(path=>path && existsSync(path));

test('IndexedDB publishes complete slots, rotates month starts and preserves the last good save',
  {skip:!binary && 'No local Chromium browser'},async()=>{
    const browser=await chromium.launch({executablePath:binary,headless:true});
    try {
      const context=await browser.newContext();
      await context.route('**/*',async route=>{
        const key=new URL(route.request().url()).pathname.slice(1);
        if(!key) return route.fulfill({body:'<!doctype html><title>Storage test</title>',contentType:'text/html'});
        if(!/^[a-z][a-z0-9-]*\.js$/.test(key)) return route.abort();
        return route.fulfill({contentType:'text/javascript',body:await readFile(new URL('../games/jianghan/'+key,import.meta.url))});
      });
      const page=await context.newPage();
      await page.goto('https://jianghan.test/');
      const r=record();
      const result=await page.evaluate(async r=>{
        const {save,load,list}=await import('/saves.js');
        const start=save('start',r);
        r.s.month++;
        await Promise.all([start,save('start',r)]);
        await save('start',r);
        await Promise.all(['1','10','current','battle'].map(slot=>save(slot,r)));
        r.s.factions.F1.cash=-10;
        let refused=false;
        try { await save('1',r); } catch { refused=true; }
        return {refused,cash:(await load('1')).s.factions.F1.cash,headers:await list()};
      },r);
      assert.ok(result.refused);
      assert.equal(result.cash,6000);
      assert.deepEqual(result.headers.map(h=>[h.slot,h.month]),[
        ['current',2],['start',2],['previous',1],['battle',2],['1',2],['10',2]]);
      for(const h of result.headers) {
        assert.equal(h.name,r.name);
        assert.ok(Number.isSafeInteger(h.date));
      }
      await page.reload();
      const saved=await page.evaluate(async()=>{
        const {erase,load,list}=await import('/saves.js');
        await erase('current');
        return [(await load('previous')).s.month,await load('current'),(await list()).length];
      });
      assert.deepEqual(saved,[1,null,5]);
      await context.close();
    } finally { await browser.close(); }
  });
