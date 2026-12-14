import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import '../games/mistvale/campaign.js'
import '../games/mistvale/units.js'
import '../games/mistvale/abilities.js'
import '../games/mistvale/items.js'
import '../games/mistvale/expeditions.js'
import '../games/mistvale/scenarios.js'
import '../games/mistvale/puzzles.js'
import '../games/mistvale/economy.js'
import '../games/mistvale/tactics.js'
import '../games/mistvale/engine.js'

const M = globalThis.MV
const sample = name => JSON.parse(readFileSync(new URL('../games/mistvale/examples/' + name + '.json', import.meta.url)))
const action = (s, cmd) => {
  const events = M.act(s, cmd)
  assert.ok(events, JSON.stringify(cmd))
  assert.ok(M.valid(s), 'unreadable save after ' + JSON.stringify(cmd))
  return events
}
const keep = (s, side) => s.units.find(u=>u.side === side && u.type === 'leader')

test('the four-act tour can be completed using the same commands as manual play, including veteran and item transfer', () => {
  const config = sample('tour')
  assert.deepEqual(config,M.tour(2026))
  let party = [], bag = {}
  for (const [index, mode] of ['puzzle','city','war','mixed'].entries()) {
    let s = M.createExpedition(config,index,party,bag)
    assert.equal(M.stageConfig(config,index).mode, mode)
    assert.equal(Boolean(s.eco), mode !== 'puzzle')
    assert.equal(Boolean(s.puzzles), mode === 'puzzle'||mode === 'mixed')
    assert.deepEqual(s.bag, bag)
    const before = M.mapOf(s)
    for(let i=0; i<1400 && s.phase==='playing'; i++){
      const cmd=M.ai(s,s.side?undefined:{style:'balanced',focus:0})
      if (i%25===0){
        s=JSON.parse(JSON.stringify(s))
        assert.ok(M.valid(s))
        assert.deepEqual(M.mapOf(s), before)
        assert.deepEqual(M.ai(s),cmd)
      }
      action(s,cmd)
    }
    assert.equal(s.phase,'won',mode)
    assert.ok(M.objectives(s).every(g=>g.current>=g.required))
    const next=s.units.filter(u=>!u.side&&u.type!=='leader').sort((a,b)=>b.branch-a.branch||b.xp-a.xp)
    party=M.veterans(s,next.slice(0,2).map(u=>u.id))
    bag=M.carryItems(s)
  }
})

test('autoplay walks back to recover a captured building when opposing armies have gone', () => {
  const s=M.createExpedition({seed:1,mode:'city',sides:2,buildings:6,size:2})
  const chief=keep(s,0), {x,y,z}=keep(s,1)
  Object.assign(chief,{x,y,z})
  s.units=[chief]
  s.round=12
  for(const [i,p] of M.mapOf(s).economy.plots.entries()){
    if(!p.home)s.eco.sites[i]={type:p.type,side:['mill','hall','armory'].includes(p.type)?1:0,branch:0}
  }
  assert.equal(M.ecoCount(s,0),5)
  assert.ok(M.valid(s))
  for(let i=0;i<130&&s.phase==='playing';i++)action(s,M.ai(s))
  assert.equal(s.phase,'won')
  assert.equal(M.ecoCount(s,0),6)
})

test('battle orders apply only to a local formation, cost points, expire on the correct turn and reject duplicate orders', () => {
  const s=M.createExpedition(sample('war'))
  const chief=keep(s,0)
  const before=M.terrainInfo(s,chief.x,chief.y,chief).defense
  const size=M.recipients(s,chief.id,'ward').length
  assert.ok(size>1)
  const order={kind:'order',order:'ward',id:chief.id}
  action(s,order)
  assert.equal(s.units.filter(v=>v.order==='ward').length,size)
  assert.equal(M.terrainInfo(s,chief.x,chief.y,chief).defense,before+15)
  assert.equal(s.commands[0].points,0)
  const after=structuredClone(s)
  assert.equal(M.act(s,order),null)
  assert.deepEqual(s,after)
  for(const side of [1,2,3]){
    action(s,{kind:'end'})
    assert.equal(s.side,side)
    assert.equal(chief.order,'ward')
  }
  action(s,{kind:'end'})
  assert.equal(s.side,0)
  assert.equal(chief.order,undefined)
  assert.equal(s.commands[0].points,1)
  assert.equal(M.act(s,order),null)
  s.commands[0].points=4
  chief.hp-=14
  action(s,{...order,order:'heal'})
  assert.equal(chief.hp,M.stats(chief).hp-2)
  assert.equal(s.commands[0].points,1)
})

test('rivals can fight each other and a routed army is skipped without skipping a living opponent', () => {
  for(const victory of ['eliminate','leaders']){
    const s=M.createExpedition({...sample('war'),victory})
    action(s,{kind:'end'})
    const unit=s.units.find(v=>v.side===1&&v.type!=='leader')
    const target=keep(s,2)
    const neighbor=M.neighbors(target.x,target.y).find(p=>M.atLayer(s).tiles[p.y][p.x]==='c'&&!s.units.some(u=>M.distance(p,u)===0))
    Object.assign(unit,neighbor)
    target.hp=1
    // Fixed next roll hits. Victory and surrender must be resolved by the engine.
    s.rng=0
    const events=action(s,{kind:'attack',id:unit.id,target:target.id,attack:0})
    assert.ok(events.some(e=>e.kind==='death'&&e.id===target.id))
    assert.equal(s.phase,'playing')
    assert.equal(M.defeated(s,2),victory==='leaders')
    assert.equal(s.units.some(v=>v.side===2),victory==='eliminate')
    action(s,{kind:'end'})
    assert.equal(s.side,victory==='leaders'?3:2)
    if(s.side===2)assert.equal(M.recruitCells(s).length,0)
  }
})

test('invalid map overrides and forged commander effects are refused', () => {
  for(const change of [
    {length:1,stages:[]},{seed:-1},{sides:5},{mode:'demo'},
    {length:1,stages:[{seed:123}]},{length:1,stages:[{size:5}]},
  ])assert.throws(()=>M.scenario(change))
  for(const mutate of [
    s=>s.config.stages[3]={race:93},s=>s.commands[0].points=99,
    s=>s.units[0].order='ward',s=>s.commands[0].used='true',
  ]){
    const s=M.createExpedition(sample('tour'),3)
    mutate(s)
    assert.equal(M.valid(s),false)
  }
})
