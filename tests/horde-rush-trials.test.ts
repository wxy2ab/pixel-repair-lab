import assert from 'node:assert/strict'
import test from 'node:test'
import { Battle } from '../src/web/minigames/horde-rush/engine'
import { RESEARCH, isLab } from '../src/web/minigames/horde-rush/tech'
import { missions } from '../games/horde-rush/campaign'
import { battleFor, trials, isTrial } from '../games/horde-rush/trials'
import { readReport, recordReport } from '../games/horde-rush/reports'
import { Tracker, readAchievements } from '../games/horde-rush/achievements'

test('ten optional trials require only main wins and deal reproducible, restricted armies',()=>{
  assert.equal(trials.length,10)
  assert.equal(new Set([...missions,...trials].map(t=>t.catalogId)).size,60)
  assert.equal(new Set(trials.map(t=>t.seed)).size,10)
  for(const [i,t] of trials.entries()){
    assert.ok(isTrial(t.id))
    assert.equal(t.id,i+51)
    assert.deepEqual(t.requires,[(i+1)*3])
    assert.ok(!t.reward && t.side)
    const def = battleFor(t.id)
    assert.ok(def.waves.length>=5 && !def.endless)
    assert.ok(!def.open.some(isLab))
    assert.ok(!RESEARCH.some(def.studies))
    assert.deepEqual(def.waves,battleFor(t.id).waves)
    assert.equal(def.map.seed,t.seed)
  }
})

test('trial stars are separate from the campaign and cannot be inflated by bonus gold',()=>{
  const data = new Map<string,string>()
  Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{
    setItem:(k:string,v:string)=>data.set(k,v),getItem:(k:string)=>data.get(k)??null,
  }})
  const b = new Battle(battleFor(51))
  b.phase = 'won'
  const tracker = new Tracker(b,{slot:'side'})
  tracker.finish()
  const book = readAchievements()
  assert.deepEqual(book.stars,{})
  assert.deepEqual(book.records.manual.stars,{})
  assert.equal(book.unlocked.scout,undefined)
  assert.equal(recordReport(b,{autoUsed:false,goldUsed:true}).improved,false)
  assert.equal(readReport(51),undefined)
  assert.equal(recordReport(b,{autoUsed:false,goldUsed:false}).improved,true)
  assert.equal(readReport(51)?.stars,b.stars)
  assert.equal(readReport(1),undefined)
})
