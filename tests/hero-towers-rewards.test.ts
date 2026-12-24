import assert from 'node:assert/strict'
import test, { type TestContext } from 'node:test'
import { ACHIEVEMENTS, emptyJournal, JOURNAL_KEY } from '../src/web/minigames/hero-towers/achievements'
import { REWARDS, changeWardrobe, readWardrobe, equippedRewards, isLegendary, WARDROBE_KEY } from '../src/web/minigames/hero-towers/rewards'
import { FOUNDERS, heroXpFor } from '../src/web/minigames/hero-towers/hero'
import { TOWER_ORDER } from '../src/web/minigames/hero-towers/towers'
import { CheckpointEngine, restoreCheckpoint, saveCheckpoint } from '../src/web/minigames/hero-towers/checkpoint'
import { getLevel } from '../src/web/minigames/hero-towers/levels'
import { Bot } from '../src/web/minigames/hero-towers/bot'
import { STEP } from '../src/web/minigames/hero-towers/engine'

function profile(t:TestContext, ids:string[]) {
  const prior = Object.getOwnPropertyDescriptor(globalThis,'localStorage')
  const data = new Map<string,string>()
  const journal = emptyJournal()
  for (const id of ids) journal.unlocked[id] = 1550
  data.set(JOURNAL_KEY,JSON.stringify(journal))
  Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{
    getItem:(k:string)=>data.get(k) ?? null, setItem:(k:string,v:string)=>data.set(k,v)
  }})
  t.after(()=>prior ? Object.defineProperty(globalThis,'localStorage',prior) : Reflect.deleteProperty(globalThis,'localStorage'))
  return data
}

test('one named reward per achievement with two looks per tower, six per hero and three for the castle', () => {
  assert.equal(REWARDS.length,103)
  assert.deepEqual(REWARDS.map(r=>r.id).sort(),ACHIEVEMENTS.map(a=>a.id).sort())
  for (const id of FOUNDERS) assert.deepEqual(REWARDS.filter(r=>r.hero===id).map(r=>r.variant),[0,1,2,3,4,5])
  for (const id of TOWER_ORDER) assert.deepEqual(REWARDS.filter(r=>r.tower===id).map(r=>r.variant),[0,1])
  assert.deepEqual(REWARDS.filter(r=>r.kind==='castle').map(r=>[r.id,r.variant]),[['castle-1',0],['castle-2',1],['castle-3',2]])
  for (const lang of ['zh','en'] as const) assert.equal(new Set(REWARDS.map(r=>r.name[lang])).size,103)
  for (const item of REWARDS) for (const c of item.colors) assert.match(c,/^#[a-f\d]{6}$/i)
})

test('locked, unknown, duplicate and unclaimed cosmetics cannot be equipped from a broken wardrobe', t => {
  const data = profile(t,['clears-1','apple-1'])
  data.set(WARDROBE_KEY,'{')
  changeWardrobe('claim','kills-100')
  changeWardrobe('equip','clears-1')
  assert.deepEqual(readWardrobe(),{claimed:[],equipped:[]})
  data.set(WARDROBE_KEY,JSON.stringify({claimed:['clears-1','clears-1','missing','kills-100'],equipped:['missing','apple-1','kills-100','clears-1']}))
  assert.deepEqual(readWardrobe(),{claimed:['clears-1'],equipped:['clears-1']})
  changeWardrobe('claim-all')
  changeWardrobe('claim','apple-1')
  assert.deepEqual(readWardrobe(),{claimed:['clears-1','apple-1'],equipped:['clears-1']})
  changeWardrobe('equip','apple-1')
  assert.equal(equippedRewards().heroes.knight?.id,'apple-1')
  changeWardrobe('unequip','apple-1')
  assert.deepEqual(readWardrobe(),{claimed:['clears-1','apple-1'],equipped:[]})
})

test('a fully equipped replay has the same commands, gold, lives, XP, kill events and outcome as the original fight', t => {
  const data = profile(t,REWARDS.map(r=>r.id))
  const level = getLevel(2)
  const source = new CheckpointEngine(level)
  const bot = new Bot(source)
  while (source.wave < 3 && source.time < 150) {
    bot.think(STEP)
    source.step()
    source.drainEvents()
  }
  const saved = saveCheckpoint(source)
  const plain = restoreCheckpoint(level,saved)
  assert.ok(plain)
  const journal = data.get(JOURNAL_KEY)
  changeWardrobe('claim-all')
  for (const r of REWARDS) changeWardrobe('equip',r.id)
  const worn = equippedRewards()
  assert.equal(Object.keys(worn.heroes).length,6)
  assert.equal(Object.keys(worn.towers).length,18)
  assert.ok(worn.aura && worn.kill && worn.castle)
  assert.equal(data.get(JOURNAL_KEY),journal)
  const dressed = restoreCheckpoint(level,saved)
  assert.ok(dressed)
  assert.deepEqual(saveCheckpoint(dressed),saved)
  const run = (e:CheckpointEngine) => {
    const controller = new Bot(e)
    const kills = []
    while (e.phase !== 'won' && e.phase !== 'lost' && e.time < 600) {
      controller.think(STEP)
      e.step()
      for (const ev of e.drainEvents()) if (ev.t==='kill') kills.push([e.time,ev.kind,ev.gold])
    }
    return {checkpoint:saveCheckpoint(e),kills,xp:e.hero.xp,stats:e.stats}
  }
  const equipped = run(dressed)
  data.delete(WARDROBE_KEY)
  const normal = run(plain)
  assert.equal(normal.checkpoint.phase,'won')
  assert.ok(normal.stats.kills>100)
  assert.deepEqual(equipped,normal)
})

test('legendary loadouts leave the command stream, enemy health and projectiles unchanged in a late campaign battle',t=>{
  const data = profile(t,REWARDS.map(r=>r.id))
  const level = getLevel(60)
  const fight = () => {
    const e = new CheckpointEngine(level,63,{hero:{id:'sorceress',xp:heroXpFor(17)}})
    const bot = new Bot(e)
    const events = []
    for (let tick=0;tick<90/STEP && (e.phase==='prep' || e.phase==='play');tick++) {
      bot.think(STEP)
      e.step()
      for (const ev of e.drainEvents()) {
        if (ev.t==='skill' || ev.t==='kill' || ev.t==='shot' || ev.t==='impact') events.push([tick,ev])
      }
    }
    return {save:saveCheckpoint(e), stats:e.stats, events,
      enemies:e.enemies.map(n=>[n.id,n.hp,n.x,n.z]),shots:e.projectiles.map(p=>[p.id,p.style,p.x,p.y,p.z,p.target])}
  }
  changeWardrobe('claim-all')
  for (const skin of REWARDS.filter(isLegendary)) changeWardrobe('equip',skin.id)
  assert.ok(equippedRewards().heroes.sorceress)
  const dressed = fight()
  data.delete(WARDROBE_KEY)
  assert.ok(dressed.stats.kills>0)
  assert.deepEqual(fight(),dressed)
})
