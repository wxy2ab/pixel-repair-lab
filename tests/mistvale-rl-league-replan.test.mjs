import test from 'node:test'
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {narrow} from '../scripts/mistvale-rl-league-choice.mjs'

// The engine of the archive is on the training machine only.
const archive=new URL('../training/mistvale/evolution/inlet-selfplay-bank/page-0.json',import.meta.url)
const skip=existsSync(archive)?false:'the handoff archive is not here'

test('the race goes on with fewer and fewer options, and each step plays only new dice',()=>{
  const worth={a:.3,b:.5,c:.42,twin:.5,x:.45,y:.1},calls=[]
  const play=(o,d)=>{
    calls.push(o+d)
    return {chance:worth[o]-(o==='b'&&d>1?.3:0),hash:(o==='twin'?'b':o)+d}
  }
  const go=(steps,bonus=.05,usual='c')=>{
    calls.length=0
    return narrow({options:['a','b','c','twin','x','y'],usual,steps,bonus},play)
  }
  // `twin` has led to the games of `b`. The third stream speaks against `b`, which stays behind from then on.
  assert.equal(go([[0,2],[3,3],[2,5]]),'c')
  assert.deepEqual(calls,['a0','b0','c0','twin0','x0','y0','a1','b1','c1','twin1','x1','y1',
    'b2','c2','x2','c3','x3','c4','x4'])
  assert.equal(go([[0,2],[3,3],[2,5]],0),'x')
  // One step is enough to pick an option. Without any the seat does what it always does.
  assert.equal(go([[0,1]]),'b')
  assert.equal(go([]),'c')
  assert.deepEqual(calls,[])
  assert.throws(()=>go([[0,1]],0,'z'),/Invalid menu/)
})

test('a race between options that lead to the same games ends at once',()=>{
  const calls=[],play=(o,d)=>{
    calls.push(o+d)
    return {chance:.5,hash:'same'+d}
  }
  assert.equal(narrow({options:['a','b','c'],usual:'b',steps:[[0,2],[2,4]],bonus:0},play),'b')
  assert.equal(calls.length,6)
  // Among others that are equal the first one of the menu wins, once the usual one is behind.
  const other=(o,d)=>({chance:o==='b'?.4:.5,hash:o+d})
  assert.equal(narrow({options:['a','b','c'],usual:'b',steps:[[0,2],[2,4]],bonus:.05},other),'a')
})

test('a seat that thinks its plan over leaves the real game as it was',{skip},async()=>{
  const {runtime}=await import('../scripts/mistvale-evolution-inlet-ladder-arena-game.mjs')
  const {mapAt}=await import('../scripts/mistvale-rl-arena.mjs')
  const {mind}=await import('../scripts/mistvale-rl-league-replan.mjs')
  const rt=runtime(),t=mind(rt,mapAt(37),0)
  try{
    const game=(...plan)=>t.real('base',3,{},...plan).hash,before=game(),at=t.decision('base',3)
    assert.equal(at.round,5)
    assert.ok(at.plans.length>1&&at.plans.includes(at.usual))
    assert.equal(t.decision('base',3,4),null)
    // The same dice lead to the same board and to the same playout, whatever has been played in between.
    const worlds=[1,2].map(()=>t.imagined(at,[7,8])),other=at.plans.find(p=>p!==at.usual)
    assert.deepEqual(worlds[0],worlds[1])
    const [one,,two]=[other,at.usual,other].map(plan=>t.ahead(at,plan,worlds[0],9,{look:3,marks:[3]}))
    // The first two numbers of a board are the round and the milliseconds up to it.
    assert.deepEqual([one.hash,one.at,one.took,one.boards[0].slice(2)],[two.hash,8,other,two.boards[0].slice(2)])
    assert.equal(game(),before)
    assert.equal(game(at.usual),before)
    assert.notEqual(game(other),before)
    assert.throws(()=>game('nothing'),/No such plan/)
  }finally{
    t.close()
    rt.close()
  }
})
