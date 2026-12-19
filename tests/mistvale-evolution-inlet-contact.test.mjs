import test from 'node:test'
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {get,digest} from '../scripts/mistvale-evolution-inlet-purse-data.mjs'
import {arms} from '../scripts/mistvale-evolution-inlet-contact-policy.mjs'
import {choose,empty,update,retry,strict,terms} from '../scripts/mistvale-evolution-inlet-contact-model.mjs'
import {deck,reuse,root as source} from '../scripts/mistvale-evolution-inlet-contact-series.mjs'
import {adapt,forecast,decide,report,root as learned} from '../scripts/mistvale-evolution-inlet-contact-learn.mjs'
import {burst} from '../scripts/mistvale-evolution-inlet-burst-safety.mjs'
import {record} from '../scripts/mistvale-evolution-inlet-burst-matches.mjs'
import {admission,freeze,lag,root as forward} from '../scripts/mistvale-evolution-inlet-contact-forward.mjs'

const x={players:2,early:0,flags:'111',exposure:0,own:10,visible:8,fronts:1,
  screen:1,healer:0,ranged:5,ready:2,boost:1,actions:1,order:4,
  leader:.9,counter:1,fog:'off',threat:1,ratio:1.3}
const end=(hash,win,rounds=24,losses=5)=>({hash,win,timeout:false,rounds,losses,actions:101})
const row=(i,seat)=>({i,seat,contact:{x},results:{base:end('a',false),focus:end('b',true),paired:end('c',false),early:end('b',true)}})
const panel=i=>[row(i,0),row(i,1)]

test('contact order covers every eligible training seat except the discovery terrain',()=>{
  const p=deck()
  assert.deepEqual(p,get(source,'plan'))
  assert.equal(p.jobs.length,323)
  assert.equal(p.jobs.reduce((s,t)=>s+t.map.players,0),969)
  assert.equal(new Set(p.jobs.map(t=>t.map.terrain)).size,p.jobs.length)
  assert.ok(p.jobs.every(t=>t.map.i!==6661&&t.map.config.seed<0x80000000))
})
test('early intervention aliases focus only when the opening exception expired',()=>{
  const a={offset:11,action:{id:4,kind:'move'}}
  assert.equal(reuse('early',{}),'base')
  assert.equal(reuse('early',{early:a,focus:{...a}}),'focus')
  assert.equal(reuse('early',{early:a,focus:{...a,offset:21}}),undefined)
  assert.throws(()=>reuse('early',{early:a,focus:{...a,action:{kind:'end'}}}))
})
test('no single missing seat, out-of-order row or unexplained change can train',()=>{
  assert.throws(()=>update(empty(),[row(0,0)]))
  assert.throws(()=>update(empty(),[row(0,1),row(0,0)]))
  assert.throws(()=>update(empty(),[row(0,0),row(1,1)]))
  const t=panel(0)
  t[0].contact=null
  assert.throws(()=>update(empty(),t),/Unexpected change/)
})
test('live choice uses public contact only, offline search can condition on an old win',()=>{
  const m=empty()
  assert.equal(choose(m,x),'base')
  for(let i=0;i<4;i++)update(m,panel(i))
  assert.equal(choose(m,x),'focus')
  assert.equal(retry(m,x,false,1),'focus')
  assert.deepEqual(terms({...x,seat:0,seed:1234,win:true,terrain:'foo'}),terms(x))
  const prior={head:'balanced',recent:m,long:m}
  const a=row(7,0),b=structuredClone(a)
  b.results.base.win=true
  assert.deepEqual(decide(prior,a,1).routes,decide(prior,b,1).routes)
  assert.equal(forecast(prior,null).live,'base')
  assert.equal(retry(m,x,true,1),'paired')
  assert.equal(strict(end('a',true),end('b',true,23,6)),false)
  assert.equal(strict(end('a',true),end('b',true,23,5)),true)
})
test('downgrade is based on actual prospective outcomes and can recover with a short model',()=>{
  const lose=end('a',false),win=end('b',true)
  const history=Array.from({length:8},()=>({trainOnly:false,decisions:[{live:{
    base:win,balanced:lose,bold:lose,recent:lose,cautious:lose}}]}))
  assert.equal(adapt(history).head,'base')
  assert.equal(adapt(history.map(t=>({...t,trainOnly:true}))).state,'learning')
  for(const t of history)Object.assign(t.decisions[0].live,{base:lose,recent:win})
  assert.equal(adapt(history).head,'recent')
})
test('both wins and losses count, repeated search paths still consume a full budget',()=>{
  const q=empty(),model={head:'balanced',long:q,recent:q}
  const rows=panel(1)
  rows[1].results.base.win=true
  rows[1].results.focus.win=false
  const t=report([{decisions:rows.map((r,j)=>decide(model,r,j))}])
  assert.equal(t.live.focus.gain,1)
  assert.equal(t.live.focus.lost,1)
  assert.ok(Object.values(t.search).every(a=>a.games===4&&a.commands===404))
})
test('archived per-unit refill estimate misses a paired threat, and later death alone earns no win',()=>{
  const h={wave:[{need:2,raw:25},{need:2,raw:26}],refills:3,guards:0}
  assert.equal(burst(h,55),false)
  h.wave.push({need:1,raw:15})
  assert.equal(burst(h,55),true)
  h.guards=2
  assert.equal(burst(h,55),false)
  const stats={}
  record({results:{base:{...end('b',false),early:true},watch:{...end('a',false),early:true}}},stats)
  assert.equal(stats.watch.saved+stats.watch.gained,0)
})
test('frozen predictions agree with training data for first four panels including no-contact games',()=>{
  const model=empty()
  for(let j=0;j<4;j++){
    const dir=join(learned,'step-'+j),ready=get(dir,'ready'),snapshot=get(dir,'model')
    const stamp=get(source,'map-'+(j+1)),rows=get(join(source,String(stamp.i)),'rows')
    const closed=get(dir,'closed')
    assert.equal(ready.model,digest(snapshot))
    assert.deepEqual(snapshot.long,model)
    assert.equal(closed.mark,digest(ready))
    const decisions=rows.map((r,k)=>decide(snapshot,r,model.seats+k))
    assert.deepEqual(decisions,closed.decisions)
    update(model,rows)
  }
})

test('ahead-of-time snapshots remain immutable and do not absorb the in-flight maps',()=>{
  const jobs=Array.from({length:5},(_,i)=>({map:{i}}))
  const long=update(empty(),panel(0))
  const past=[{i:0,trainOnly:true}]
  const snap=freeze(jobs,lag,past,[panel(0)],long)
  update(long,panel(1))
  assert.equal(snap.long.maps,1)
  assert.equal(snap.recent.maps,1)
  assert.throws(()=>freeze(jobs,lag,past,[panel(0)],long))
  assert.throws(()=>freeze(jobs,lag+1,past,[panel(0)],snap.long))
})
test('restart preserves the original start boundary rather than silently reclassifying a game',()=>{
  const jobs=get(source,'plan').jobs
  assert.equal(admission(source,jobs[0],null),true)
  assert.equal(admission(source,jobs[0],{trainOnly:false}),false)
  for(let j=0;j<8;j++){
    const d=join(forward,'step-'+j)
    const t=get(d,'ready')
    assert.equal(t.learned,Math.max(0,j+1-lag))
    assert.equal(t.model,digest(get(d,'model')))
    assert.equal(t.job,digest(jobs[j]))
    assert.equal(t.trainOnly,j<6)
  }
})
