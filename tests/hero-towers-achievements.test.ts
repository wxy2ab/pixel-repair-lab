import test, { type TestContext } from 'node:test'
import assert from 'node:assert/strict'
import {
  ACHIEVEMENTS, BattleRecord, GROUPS, JOURNAL_KEY, progress, readJournal, reconcileJournal, encounteredBosses,
} from '../src/web/minigames/hero-towers/achievements'
import { CheckpointEngine, isCheckpoint, restoreCheckpoint, saveCheckpoint } from '../src/web/minigames/hero-towers/checkpoint'
import { getLevel } from '../src/web/minigames/hero-towers/levels'
import { QUESTS, questLevel } from '../src/web/minigames/hero-towers/quests'
import { Engine, STEP, type GameEvent } from '../src/web/minigames/hero-towers/engine'
import { endlessLevel } from '../src/web/minigames/hero-towers/endless'
import { Bot } from '../src/web/minigames/hero-towers/bot'
import { ENEMIES } from '../src/web/minigames/hero-towers/enemies'
import { BOSSES } from '../src/web/minigames/hero-towers/bosses'
import { TOWER_ORDER } from '../src/web/minigames/hero-towers/towers'
import { HERO_ORDER, HERO_SKILLS, BARRIER_ORDER } from '../src/web/minigames/hero-towers/hero'
import { strangeTree } from '../src/web/minigames/hero-towers/motion'

function storage(t: TestContext) {
  const prev = Object.getOwnPropertyDescriptor(globalThis, 'localStorage')
  const data = new Map<string,string>()
  Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{
    getItem:(k:string) => data.get(k) ?? null, setItem:(k:string,v:string) => data.set(k,v),
  }})
  t.after(() => prev ? Object.defineProperty(globalThis,'localStorage',prev) : Reflect.deleteProperty(globalThis,'localStorage'))
  return data
}
const point = {x:0,y:0,z:0}
function kill(kind = 'grunt'): GameEvent {
  return {t:'kill', ...point, boss:ENEMIES[kind].boss ?? 0, kind, gold:1}
}
const proof = {cleared:{},stars:{},quests:{},heroLevel:1,endless:0}

test('boss encounters require actual arrivals and do not grant kill achievements', t => {
  storage(t)
  const e = new Engine(getLevel(1))
  e.record = new BattleRecord(e)
  e.record.log({t:'wave',index:4,boss:1,bonus:0})
  e.record.log({t:'cameo',action:'leave',kind:'millcrusher',x:0,z:0})
  e.spawnEnemy('grunt',0,0)
  e.record.commit()
  assert.equal(encounteredBosses().size,0)
  for (const id of Object.keys(BOSSES)) e.spawnEnemy(id,0,0)
  e.record.commit()
  const j = readJournal()
  assert.deepEqual(encounteredBosses(j),new Set(Object.keys(BOSSES)))
  assert.equal(j.scores.bosses,undefined)
  assert.equal(j.scores.bossKinds,undefined)
  assert.equal(j.collections.bossKinds,undefined)
  assert.equal(j.scores.encounters,undefined)
})

test('the codex combines named kills with only guaranteed bosses of cleared stages and side quests', t => {
  const data = storage(t)
  data.set(JOURNAL_KEY,JSON.stringify({collections:{
    kinds:['grunt','millcrusher'],bossKinds:['demonKing','invalid'],encounters:['demonKing',null,'__proto__']
  }}))
  assert.deepEqual(encounteredBosses(),new Set(['millcrusher','demonKing']))
  const old = {...proof,cleared:{7:0,80:1},stars:{14:1},quests:{'apple-cart':0},endless:500}
  const j = reconcileJournal(old)
  // Level 7 has ten waves, so the final replaces the usual wave-ten boss.
  assert.deepEqual(encounteredBosses(j),new Set(['millcrusher','demonKing','brambleSpider','redtail',
    'lairWarlock','hellhound','doomWyrm','mirageWitch','tombWyrm','oasisStinger','hogBoss']))
  assert.deepEqual(reconcileJournal(old),j)
  assert.equal(j.scores.bosses,undefined)
})

test('a cameo unlocks during a validated checkpoint replay and persists across other modes', t => {
  storage(t)
  const def = getLevel(4)
  const e = new CheckpointEngine(def)
  e.record = new BattleRecord(e)
  const bot = new Bot(e)
  for (let i=0; i<10000 && !e.cameo; i++) {
    bot.think(STEP)
    e.step()
    e.drainEvents()
  }
  assert.equal(e.cameo?.kind,'bridgeTroll')
  const resumed = restoreCheckpoint(def,saveCheckpoint(e))
  assert.ok(resumed?.record)
  assert.equal(encounteredBosses().size,0)
  resumed.record.commit()
  assert.deepEqual(encounteredBosses(),new Set(['bridgeTroll']))
  for (const [level,kind] of [[questLevel(QUESTS[0]),'hogBoss'],
    [endlessLevel({biome:'meadow',seed:1,lanes:1},'normal'),'tombWyrm']] as const) {
    const run = new Engine(level)
    run.record = new BattleRecord(run)
    run.spawnEnemy(kind,0,0)
    run.record.commit()
  }
  assert.deepEqual(encounteredBosses(),new Set(['bridgeTroll','hogBoss','tombWyrm']))
})

test('the hall has 103 unique bilingual awards and old saves only supply verifiable facts', t => {
  const data = storage(t)
  assert.equal(new Set(ACHIEVEMENTS.map(a => a.id)).size, 103)
  assert.equal(ACHIEVEMENTS.length, 103)
  assert.equal(ACHIEVEMENTS.filter(a => a.hint).length, 10)
  for (const a of ACHIEVEMENTS) {
    assert.ok(GROUPS[a.group] && a.target > 0)
    for (const text of [a.title, a.description, ...(a.hint ? [a.hint] : [])]) {
      assert.match(text.zh, /[\u4e00-\u9fff]/)
      assert.match(text.en, /[a-z]/i)
    }
  }
  data.set(JOURNAL_KEY, '{')
  const old = {...proof,cleared:{1:0,2:3}, stars:{1:3,2:2},endless:10,heroLevel:11}
  const first = reconcileJournal(old,1000)
  assert.equal(first.unlocked['clears-1'],1000)
  assert.equal(first.imported['expertWins-1'],true)
  assert.equal(first.unlocked['endless-10'],1000)
  assert.equal(first.scores.stars,5)
  assert.equal(first.scores.kills,undefined)
  assert.equal(first.scores.bosses,undefined)
  assert.deepEqual(reconcileJournal(old,2000),first)
})

test('three-second streaks, boss revivals and cumulative counters use the simulation clock and real kill events', t => {
  storage(t)
  const e = new Engine(getLevel(2))
  const r = new BattleRecord(e)
  for (let i=0; i<7; i++) r.log(kill())
  e.time = 3.04
  r.log(kill())
  assert.equal(r.streak,1)
  r.log({t:'ability',kind:'revive',x:0,z:0,r:2})
  assert.equal(r.commit().length,0)
  assert.equal(readJournal().scores.bosses,undefined)
  for (let i=0; i<91; i++) r.log(kill())
  r.log(kill('demonKing'))
  const earned = r.commit(undefined,1234)
  assert.ok(earned.some(a => a.id === 'kills-100'))
  assert.equal(readJournal().unlocked['burst-40'],1234)
  assert.equal(readJournal().unlocked['phoenix-1'],1234)
  assert.equal(readJournal().scores.kills,100)
  assert.equal(readJournal().scores.bosses,1)
  assert.equal(readJournal().scores.kinds,2)
  assert.equal(progress(readJournal(),ACHIEVEMENTS[0]),100)
  r.log(kill())
  assert.deepEqual(r.commit(undefined,9999),[])
  assert.equal(readJournal().unlocked['kills-100'],1234)
  assert.equal(readJournal().scores.kills,101)
})

test('an earlier wave save cannot double-count its kills, actions or unlock dates', t => {
  storage(t)
  const def = getLevel(2)
  const e = new CheckpointEngine(def)
  e.record = new BattleRecord(e)
  const bot = new Bot(e)
  while (e.wave < 3 && e.time < 400) {
    bot.think(STEP)
    e.step()
    e.drainEvents()
  }
  assert.ok(e.stats.kills >= 1)
  e.record.commit(undefined,1000)
  const saved = JSON.parse(JSON.stringify(saveCheckpoint(e)))
  assert.ok(saved.runId && saved.rules === 5)
  for (let i=0; i<300; i++) { e.step(); e.drainEvents() }
  e.record.commit(undefined,1100)
  const before = readJournal()
  assert.equal(before.scores.kills,e.stats.kills)
  const copy = restoreCheckpoint(def,saved)
  assert.ok(copy?.record)
  assert.deepEqual(copy.record.commit(undefined,2000),[])
  assert.deepEqual(readJournal(),before)
  for (let i=0; i<300; i++) { copy.step(); copy.drainEvents() }
  copy.record.commit()
  assert.deepEqual(readJournal(),before)
  assert.equal(isCheckpoint({...saved, rules:6}),false)
  assert.equal(isCheckpoint({...saved, runId:42}),false)
})

test('a resumed pre-hall battle credits verifiable actions once and labels the date of import', t => {
  storage(t)
  const def = getLevel(1, 'normal', true)
  const e = new CheckpointEngine(def)
  const bot = new Bot(e)
  while (e.wave < 6 && e.time < 500) { bot.think(STEP); e.step(); e.drainEvents() }
  const old = saveCheckpoint(e)
  assert.equal(old.runId, undefined)
  const resumed = restoreCheckpoint(def, old)
  assert.ok(resumed?.record)
  assert.equal(readJournal().scores.kills, undefined)
  resumed.record.commit(undefined, 1000, true)
  const first = readJournal()
  assert.equal(first.scores.kills, e.stats.kills)
  assert.ok(first.scores.casts > 0)
  assert.equal(first.imported['burst-8'], true)
  assert.equal(first.unlocked['burst-8'], 1000)
  for (const checkpoint of [old, saveCheckpoint(resumed)]) {
    const again = restoreCheckpoint(def, checkpoint)
    assert.ok(again?.record)
    assert.deepEqual(again.record.commit(undefined, 2000), [])
    assert.deepEqual(readJournal(), first)
  }
})

test('old campaign and trial rules survive a second save and replay', () => {
  for (const def of [getLevel(2,'normal',true),questLevel(QUESTS[0],true)]) {
    const e = new CheckpointEngine(def)
    e.callWave()
    for (let i=0; i<500; i++) { e.step(); e.drainEvents() }
    const saved = JSON.parse(JSON.stringify(saveCheckpoint(e)))
    assert.equal(saved.rules,undefined)
    const restored = restoreCheckpoint(def,saved)
    assert.ok(restored)
    assert.deepEqual(restored.enemies,e.enemies)
    assert.equal(saveCheckpoint(restored).rules,undefined)
  }
})

test('the orchard needs five timely taps on the right tree and other targets break the sequence', t => {
  storage(t)
  const e = new Engine(getLevel(2)), tree = strangeTree(e.level)
  assert.ok(tree >= 0 && e.nodes[tree].kind === 'wood')
  const r = new BattleRecord(e)
  for (const n of [0,1,2,3,2000,2001,2002,2003]) r.tap(tree,'wood',tree,n)
  r.tap(-1,undefined,tree,2004)
  for (let i=0;i<4;i++) r.tap(tree,'wood',tree,2010+i)
  assert.deepEqual(r.commit(),[])
  r.tap(tree,'wood',tree,2014)
  assert.equal(r.commit()[0]?.id,'apple-1')
  assert.deepEqual(r.commit(),[])
})

test('each rank of the castle earns its own medal, once, and a resumed battle does not earn it again', t => {
  storage(t)
  const e = new CheckpointEngine(getLevel(2))
  e.record = new BattleRecord(e)
  const names = () => e.record!.commit().map(a => a.title.zh)
  assert.deepEqual(names(),[])
  e.grant(1e6)
  for (const title of ['有钱任性','富可敌国','我的城堡真好看']) {
    assert.equal(e.upgradeCastle(),true)
    for (const ev of e.drainEvents()) e.record.log(ev)
    assert.deepEqual(names(),[title])
  }
  assert.equal(readJournal().scores.castle,3)
  // The names are new: nothing else in the hall is called the same.
  for (const lang of ['zh','en'] as const) assert.equal(new Set(ACHIEVEMENTS.map(a => a.title[lang])).size,103)
  // A second battle that stops at the first rank keeps the best one.
  const next = new BattleRecord(new Engine(getLevel(3)))
  next.log({t:'castle',level:2,...point})
  assert.deepEqual(next.commit(),[])
  assert.equal(readJournal().scores.castle,3)
})

test('every medal has a reachable counter, including per-run, collection and exploration goals', t => {
  storage(t)
  const entries = (v:number) => Object.fromEntries(Array.from({length:80},(_,i)=>[i+1,v]))
  reconcileJournal({cleared:entries(3),stars:entries(3),quests:Object.fromEntries(QUESTS.map(q=>[q.id,3])),heroLevel:20,endless:50})
  for (const id of HERO_ORDER) {
    const e = new Engine(getLevel(2),1,{hero:{id,xp:0}})
    e.wave=10
    const r = new BattleRecord(e)
    r.log({t:'tower',action:'build',kind:'archer',tower:1,...point})
    r.log({t:'quake',detour:0,rocks:[]})
    if (id === 'knight') {
      e.lives=1
      r.log({t:'heroDeath',...point})
      r.log({t:'heroRespawn',...point})
    }
    r.log({t:'victory',stars:1})
    r.commit()
  }
  const e = new Engine(getLevel(2))
  const r = new BattleRecord(e)
  for (const kind of Object.keys(ENEMIES)) {
    for (let i=0;i<160;i++) r.log({...kill(kind),byHero:true} as GameEvent)
  }
  for (let i=0;i<50000;i++) {
    e.time+=.05
    r.log({...kill(),towerKind:'rocket'} as GameEvent)
  }
  e.hero.dragonT=5
  r.log({...kill('bat'),byHero:true} as GameEvent)
  for (let i=0;i<200;i++) {
    r.log({t:'wave',index:i,bonus:2})
    r.log({t:'hit',...point,crit:true,amount:20})
    r.log({t:'dismount',...point,heading:0,kind:'raider'})
    for (const action of ['build','upgrade','spec','skill'] as const)
      r.log({t:'tower',action,...point,tower:i,kind:TOWER_ORDER[i%TOWER_ORDER.length]})
    r.log({t:'pad',action:'repair',pad:0,refund:0})
    if (i<3) r.log({t:'castle',level:i+2,...point})
    r.log({t:'barrier',kind:BARRIER_ORDER[i%BARRIER_ORDER.length],...point})
    r.log({t:'balloon',action:'launch',...point})
    r.log({t:'runner',action:'out',model:'bombrat',...point,heading:0})
    for (const kind of ['wood','crystal','stone'] as const) r.log({t:'harvest',kind,node:0,gold:10,...point})
    for (const mode of ['ice','seal','rubble'] as const) r.log({t:'unjam',mode,pad:0})
    for (const sk of Object.values(HERO_SKILLS)) if (sk.id !== 'dragon') r.log({t:'skill',...point,id:sk.id})
  }
  r.log({t:'dragon',action:'start',...point})
  r.log({t:'chain',pts:Array(6).fill(point),color:'#fff'})
  for (const kind of ['wood','stone','crystal'] as const) for (let n=0;n<5;n++) r.tap(1,kind,1,n)
  e.enemy = () => ({def:ENEMIES.demonKing} as NonNullable<ReturnType<Engine['enemy']>>)
  r.inspect(5)
  r.commit()
  for (const biome of ['meadow','desert','snow','swamp','shadow','volcano','storm','crystal'] as const) {
    const run = new BattleRecord(new Engine(endlessLevel({biome,seed:1,lanes:4},'expert')))
    run.log({t:'wave',index:4,bonus:0})
    run.log({t:'wave',index:9,bonus:0})
    const great = Object.values(ENEMIES).find(foe=>foe.boss===2)!
    for(let i=0;i<3;i++) run.log(kill(great.id))
    run.commit()
  }
  const j = readJournal()
  assert.deepEqual(ACHIEVEMENTS.filter(a=>!j.unlocked[a.id]).map(a=>a.id),[])
})
