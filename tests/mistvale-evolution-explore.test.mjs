import assert from 'node:assert/strict'
import test from 'node:test'
import {M,empty} from '../scripts/mistvale-v13-auto-search.mjs'
import {open} from '../scripts/mistvale-v138-ffa.mjs'
import {session} from '../scripts/mistvale-evolution-kernel.mjs'
import {withOrders} from '../scripts/mistvale-evolution-openings.mjs'
import {traceHash} from '../scripts/mistvale-evolution-rescue.mjs'
import {explore,lineage,nextBranch} from '../scripts/mistvale-evolution-explore.mjs'
import {inspect} from '../scripts/mistvale-evolution-expeditions.mjs'
import {confirm} from '../scripts/mistvale-evolution-confirm.mjs'

const pool={champion:empty()}
const copy=x=>JSON.parse(JSON.stringify(x))
function fixture(seat=1,limit=6){
  const job={i:0,seat,split:'search',rival:'champion',config:{
    seed:135,sides:2,races:[0,1],race:0,size:3,richness:2,fog:'off',limit,
    mode:'war',victory:'leaders',townLimits:{actions:1,trade:1,craft:1,train:1}}}
  const game=open(job.config)
  try{
    const sim=session(game,job,pool),root=sim.run()
    assert.equal(root.outcome.win,false)
    return {...job,root:root.outcome,trace:root.trace,terrain:sim.terrain}
  }finally{game.dispose()}
}

test('Resuming a JSON checkpoint reproduces one continuous search, including old losing branches',()=>{
  const row=fixture(),old=copy(row),turn=M.v1313Turn
  const full=explore(row,pool,4)
  const checkpoints=[]
  const first=explore(row,pool,2,undefined,a=>checkpoints.push(copy(a)))
  assert.deepEqual(checkpoints.map(a=>a.records.length),[1,2,3])
  assert.deepEqual(copy(first),checkpoints.at(-1))
  const saved=copy(first),continued=explore(row,pool,4,saved,a=>checkpoints.push(copy(a)))
  assert.equal(continued,saved)
  assert.equal(full.restored,0)
  assert.deepEqual(checkpoints.map(a=>a.records.length),[1,2,3,4,5])
  assert.deepEqual(copy(continued.records),copy(full.records))
  assert.deepEqual(copy(continued.records.slice(0,3)),copy(first.records))
  assert.deepEqual(copy(row),old)
  assert.equal(M.v1313Turn,turn)
  const {records}=continued
  assert.deepEqual(records[0].outcome,row.root)
  assert.equal(records[0].outcome.hash,traceHash(row.trace))
  assert.ok(records[0].options.length>0&&records[0].options.every(q=>q.kind==='order'))
  assert.ok(records.some(t=>t.depth>=2&&t.move.kind!=='order'))
  const reloaded=new Set()
  for(const t of records.slice(3)){
    for(let i=t.parent;i>=0;i=records[i].parent)if(i<3)reloaded.add(i)
  }
  assert.ok(reloaded.size>1)
  assert.equal(continued.restored,[...reloaded].reduce((n,i)=>n+records[i].cost.actions,0))
  const before=copy(continued)
  explore(row,pool,4,continued,()=>assert.fail('Rewrote a completed checkpoint'))
  assert.deepEqual(copy(continued),before)

  const traces=[row.trace]
  let spent=0
  for(const [i,t] of records.entries())if(i){
    const parent=traces[t.parent],prefix=parent.slice(0,t.offset)
    assert.equal(t.prefix,traceHash(prefix))
    const trace=prefix.concat(t.suffix)
    traces.push(trace)
    assert.equal(traceHash(trace),t.outcome.hash)
    assert.equal(t.from,trace.findIndex(([seat,r])=>seat===row.seat&&r===t.move.round))
    assert.equal(t.cost.actions,t.suffix.length+t.offset-t.from)
    spent+=t.cost.actions
    assert.deepEqual(nextBranch(records.slice(0,i)),{parent:t.parent,move:t.move})
    const edits=lineage(records,i)
    assert.equal(edits.length,t.depth)
    assert.ok(edits.every((e,j)=>!j||e.at>edits[j-1].at))
    if(t.duplicate)assert.deepEqual(t.options,[])
  }
  assert.equal(inspect(row,continued),spent)
  assert.equal(inspect(row,full),spent)
  const late=records.findIndex(t=>t.offset>t.from)
  assert.ok(late>0,'Exercise a decision after the first command of its turn')
  assert.ok(records.some(t=>t.duplicate),'An unchanged suffix still costs a replay')
  for(const corrupt of [
    t=>{t.cost.actions=t.suffix.length},
    t=>{t.from=t.offset},
    t=>{t.prefix='different'},
    t=>{t.suffix[0][2]={kind:'corrupt'}}
  ]){
    const broken=copy(continued)
    corrupt(broken.records[late])
    assert.throws(()=>inspect(row,broken),assert.AssertionError)
  }
  const changed=copy(first)
  changed.records[0].outcome.hash='unreproducible'
  assert.throws(()=>explore(row,pool,3,changed),/Restored branch diverged/)
  assert.equal(changed.records.length,3)
  assert.equal(M.v1313Turn,turn)
})

// Keep confirmation deterministic and cheap. The scripted parent waits
// while the rival commander advances. The generated map, sortie, command
// validation, combat, victory and fresh confirmation use the real engine.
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
test('A confirmed solution survives a larger cumulative target without any new branch or replay',t=>{
  t.mock.method(M,'v1313Turn',exercise)
  const row=fixture(0,8),a=explore(row,pool,4)
  const {records,win}=a
  assert.ok(win&&records.length<=4)
  assert.equal(records.at(-1).outcome.winner,row.seat)
  assert.equal(nextBranch(records),undefined)
  assert.deepEqual(win.edits,lineage(records,records.length-1))
  const replay=withOrders(()=>confirm(row,pool,win.edits,records.at(-1).outcome))
  assert.deepEqual(replay.points,win.points)
  assert.equal(replay.trace.length,win.actions)
  const saved=copy(a),spent=inspect(row,saved)
  assert.ok(spent>0)
  explore(row,pool,12,saved,()=>assert.fail('Replaced a confirmed solution'))
  assert.deepEqual(saved,copy(a))
  assert.equal(inspect(row,saved),spent)
})

test('Order decisions are scoped to the controlled policy and hooks unwind on every exit',t=>{
  const game=open({seed:135,races:[0,1],size:3,fog:'all',limit:2})
  t.after(()=>game.dispose())
  const prior={next:()=>({kind:'end'})}
  t.mock.method(M,'v1313Turn',()=>prior)
  const original=M.v1313Turn,v=game.view(),seen=[]
  withOrders(()=>{
    const installed=M.v1313Turn
    assert.notEqual(installed,original)
    assert.equal(installed(v,{weights:empty(),memory:{}}),prior)
    const driver=installed(v,{weights:empty(),memory:{},decide(kind,plans,natural){
      seen.push(kind)
      assert.equal(plans[natural].name,'direct')
      return natural
    }})
    assert.equal(driver,prior)
    assert.deepEqual(seen,['order'])
  })
  assert.equal(M.v1313Turn,original)
  assert.throws(()=>withOrders(()=>{throw Error('deliberate interruption')}),/deliberate interruption/)
  assert.equal(M.v1313Turn,original)
  assert.throws(()=>withOrders(()=>Promise.resolve()),/synchronously/)
  assert.equal(M.v1313Turn,original)
})

test('Reject held-out maps, invalid cumulative targets and already winning roots before execution',()=>{
  const turn=M.v1313Turn
  const config=seed=>({seed,get races(){throw Error('Unexpected map construction')}})
  const row={config:config(135),root:{win:false},split:'search'}
  const reject=(r,n=1)=>assert.throws(()=>explore(r,pool,n),assert.AssertionError)
  for(const split of ['arena','development','final'])reject({...row,split})
  for(const seed of [-1,0,0x80000000,0xffffffff])reject({...row,config:config(seed)})
  for(const n of [-1,0,1.5,Infinity])reject(row,n)
  reject({...row,root:{win:true}})
  assert.equal(M.v1313Turn,turn)
})
