import assert from 'node:assert/strict'
import {test} from 'node:test'
import {detached,decompose,compare} from '../scripts/mistvale-evolution-compass-river.mjs'
import {partition,supports,choose,accepts,materialize} from '../scripts/mistvale-evolution-compass-river-transfer.mjs'
import {runtime} from '../scripts/mistvale-evolution-runtime.mjs'
import {limitOpening} from '../scripts/mistvale-evolution-compass-river-once.mjs'
import {components,allocate,assess,verifyGame} from '../scripts/mistvale-evolution-compass-river-check.mjs'
import {traceHash} from '../scripts/mistvale-evolution-rescue.mjs'

const base={schema:1,stage:0,heads:{}}
const heads={opening:{trees:[.25],margin:.03}}
const program={split:'sides',cut:3,left:null,right:{mentor:0,hires:9,hall:2,industry:1,speed:14,draft:0,sale:22,limit:12}}
test('Stage programs already written through an alias cannot be counted as pure heads',()=>{
  const clean={schema:1,stage:26,heads}
  const joint={...clean,program},snapshot=structuredClone(joint)
  const arms=decompose(base,{model:joint,program},joint)
  assert.deepEqual(arms.learned,clean)
  assert.deepEqual(arms.program,{...base,program})
  assert.notDeepEqual(arms.learned,arms.joint)
  assert.deepEqual(joint,snapshot)
  assert.deepEqual(decompose(base,{model:clean,program},joint),arms)
  assert.throws(()=>detached(base,{model:{...joint,program:{limit:10}},program}))
})
test('Recover the original parent program even when the new program overwrote it',()=>{
  const incumbent={...base,program:{limit:18}}
  const observed={schema:1,stage:26,heads,program}
  const clean=detached(incumbent,{model:observed,program})
  assert.deepEqual(clean.program,incumbent.program)
  clean.program.limit=1
  assert.equal(incumbent.program.limit,18)
  assert.equal(observed.program,program)
})
test('Seat-aligned comparison preserves neutral trace edits, timeouts and both signs',()=>{
  const output=(win,hash,timeout=false)=>({win,hash,timeout})
  const rows=[[false,true],[true,false],[false,false]].map(([a,b],i)=>({
    outcomes:{base:output(a,1),trial:output(b,2,i===2)}}))
  assert.deepEqual(compare(rows,'trial'),{n:3,wins:1,base:1,gain:1,loss:1,net:0,changed:3,timeouts:1})
})
const item=(win,hash)=>({win,hash,timeout:false,score:win?.8:-.85,attacks:8,turns:3})
const samples=()=>Array.from({length:72},(_,i)=>({rival:i%2?'champion':'v1312',
  config:{sides:i%3+2,seed:i+1},context:{sides:i%3+2,city:0,trade:0,actions:0,eliminate:0},
  base:item(false,'a'),candidate:item(!(i%2),'b')}))
test('Assignment uses training seeds only and cannot depend on outcomes or input order within stratum',()=>{
  const rows=samples()
  const a=partition(rows),b=partition(rows.map(({rival,config})=>({rival,config})))
  assert.deepEqual(a,b)
  assert.equal(new Set(a.values()).size,4)
  assert.throws(()=>partition([...rows,rows[0]]))
  assert.throws(()=>partition([{rival:'champion',config:{seed:0x80000000,sides:2}}]))
})
test('Reject apparent gains entirely against a legacy opponent',()=>{
  const data=samples()
  assert.equal(supports(data),false)
  assert.equal(choose(data),null)
  for(const t of data)t.candidate=item(true,'new')
  assert.equal(supports(data),true)
})
test('A chosen economic rule is an ordinary public program tree with a null fallback',()=>{
  const M=runtime(),rule={split:'sides',cut:3,low:false},policy=materialize(rule,program.right)
  for(const sides of [2,3,4]){
    assert.equal(accepts(rule,{sides}),sides===4)
    assert.equal(M.evolutionProgram(policy,{sides}),sides===4?program.right:null)
  }
  assert.equal(materialize(null,program),null)
})
test('One change means one non-default opening across all turns of this game only',()=>{
  const choose=limitOpening(),other=limitOpening()
  assert.equal(choose('opening',[],0),0)
  assert.equal(choose('strategy',[],2),2)
  assert.equal(choose('opening',[],3),3)
  assert.equal(choose('opening',[],2),0)
  assert.equal(choose('strategy',[],1),1)
  assert.equal(other('opening',[],2),2)
})
test('A selected patch was submitted without the fitted head and may itself become the champion',()=>{
  const fit={model:{...base,heads,stage:25},program:null}
  const experiment={selected:true,patch:{scout:{radius:10}}}
  const summary={stage:25,experiment,programAccepted:false}
  const previous={...base,...experiment.patch,stage:25}
  const args={parent:base,fit,summary,previous,champion:previous}
  const {kind,weights}=components(args)
  assert.equal(kind,'experiment')
  assert.deepEqual(weights.parent,base)
  assert.deepEqual(weights.learned,fit.model)
  assert.deepEqual(weights.submitted,previous)
  assert.deepEqual(weights.joint,{...fit.model,...experiment.patch})
  const allocation=allocate(weights,4)
  assert.deepEqual(allocation.arms,['parent','learned','joint'])
  assert.deepEqual(allocation.aliases,{program:'base',submitted:'base'})
  assert.throws(()=>components({...args,previous:fit.model}))
})
test('The execution plan uses only public immutable side counts to collapse inactive programs',()=>{
  const previous={...base,stage:26,heads,program}
  const {weights}=components({parent:base,fit:{model:previous,program},champion:base,
    summary:{stage:26,programAccepted:true},previous})
  const copy=structuredClone(weights)
  assert.deepEqual(allocate(weights,3),{arms:['learned'],
    aliases:{parent:'base',program:'base',joint:'learned',submitted:'learned'}})
  assert.deepEqual(allocate(weights,4),{arms:['learned','program','joint'],
    aliases:{parent:'base',submitted:'joint'}})
  assert.deepEqual(weights,copy)
})
test('A non-admitted module is excluded by default, even with embedded strategyLimit',()=>{
  const previous={...base,stage:27,heads,strategyLimit:1}
  const summary={stage:27,programAccepted:false,experiment:{selected:false,patch:{scout:{radius:10}}}}
  const args={parent:base,champion:base,fit:{model:previous,program:null},summary,previous}
  assert.deepEqual(allocate(components(args).weights,2).arms,['learned'])
  assert.deepEqual(allocate(components({...args,addon:'experiment'}).weights,2).arms,['learned','program','joint'])
  assert.throws(()=>components({...args,addon:'program'}))
})
test('Interactions are measured against both individual components on distinct maps',()=>{
  const rows=Array.from({length:20},(_,i)=>{
    const no=item(false,'old'),yes=item(true,'new')
    return {terrain:String(i),seed:i+1,seat:0,outcomes:{
      base:no,parent:no,learned:yes,program:yes,submitted:no,joint:no}}
  })
  const report=assess(rows,'program')
  assert.equal(report.addHead.net,-20)
  assert.equal(report.interaction,-40)
  assert.equal(report.disposition,'keep-separate')
  for(const r of rows)Object.assign(r.outcomes,{learned:r.outcomes.base,program:r.outcomes.base,joint:r.outcomes.learned})
  assert.equal(assess(rows,'program').disposition,'replicate-together')
  assert.throws(()=>assess([...rows,rows[0]],'program'))
})
test('The new worker verifies terrain, seat, trace and terminal winner before a pairing',()=>{
  const job={i:9,config:{seed:123},rival:'champion',seat:0}
  const trace=[[0,1,{kind:'end'}]]
  const row={...job,seed:123,terrain:'t',outcome:{winner:0,win:true,timeout:false,hash:traceHash(trace)},
    result:{winner:0,reason:'victory',commands:[1,0]},trace}
  assert.equal(verifyGame(row,job,'t'),row.outcome)
  assert.throws(()=>verifyGame(row,job,'other'))
  assert.throws(()=>verifyGame(row,{...job,seat:1},'t'))
  assert.throws(()=>verifyGame({...row,trace:[]},job,'t'))
  assert.throws(()=>verifyGame({...row,result:{...row.result,winner:1}},job,'t'))
})
