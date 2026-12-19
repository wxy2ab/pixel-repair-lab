import test from 'node:test'
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {digest} from '../scripts/mistvale-v13-auto-jobs.mjs'
import {traceHash} from '../scripts/mistvale-evolution-rescue.mjs'
import {account,target,labels,checkRow,comparison,verifyPath} from '../scripts/mistvale-evolution-quota-labels.mjs'
import {contract,totals,validateSeal} from '../scripts/mistvale-evolution-quota-fit.mjs'
import {training,forward,anchor} from '../scripts/mistvale-evolution-quota-source.mjs'
import {design,options,assess} from '../scripts/mistvale-evolution-quota-trial.mjs'

const make=(n,offset)=>Array.from({length:n},(_,j)=>[0,1,{kind:'move',x:j,y:offset,id:4}])
const outcome=(trace,score,win=false)=>({hash:traceHash(trace),score,win,winner:win?0:1,
  timeout:false,attacks:2,turns:3,rounds:3})
const job={i:0,seat:0,rival:'v1312',config:{seed:147},probe:true}
function path(){
  const trace=make(4,0),root=outcome(trace,0)
  const trials=[5,7,4,1].map((n,j)=>{
    const prefix=traceHash([]),suffix=make(n,j+1)
    const good=j===2,after=outcome(suffix,good?1:j===3?.5:-.5,good)
    const before=j===3?1:0
    return {offset:0,replayFrom:0,parent:j===3?2:-1,prefix,suffix,at:j,choice:2,kind:'strategy',round:1,
      a:{name:'new',x:{parentValue:2}},b:{name:'old',x:{parentValue:1}},after,
      accepted:good,gain:after.score-before,before,changed:true,cost:{actions:n,turns:2,rounds:1}}
  })
  return {i:job.i,seat:job.seat,config:job.config,rival:job.rival,root,trace,terrain:'x',
    trials,best:2,rootCost:{actions:4},cost:{branches:4,actions:17,turns:8,rounds:4}}
}
test('only completed prefixes count, including charges for rejected branches',()=>{
  const r=verifyPath(path(),4)
  assert.equal(r.cap,12)
  assert.equal(r.used,12)
  assert.equal(r.spent,17)
  assert.equal(r.first,2)
  assert.equal(r.best.win,false)
  assert.deepEqual(r.charges.map(t=>t.state),['eligible','eligible','boundary','excluded'])
  assert.equal(target(.8,r.cap,r.charges[1]),.8)
  assert.equal(target(.8,r.cap,r.charges[2]),-.066667)
  assert.equal(target(-.9,r.cap,r.charges[2]),-.066667)
  assert.equal(target(1,r.cap,r.charges[3]),null)
  assert.equal(target(1,1,{earlier:0,cost:15,state:'boundary'}),-.20)
})
test('the quota cutoff applies to both arms but references and features use the original order',()=>{
  const r={...path(),probe:path()}
  checkRow(r,job,4)
  const {stats,log,original,quota}=labels([r],24,4)
  assert.deepEqual(stats,{stage:24,maps:1,repeats:4,observed:4,eligible:2,boundary:1,excluded:1,
    beyondAccepted:1,retained:3})
  assert.deepEqual(quota.slice(0,2),original.slice(0,2))
  assert.deepEqual(quota[2].x,original[2].x)
  assert.ok(original[2].y>0&&quota[2].y<0&&log[3].y===null)
  const {arms,gate}=comparison([r],4)
  assert.equal(gate.reason,'insufficient-maps')
  assert.deepEqual(arms.base,{wins:0,used:12,beyond:2})
  assert.deepEqual(arms.base,arms.candidate)
})
test('a cheaper winning branch at exactly the ceiling gets full credit',()=>{
  const row=path()
  row.trials[1].accepted=true
  row.trials[1].after.win=true
  const over=account(row,4)
  assert.equal(over.best.win,true)
  assert.equal(over.index,1)
  assert.equal(over.used,12)
})
test('reject edited costs, stale roots, falsified suffixes, invalid parents or mismatched seats',()=>{
  for(const edit of [
    p=>p.trials[0].cost.actions++,
    p=>p.trace.pop(),
    p=>p.trials[2].suffix[1][2].x++,
    p=>p.trials[3].parent=-1,
    p=>p.trials[2].accepted=false,
    p=>p.trials[0].replayFrom=1,
    p=>p.seat=1,
    p=>p.terrain='other']){
    const row={...path(),probe:structuredClone(path())}
    edit(row.probe)
    assert.throws(()=>checkRow(row,job,4))
  }
})
const env={source:'src',engine:'simulation',config:{budget:4,maps:128,seed:1313}}
const token='a'.repeat(64)
test('training, excluded stage and forward assignments are fixed before the trial',()=>{
  assert.deepEqual(training,[19,20,21,22,23,24])
  assert.equal(forward,26)
  assert.deepEqual(contract(env).training,training)
  assert.equal(options(['--candidate',token]).mode,'status')
  assert.throws(()=>options(['--candidate','../invalid']))
  assert.throws(()=>options(['--candidate',token,'--run','--verify']))
  assert.throws(()=>options(['--candidate',token,'--stage','25']))
  assert.throws(()=>options(['--candidate',token,'--threads','3']))
  assert.throws(()=>design({},null),/not opened/)
})
test('only the official search probes use the shared pool and a separate result path',()=>{
  const fit={dir:join('quota',token),key:token,env,model:{stage:25},maps:{seeds:[]}}
  const opening={pool:{champion:{stage:0},previous:{stage:25},planner:{stage:9}},request:{prior:'x'}}
  const trial=design(fit,opening)
  assert.equal(trial.tasks.length,32)
  assert.equal(trial.pool.planner,opening.pool.planner)
  assert.equal(trial.pool.challenger,fit.model)
  assert.ok(trial.tasks.every(t=>t.job.probe&&t.budget===4&&t.type==='search'&&t.file.startsWith(fit.dir)))
  assert.equal(new Set(trial.tasks.map(t=>t.file)).size,32)
  assert.equal(design(fit,opening).source,trial.source)
  assert.throws(()=>assess(trial,{terrains:[]},[]))
  fit.maps.seeds.push(trial.tasks[0].job.config.seed)
  assert.throws(()=>design(fit,opening))
})

test('the paired result ledger only counts displaced outcomes inside the action ceiling',()=>{
  const probe=path()
  probe.trials[1].suffix=probe.trials[1].suffix.slice(0,3)
  probe.trials[1].after.hash=traceHash(probe.trials[1].suffix)
  probe.trials[1].cost.actions=3
  probe.cost.actions=13
  const db={source:token,tasks:[{job,budget:4}],plan:{parent:token,active:9,budget:4}}
  const maps={terrains:[]}
  const {summary,outcomes}=assess(db,maps,[{...path(),probe}])
  assert.deepEqual(summary.won,[0])
  assert.deepEqual(summary.lost,[])
  assert.equal(summary.changed,1)
  assert.equal(summary.published,false)
  assert.equal(summary.gate.promote,false)
  assert.equal(outcomes[0].candidate.used,outcomes[0].base.used)
  assert.deepEqual(assess(db,maps,[{...probe,probe:path()}]).summary.lost,[0])
  assert.throws(()=>assess(db,{terrains:['x']},[{...path(),probe}]))
})

test('frozen labels, comparisons and model cannot be replaced under the same key',()=>{
  const stages=training.map(stage=>({stage,commit:stage===24?anchor:'old',
    stats:{maps:1,repeats:0,observed:1,eligible:1,boundary:0,excluded:0,beyondAccepted:0,retained:1},
    gate:{maps:1},arms:{base:{wins:0,used:3,beyond:0},candidate:{wins:1,used:4,beyond:0}}}))
  const maps={seeds:training.slice(),terrains:training.map(String)},log=training.map(k=>({k}))
  const control={samples:6},model={samples:6,trees:[1]}
  const plan={protocol:contract(env),stages,stats:totals(stages),model:digest(model),control:digest(control),
    maps:digest(maps),labelHash:digest(log)}
  const key=digest(plan),record={plan,model,control,maps,log}
  assert.equal(validateSeal(key,record,env),key)
  for(const edit of [
    r=>r.model.trees.push(3),
    r=>r.log[0].k++,
    r=>r.control.samples++,
    r=>r.maps.terrains.pop(),
    r=>r.plan.stages[3].arms.base.wins++,
    r=>r.plan.protocol.forward=25]){
    const revised=structuredClone(record)
    edit(revised)
    assert.throws(()=>validateSeal(key,revised,env))
    assert.throws(()=>validateSeal(digest(revised.plan),revised,env))
  }
})
