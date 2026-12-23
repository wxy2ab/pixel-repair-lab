import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {panelSeeds,replay} from '../games/jianghan/simulate.mjs'
import {rulers} from '../games/jianghan/realm.js'
import {regiments} from '../games/jianghan/regiment.js'
import {validSeed} from '../games/jianghan/seed.js'

function file(name){return readFileSync(new URL('../games/jianghan/design/'+name,import.meta.url),'utf8')}
function rows(folder,kind='balance'){
  const [header,...data]=file(folder+'/'+kind+'.csv').trim().split(/\r?\n/)
  const keys=header.split(',')
  return data.map(line=>Object.fromEntries(line.split(',').map((v,i)=>[keys[i],/^\d+$/.test(v)?Number(v):v])))
}
const key=g=>g.scenario+'-'+g.seed
const old=kind=>['expanded-v4','holdout-v4','final-v4','v5-old-random'].flatMap(f=>rows(f,kind))
const current=kind=>['v5-legacy','v5-random'].flatMap(f=>rows(f,kind))
const scenarios=['standard','frontier','delta']

test('The in-game Anling election and Jiangling welfare timelines replay from their original openings',()=>{
  for(const [id,route] of [['F2','politics'],['F4','welfare']]){
    const proof=replay(new URL('../games/jianghan/design/v6-prior/'+id+'.json',import.meta.url))
    assert.equal(proof.scenario,'standard')
    assert.equal(proof.winner,id)
    assert.equal(proof.paths,route)
    const row=rows('v6-prior').find(g=>key(g)===key(proof))
    assert.equal(row.winner,id)
    assert.equal(row.month,proof.month)
    assert.equal(row.route,route)
  }
})

test('Sample panels use independent seeds and all three scenarios, exactly once per release',()=>{
  const legacy=panelSeeds('legacy'),fresh=panelSeeds('random')
  assert.equal(legacy.length,120)
  assert.equal(fresh.length,160)
  assert.equal(new Set([...legacy,...fresh]).size,280)
  assert.ok(fresh.every(n=>validSeed(n)&&n>=1000000))
  assert.deepEqual(fresh,panelSeeds('random'))
  assert.throws(()=>panelSeeds('unrecognized'))
  for(const [panel,seeds] of [['v5-legacy',legacy],['v5-random',fresh],['v5-old-random',fresh]]){
    const expected=scenarios.flatMap(s=>seeds.map(seed=>s+'-'+seed))
    assert.deepEqual(rows(panel).map(key),expected)
    assert.deepEqual(rows(panel,'map').map(key),expected)
    assert.equal(rows(panel,'activity').length,expected.length*rulers.length)
  }
  const games=new Map(current().map(g=>[key(g),g]))
  assert.deepEqual([...games.keys()].sort(),old().map(key).sort())
  for(const g of rows('archive-v5')){
    assert.deepEqual(games.get(key(g)),{...g,observer_runs:1})
  }
})

test('Each house wins on every map, including Jiangling on the standard opening',()=>{
  const wins=(games,id)=>games.filter(g=>g.winner===id).length
  const byMap=(games,s)=>games.filter(g=>g.scenario===s)
  const spread=games=>{
    const scores=rulers.map(id=>wins(games,id))
    return Math.max(...scores)-Math.min(...scores)
  }
  for(const s of scenarios){
    const sample=byMap(current(),s)
    for(const f of rulers)assert.ok(wins(sample,f)>0,s+' '+f)
    assert.ok(spread(sample)<spread(byMap(old(),s)),s)
    for(const rule of ['military','politics','economy','welfare'])assert.ok(sample.some(g=>g.route===rule),s+' '+rule)
  }
  for(const panel of ['v5-legacy','v5-random']){
    const games=rows(panel)
    assert.ok(wins(byMap(games,'standard'),'F4')>0)
    const prev=panel==='v5-legacy'?old().filter(r=>r.seed<1000):rows('v5-old-random')
    assert.ok(wins(games,'F3')<wins(prev,'F3'))
    assert.ok(wins(games,'F2')>wins(prev,'F2'))
  }
})

test('Atlas and actual damage counters reconcile including the rare guard, bridge and siege actions',()=>{
  const atlas=JSON.parse(file('v5-legacy/coverage.json'))
  const total=(records,k)=>records.reduce((n,row)=>n+row[k],0)
  assert.deepEqual(Object.keys(atlas),Object.keys(regiments))
  const after=current('regiments'),before=old('regiments')
  for(const city of Object.keys(regiments)){
    const a=after.filter(row=>row.city===city)
    assert.equal(a.length,2)
    for(const r of a){
      assert.equal(r.main+r.drill+r.cover,r.effective)
      assert.ok(r.affected>0&&r.affected<=r.activated&&r.activated<=r.fought&&r.fought<=r.armed,city)
      assert.ok(r.fought<=r.participations&&r.activated<=r.triggers&&r.effective<=r.triggers)
    }
    assert.deepEqual(atlas[city],{games:840,fought:total(a,'fought'),affected:total(a,'affected')})
    if(regiments[city].drill){
      // Some garrisons (notably Xinhe) engage via ranged cover rather
      // than charging cavalry. Check the extra actually effective hits.
      assert.ok(total(a,'drill')+total(a,'cover')>0,city)
      assert.ok(total(a,'affected')>total(before.filter(r=>r.city===city),'affected'),city)
    }
    if(regiments[city].cover)assert.ok(total(a,'cover')>0,city)
  }
})
