import assert from 'node:assert/strict'
import test from 'node:test'
import {M,empty} from '../scripts/mistvale-v13-auto-search.mjs'
import {open} from '../scripts/mistvale-v138-ffa.mjs'
import {session} from '../scripts/mistvale-evolution-kernel.mjs'
import {traceHash} from '../scripts/mistvale-evolution-rescue.mjs'
import {tree,lineage} from '../scripts/mistvale-evolution-adaptive-tree.mjs'

function fixture(seat,limit){
  const pool={champion:empty()}
  const job={i:0,seat,split:'search',rival:'champion',config:{
    seed:135,sides:2,races:[0,1],race:0,size:3,richness:2,fog:'off',limit,
    mode:'war',victory:'leaders',townLimits:{actions:1,trade:1,craft:1,train:1}}}
  const game=open(job.config)
  try{
    const sim=session(game,job,pool),root=sim.run()
    assert.equal(root.outcome.win,false)
    return {row:{...job,root:root.outcome,trace:root.trace,terrain:sim.terrain},pool}
  }finally{game.dispose()}
}

// Only serialized records survive between calls. Like the CLI, the slot
// refuses missing entries in verify mode and bills restored ancestors apart.
function run(input,archive,{until=5,cap=Infinity,interrupt,verify=false}={}){
  const created=[]
  let restored=0
  const result=tree(input,{until,cap,verify,slot(k,generate,rebuild){
    if(k<archive.length)return JSON.parse(archive[k])
    if(verify)assert.fail('Missing read-only record '+k)
    if(k===interrupt)throw Error('Interrupted before '+k)
    assert.equal(k,archive.length)
    const item=generate()
    archive.push(JSON.stringify(item))
    created.push(k)
    restored=rebuild()
    return item
  }})
  return {...result,created,restored}
}

function change(archive,i,edit){
  const copy=archive.slice(),record=JSON.parse(copy[i])
  edit(record)
  copy[i]=JSON.stringify(record)
  return copy
}

test('Resuming a JSON archive rebuilds only needed ancestors and preserves every command',()=>{
  const input=fixture(1,5),before=JSON.stringify(input),turn=M.v1313Turn
  const full=[],archive=[]
  const initial=run(input,full)
  assert.equal(initial.restored,0)
  assert.equal(initial.win,false)
  assert.equal(full.length,6)
  assert.throws(()=>run(input,archive,{interrupt:3}),/Interrupted before 3/)
  assert.equal(M.v1313Turn,turn)
  assert.deepEqual(archive,full.slice(0,3))
  assert.throws(()=>run(input,archive,{verify:true}),/Missing read-only record 3/)
  assert.deepEqual(archive,full.slice(0,3))
  const resumed=run(input,archive)
  assert.deepEqual(resumed.created,[3,4,5])
  assert.deepEqual(archive,full)
  assert.equal(resumed.spent,initial.spent)
  const {records}=resumed
  // Node 3 extends the second branch. The first branch is a sibling.
  assert.equal(records[3].parent,2)
  assert.deepEqual(lineage(records,3),[records[2].edit,records[3].edit])
  assert.equal(resumed.restored,records[0].cost.actions+records[2].cost.actions)
  assert.equal(resumed.spent,records.slice(1).reduce((n,t)=>n+t.cost.actions,0))
  const traces=[input.row.trace]
  for(const [i,t] of records.entries())if(i){
    const {offset,replayFrom,prefix}=t.edit
    const parent=traces[t.parent],head=parent.slice(0,offset)
    assert.equal(traceHash(head),prefix)
    assert.equal(replayFrom,parent.findIndex(([s,r])=>s===input.row.seat&&r===t.move.round))
    assert.equal(t.cost.actions,t.suffix.length+offset-replayFrom)
    traces.push(head.concat(t.suffix))
    assert.equal(traceHash(traces[i]),t.outcome.hash)
    const chain=lineage(records,i)
    assert.equal(chain.length,t.depth)
    assert.ok(chain.every((e,j)=>!j||e.at>chain[j-1].at))
  }
  const late=records.findIndex(t=>t.edit&&t.edit.offset>t.edit.replayFrom)
  assert.ok(late>0,'Expected an edit after an earlier command in the same turn')
  const checked=run(input,Object.freeze(archive),{verify:true})
  assert.deepEqual(checked.created,[])
  assert.equal(checked.restored,0)
  assert.equal(checked.replayed,0)
  assert.equal(checked.spent,resumed.spent)
  for(const edit of [
    t=>{t.parent=2},
    t=>{t.edit.prefix='bad'},
    t=>{t.edit.replayFrom=t.edit.offset},
    t=>{t.cost.actions=t.suffix.length},
    t=>{t.suffix.at(-1)[2]={kind:'bad'}},
    t=>{t.outcome.hash='bad'},
    t=>{t.duplicate=!t.duplicate}
  ]){
    const broken=change(archive,late,edit)
    assert.throws(()=>run(input,broken,{verify:true}),assert.AssertionError)
  }
  assert.throws(()=>lineage([{},{parent:1}],1),assert.AssertionError)
  assert.equal(JSON.stringify(input),before)
  assert.equal(M.v1313Turn,turn)
})

// As in the exploration tests, the opponent marches forward and the
// controlled player waits. Adaptive orders, combat, victory and the fresh
// replay all use the real engine on a tiny deterministic board.
function exercise(live,model){
  let moved=false
  return {next(v=live){
    if(model.decide||moved)return {kind:'end'}
    moved=true
    const own=v.units.find(u=>!u.side&&u.type==='leader')
    const foe=v.units.find(u=>u.side&&u.type==='leader')
    const [p]=M.moves(v,own.id,true).sort((a,b)=>M.distance(a,foe)-M.distance(b,foe))
    return p?{kind:'move',id:own.id,x:p.x,y:p.y,z:p.z}:{kind:'end'}
  }}
}

test('A real win one action over budget is confirmed but excluded, including on verification',t=>{
  const driver=t.mock.method(M,'v1313Turn',exercise)
  const input=fixture(0,8),archive=[]
  const exact=run(input,archive,{cap:20})
  assert.equal(exact.spent,20)
  assert.equal(exact.win,true)
  assert.equal(exact.over,false)
  assert.equal(exact.records.length,3)
  const winner=exact.records.at(-1)
  assert.equal(winner.outcome.winner,input.row.seat)
  assert.equal(exact.replayed,winner.length)
  assert.ok(winner.length>0)
  const short=[]
  const over=run(input,short,{cap:19})
  assert.deepEqual(short,archive)
  assert.equal(over.over,true)
  assert.equal(over.win,false)
  assert.equal(over.records.at(-1).outcome.win,true)
  assert.equal(over.replayed,winner.length)
  const calls=driver.mock.callCount()
  const reused=run(input,Object.freeze(short),{until:10,cap:19})
  assert.equal(reused.win,false)
  assert.equal(driver.mock.callCount(),calls)
  const checked=run(input,short,{until:10,cap:19,verify:true})
  assert.equal(checked.win,false)
  assert.equal(checked.over,true)
  assert.deepEqual(checked.created,[])
  assert.ok(driver.mock.callCount()>calls,'Verify must replay the winning path from scratch')
  // The command log is still intact. A live menu check catches the forgery.
  const forged=change(short,2,t=>{t.edit.a.x.span=99})
  assert.throws(()=>run(input,forged,{cap:19,verify:true}),/Changed a at decision/)
  assert.equal(M.v1313Turn,driver)
})

test('The tree rejects held-out or already solved inputs before requesting a slot',()=>{
  const row={config:{seed:135},split:'search',root:{win:false}}
  let calls=0
  for(const patch of [{split:'arena'},{split:'final'},{config:{seed:0}},
    {config:{seed:0x80000000}},{root:{win:true}}]){
    assert.throws(()=>tree({row:{...row,...patch}},{until:1,cap:1,slot(){calls++}}),assert.AssertionError)
  }
  assert.equal(calls,0)
})
