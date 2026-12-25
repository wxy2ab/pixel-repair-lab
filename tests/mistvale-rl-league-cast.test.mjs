import test from 'node:test'
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {existsSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import {draw} from '../scripts/mistvale-rl-league-choice.mjs'

// The engine of the archive is on the training machine only.
const archive=new URL('../training/mistvale/evolution/inlet-selfplay-bank/page-0.json',import.meta.url)
const skip=existsSync(archive)?false:'the handoff archive is not here'

test('a rival has another opening under every dice stream',()=>{
  const menu=['a','b','c','d'],top=2**32-1
  assert.deepEqual(draw(menu,[0,0,0]),['a','b','c'])
  assert.deepEqual(draw(menu,[top,top,top,top]),['d','c','b','a'])
  // The second number counts through what the first one has left.
  assert.deepEqual(draw(menu,[2**31,2**31]),['c','b'])
  assert.deepEqual(menu,['a','b','c','d'])
  assert.throws(()=>draw(['a'],[0,0]),/More dice streams than openings/)
})

test('a page of new maps has the balance of the bank, and nothing changes from one run to the next',()=>{
  const script=fileURLToPath(new URL('../scripts/mistvale-rl-league-cast-maps.mjs',import.meta.url))
  const maps=JSON.parse(execFileSync(process.execPath,[script,'935'],{encoding:'utf8',maxBuffer:1e7}))
  assert.equal(maps.length,36)
  for(const [k,m] of maps.entries()){
    assert.deepEqual([m.i,m.index,m.players],[468000+935*36+k,13935,2+k%3])
    assert.deepEqual([m.seats.length,m.config.sides,m.config.races.length],Array(3).fill(m.players))
  }
  for(const key of [m=>m.config.seed,m=>m.terrain])assert.equal(new Set(maps.map(key)).size,36)
  // As the reviewer has computed it. The sum over all five pages is in the plan of mistvale_rl_league_cast.py.
  assert.equal(maps[0].config.seed,2060687342)
  assert.equal(maps[0].terrain,'3dd954fe2afa3c39695704aaee5fb1989d73b59e847cb7c6b434ad654febabfc')
})

test('rivals with openings of their own play other games, and v13.12 plays the one it always has',{skip},async()=>{
  const {runtime}=await import('../scripts/mistvale-evolution-inlet-ladder-arena-game.mjs')
  const {mapAt}=await import('../scripts/mistvale-rl-arena.mjs')
  const {session}=await import('../scripts/mistvale-rl-league-player-worker.mjs')
  const {games}=await import('../scripts/mistvale-rl-league-cast-worker.mjs')
  const rt=runtime(),j=37,m=mapAt(j),t=session(rt,m,0)
  try{
    const options={look:4},alone=t.think('base',5,options).hash
    assert.equal(t.think('base',5,{...options,cast:['old/v13','base','base']}).hash,alone,'The own seat is not cast')
    assert.notEqual(t.think('base',5,{...options,cast:[null,'ever/v13','base']}).hash,alone)
    const before=t.real('base',3).hash
    const cast=['base','keep/guard','ever/v134'],row=(...tables)=>games(rt,{j,target:0,salt:3,tables}).rows
    const [plain,whole,own]=row([0,'base','base','base'],[-1,...cast],[2,...cast])
    assert.equal(plain[3],before.slice(0,16))
    assert.notEqual(whole[3],plain[3])
    // The same game, whoever is looked at. It ends early for a seat that has left it.
    assert.equal(whole[0],'end')
    if(own[0]==='end')assert.deepEqual(own.slice(0,4),whole.slice(0,4))
    else assert.ok(own[0]==='out'&&own[2]<=whole[2]&&whole[1]!==2)
    // A plan for the whole game and one for its first choice are two things.
    assert.throws(()=>t.real('base',3,{cast:[null,'keep/nothing','base']}),/Only v13.12 has such plans/)
    assert.equal(t.real('base',3).hash,before)
  }finally{
    t.close()
    rt.close()
  }
})
