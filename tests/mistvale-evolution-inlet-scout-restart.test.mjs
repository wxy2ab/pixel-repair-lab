import assert from 'node:assert/strict'
import test from 'node:test'
import {digest} from '../scripts/mistvale-evolution-inlet-purse-data.mjs'
import {names} from '../scripts/mistvale-evolution-inlet-scout-live.mjs'
import {
  prefix,checkOrigin,decisionsFor,checkObservations,checkArm,integrity
} from '../scripts/mistvale-evolution-inlet-scout-integrity.mjs'

const m={players:2,i:9,terrain:'plains',seats:[0,1]}
const eq=assert.deepEqual
const terminal=win=>({win,actions:100,rounds:5,losses:0})
const frames=()=>[0,1].map(()=>({v:null,opening:null,late:null}))

test('a restart accepts a contiguous SEARCH prefix only and never reads the open suffix',()=>{
  const plan={split:'search',revision:'example'}
  const first={k:0,j:54,chain:digest(plan)},second={k:1,j:18,chain:digest(first)}
  const store={plan,'closed-0':first,'closed-1':second}
  const read=(_,key)=>{assert.ok(key in store,'read outside closed prefix');return store[key]}
  const run=()=>prefix({root:'example'},2,read)
  eq(run().chain,digest(second))
  eq(run().records.map(s=>s.j),[54,18])
  first.j=18
  assert.throws(run,/broken chain/)
  first.j=54
  plan.split='dev'
  assert.throws(run)
  plan.split='search'
  delete store['closed-1']
  assert.throws(run,/outside closed prefix/)
})
test('the baseline winner used for search must match both source digest and actual terminal',()=>{
  const rows=m.seats.map(seat=>({seat,i:m.i,terrain:m.terrain,baseline:'reference',b:terminal(seat===0)}))
  const src={rows:digest(rows)}
  const verify=()=>checkOrigin(m,src,rows,'reference',seat=>terminal(seat===0))
  verify()
  rows[0].b.win=false
  assert.throws(verify,/Original rows/)
  src.rows=digest(rows)
  assert.throws(verify)
  rows[0].b.win=true
  rows.reverse()
  src.rows=digest(rows)
  assert.throws(verify)
})
test('changing the known baseline can reprioritize offline search but cannot affect live choices',()=>{
  const past=Array.from({length:3},(_,i)=>({
    i,n:2,b:terminal(false),...frames()[0],seeded:'base',fixed:'base',learned:'base',rank:names,
    arms:Object.fromEntries(names.map(name=>[name,{y:terminal(name==='v5')}]))
  }))
  const run=win=>decisionsFor(past,m,frames(),m.seats.map(()=>({
    b:terminal(win),get arms(){throw Error('Read current arm')},get selected(){throw Error('Read current live outcome')}
  })))
  const a=run(true),b=run(false)
  eq(a.model,b.model)
  eq(a.modelRetry,b.modelRetry)
  assert.notEqual(a.choices[0].rank[0],b.choices[0].rank[0])
  const live=x=>x.choices.map(({rank,adaptive,...decisions})=>decisions)
  eq(live(a),live(b))
  const views=frames()
  views[0].b=terminal(false)
  assert.throws(()=>decisionsFor(past,m,views,[]))
})
test('pilot evidence binds each public observation to its own first action and forbids hindsight',()=>{
  const opening={round:4},late={round:5},v=[1]
  const policy={expert:'base'},choice={first:'wait',selected:'base'}
  const one={data:{trace:[[1,4,{}],[0,4,{}],[0,4,{}],[1,5,{}],[0,5,{}]]},
    observations:[{offset:1,value:{round:4,k:'wait',s:opening,v}},{offset:4,value:{round:5,k:'base',s:late,v}}]}
  const check=()=>checkObservations(m,0,{opening,late,v},policy,choice,one)
  check()
  one.observations[0].offset=2
  assert.throws(check)
  one.observations[0].offset=1
  one.observations.pop()
  assert.throws(check)
  const early={expert:'seeded'},picked={first:'marksman',selected:'marksman'}
  one.observations[0].value.k='marksman'
  const committed=()=>checkObservations({...m,players:3},0,{opening,late,v},early,picked,one)
  committed()
  one.observations.push({offset:4,value:{round:5,k:'base',s:late,v}})
  assert.throws(committed)
})
test('commands must match the chosen role, round window and baseline prefix',()=>{
  const move={kind:'move'},attack={kind:'attack'}
  const base={combat:12,trace:[[0,3,move],[0,4,move]]}
  const data={combat:12,trace:[[0,3,move],[0,4,attack]]}
  const event={index:0,offset:1,why:'strike',round:4,action:attack}
  const q={link:'link',one:{data,orders:[[event],[]],observations:[]}}
  const check=()=>checkArm(q,0,'v0',base,()=>terminal(true))
  eq(check().shots,[event])
  event.index=1
  assert.throws(check)
  event.index=0
  data.trace[0]=[1,3,move]
  assert.throws(check)
  data.trace[0]=base.trace[0]
  event.round=data.trace[1][1]=6
  assert.throws(check)
})
test('partial pilot pages and out-of-range prefixes fail before loading any archive',async()=>{
  for(const n of [0,71,72.5,361,NaN])await assert.rejects(integrity(n),/sealed SEARCH prefix/)
})
