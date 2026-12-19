import test from 'node:test'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFileSync} from 'node:fs'
import {open} from '../scripts/mistvale-v138-ffa.mjs'
import {schedule,empty} from '../scripts/mistvale-v13-auto-search.mjs'
import {search,selectProbes,learnRedundancy} from '../scripts/mistvale-evolution-search.mjs'
import {examples} from '../scripts/mistvale-evolution-fit.mjs'
import {match} from '../scripts/mistvale-evolution-jobs.mjs'

const jobs=stage=>schedule({maps:128,seed:1313},stage,'search')
test('Search probes cover all seat rotations and the constrained maps at their actual frequency',()=>{
  for(let stage=2;stage<=9;stage++){
    const rows=jobs(stage),chosen=selectProbes(rows,stage)
    assert.deepEqual(chosen,selectProbes(rows.toReversed(),stage))
    assert.equal(chosen.size,32)
    const selected=rows.filter(t=>chosen.has(t.i))
    assert.equal(selected.filter(t=>t.i%8===7).length,4)
    assert.equal(new Set(selected.map(t=>[t.config.sides,t.seat].join('/'))).size,9)
    for(const n of [0,1,2,5,15,70])assert.equal(selectProbes(rows.slice(0,n),stage).size,Math.ceil(n/4))
  }
})

test('Duplicate probes do not inflate confidence in predicted no-op strategies',()=>{
  const rows=Array.from({length:18},(_,seed)=>{
    const t={config:{seed},seat:0,root:{hash:'x'},trials:[
      {kind:'strategy',parent:-1,at:1,prefix:'p',a:{name:'guard'},b:{name:'levy'},
        choice:1,after:{hash:seed<15?'x':'y'}},
      {kind:'opening',parent:-1,at:2,prefix:'q',a:{name:'a'},b:{name:'b'},choice:1,after:{hash:'x'}}
    ]}
    return {...t,probe:t}
  })
  const rates=learnRedundancy([rows.slice(0,6),rows.slice(6)])
  assert.deepEqual(rates,{'guard/levy':.5714286})
  assert.deepEqual(learnRedundancy(rows.map(t=>t.probe)),rates)
})

function hash(trace){
  const digest=createHash('sha256')
  for(const entry of trace)digest.update(JSON.stringify(entry)+'\n')
  return digest.digest('hex')
}
function work(trace){
  return {actions:trace.length,turns:new Set(trace.map(([k,r])=>[k,r].join('/'))).size,
    rounds:new Set(trace.map(([,r])=>r)).size}
}
function replay(config,trace,outcome){
  const game=open(config)
  try{
    for(const [seat,round,order] of trace){
      assert.equal(game.side,seat)
      assert.equal(game.s.round,round)
      game.act(order)
    }
    const result=game.result()
    for(const key of ['reason','winner','hp','losses','rounds'])assert.deepEqual(result[key],outcome[key])
    assert.equal(hash(trace),outcome.hash)
  }finally{game.dispose()}
}
function audit(t){
  replay(t.config,t.trace,t.root)
  assert.deepEqual(t.rootCost,work(t.trace))
  const logs=[]
  for(const r of t.trials){
    const prefix=(logs[r.parent]??t.trace).slice(0,r.offset)
    assert.equal(hash(prefix),r.prefix)
    const trace=prefix.concat(r.suffix)
    replay(t.config,trace,r.after)
    assert.deepEqual(r.cost,work(trace.slice(r.replayFrom)))
    logs.push(trace)
  }
  assert.equal(t.cost.branches,t.trials.length)
  for(const key of ['actions','turns','rounds'])
    assert.equal(t.cost[key],t.trials.reduce((n,r)=>n+r.cost[key],0))
  const own=log=>log.filter(([k])=>k===t.seat).map(a=>a.slice(1))
  assert.deepEqual(t.original,own(t.trace))
  assert.deepEqual(t.revised,t.best===-1?null:own(logs[t.best]))
}

test('Every branch replays from its real prefix with equal trial budgets and a natural training label',()=>{
  // A small archived training match has both a repeated edit and a rewind
  // to a different, earlier decision after a successful first intervention.
  const previous=JSON.parse(readFileSync(new URL(
    '../training/mistvale/q-v13-auto/main/stage-000001/model.json',import.meta.url),'utf8'))
  const challenger={profile:'diverse',stage:2,trees:[['kind_strategy',.5,0,1]],explore:0,curiosity:0}
  const t=search({...jobs(2)[8],probe:true},{champion:empty(),previous,challenger},4)
  assert.deepEqual(t.root,t.probe.root)
  assert.equal(t.root.hash,'c907a9d82f03212a8b33d63838c139dbfc5b15fc9db0b5407763a514025c4f0a')
  assert.deepEqual(t.trace,t.probe.trace)
  assert.equal(t.cost.branches,4)
  assert.equal(t.cost.branches,t.probe.cost.branches)
  assert.equal(t.probe.trials[0].kind,'strategy')
  assert.deepEqual(t.trials.map(r=>r.at),[6,6,3,0])
  const [first,repeat,earlier]=t.trials
  assert.equal(first.accepted,true)
  assert.equal(repeat.parent,0)
  assert.deepEqual(repeat.b,first.a)
  assert.deepEqual(repeat.natural,first.b)
  assert.deepEqual(repeat.default,first.b)
  assert.equal(repeat.naturalIndex,0)
  assert.equal(repeat.gain,0)
  assert.equal(repeat.effect,first.gain)
  assert.equal(earlier.parent,0)
  assert.deepEqual(earlier.baseline,t.root)
  assert.notEqual(earlier.effect,earlier.gain)
  // Validate the serialized artifact, including all opponents' orders.
  const record=JSON.parse(JSON.stringify(t))
  const samples=examples([record,record.probe])
  assert.equal(samples[1].gain,repeat.effect)
  assert.equal(samples[2].gain,earlier.effect)
  audit(record)
  audit(record.probe)
})

test('A promoted player with a long program keeps the same fogged root and the original option zero',()=>{
  const job={...jobs(1)[0],probe:true}
  Object.assign(job.config,{fog:'all',limit:6})
  const program={mentor:1,hires:14,hall:2,industry:0,speed:8,draft:0,sale:12,limit:24}
  const champion={...empty(),program,heads:{strategy:{trees:[['achoice_reserve',.5,1,-1]],margin:0}}}
  const pool={champion,previous:empty(),planner:{profile:'focused',stage:1},
    challenger:{profile:'diverse',stage:2}}
  const row=search(job,pool,1)
  const normal=match(job,pool,champion)
  assert.deepEqual(row.root,normal.outcome)
  assert.deepEqual(row.trace,normal.trace)
  const r=row.trials[0]
  assert.notEqual(r.naturalIndex,0)
  assert.notEqual(r.default.name,r.natural.name)
  const [sample]=examples([row,row.probe])
  assert.deepEqual(sample.b,r.natural.x)
  assert.deepEqual(sample.original,r.default.x)
  assert.doesNotMatch(JSON.stringify(sample.b),/"(seed|rng|winner|score|timeout)":/)
})

test('An exhausted decision set costs neither searcher a phantom branch',()=>{
  const job={...jobs(1)[0],probe:true}
  Object.assign(job.config,{fog:'all',limit:1})
  const t=search(job,{champion:empty(),previous:empty(),challenger:{profile:'focused',stage:1}},3)
  assert.equal(t.cost.branches,0)
  assert.equal(t.probe.cost.branches,0)
  assert.equal(t.best,-1)
  audit(t)
})
