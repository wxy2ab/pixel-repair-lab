import assert from 'node:assert/strict'
import test from 'node:test'
import {forest,partition} from '../scripts/mistvale-evolution-inlet-portfolio-forest.mjs'
import {predict,decide,start,draft} from '../scripts/mistvale-evolution-inlet-portfolio-policy.mjs'
import {labels,choices} from '../scripts/mistvale-evolution-inlet-portfolio-train.mjs'
import {priority,spend} from '../scripts/mistvale-evolution-inlet-portfolio-budget.mjs'
import {prepare,search,live} from '../scripts/mistvale-evolution-inlet-portfolio-evaluate.mjs'
import {distinct} from '../scripts/mistvale-evolution-inlet-portfolio-fit.mjs'
import {select} from '../scripts/mistvale-evolution-inlet-portfolio-flow.mjs'
import {priorities,charge} from '../scripts/mistvale-evolution-inlet-portfolio-control.mjs'
import {schedules,compare,summarize} from '../scripts/mistvale-evolution-inlet-portfolio-sensitivity.mjs'
import {draft as prior} from '../scripts/mistvale-evolution-inlet-pivot-policy.mjs'

const end=(win,actions,hash='result')=>({win,actions,hash,timeout:false,rounds:11,losses:3})
const base=end(false,6,'base')
const forbid=()=>{throw Error('Unobserved result')}
const fixtures=win=>({base,guild:end(win,2),line:end(!win,8),caravan:end(false,6),foundry:end(false,8)})
const observation=()=>{
  const fields=o=>new Proxy(o,{get:(t,k)=>t[k]??0})
  return {i:23,seat:0,rule:'leaders',race:2,invest:fields({round:1,players:3}),
    enlist:{x:fields({round:5,players:3}),stats:fields({})},
    offers:{guild:{metrics:fields({})},line:{metrics:fields({})}}}
}
const leaf=(width,y)=>({width,outputs:y.length,trees:[{y}]})
test('Tree splitting, estimation, and retrospective folds keep maps intact',()=>{
  const groups=Array.from({length:12},(_,i)=>[0,1,2].map(j=>({i,w:1,v:[i,j],y:[+(i>5)]})))
  const [a,b]=partition(groups,n=>n>>1)
  assert.equal(a.length,18)
  assert.ok(b.every(t=>a.every(u=>t.i!==u.i)))
  assert.throws(()=>distinct([{i:1,terrain:'a'}],[{i:2,terrain:'a'}]))
  assert.throws(()=>distinct([{i:1,terrain:'a'}],[{i:1,terrain:'b'}]))
  const run=()=>forest(groups.flat(),{min:2,strength:1,trees:12})
  const model=run()
  assert.deepEqual(model,run())
  assert.ok(predict(model,[3,1])[0]<predict(model,[10,1])[0])
  assert.throws(()=>predict(model,[3]))
})
test('Joint coverage and cost use actual complementary wins and first-hit stopping',()=>{
  const a=labels(fixtures(true)),b=labels(fixtures(false)),avg=a.map((v,j)=>(v+b[j])/2)
  const at=(a,b)=>choices(avg,'joint').find(p=>p.a===a&&p.b===b)
  const plan=at('guild','line')
  assert.deepEqual([plan.first,plan.second,plan.both,plan.openingCost,plan.commands],[.5,.5,1,2,6])
  assert.equal(at('line','guild').commands,9)
  assert.equal(priority(plan,true),.5/4)
})
test('Opening choice cannot read turn five or any completed results',()=>{
  const {invest,rule,race}=observation(),width=start(rule,race,invest).length
  const t={invest,rule,race,get enlist(){return forbid()},get offers(){return forbid()},get results(){return forbid()}}
  assert.equal(decide({early:leaf(width,[1,.9]),margin:.1},t),'caravan')
  assert.throws(()=>start(rule,race,{...invest,round:5}))
  const u=observation(),n=draft(rule,race,invest,u.enlist,u.offers).length
  const m={late:leaf(n,[.8,.65]),margin:.1}
  u.offers.guild.metrics.failed=1
  assert.equal(decide(m,u),'line')
  u.offers.line.metrics.failed=1
  assert.equal(decide(m,u),'base')
  assert.equal(decide(m,{invest,rule,race}),'base')
})
test('Offline plans only see baseline cost and original purchases',()=>{
  const t=observation(),{rule,race,invest,enlist,offers}=t
  t.results=new Proxy({base},{get:(o,k)=>k==='base'?base:forbid()})
  t.paid={heroes:[],units:[],town:[]}
  const width=draft(rule,race,invest,enlist,offers).length
  const old={miss:Array.from({length:4},()=>Array(prior(rule,race,invest,enlist).length).fill(0))}
  const heads={old,live:{both:{},draft:{}},search:{rescue:leaf(width+15,labels(fixtures(false)))}}
  const plan=prepare(t,heads)
  assert.deepEqual(plan.plans.previous,{a:'guild',b:'caravan'})
  assert.deepEqual(Object.keys(plan.plans).sort(),[...search].sort())
  const p=priorities(t,heads)
  assert.deepEqual([p.old.a,p.old.b,p.next.a,p.next.b],['guild','caravan','guild','line'])
})
const job={i:1,seat:0,base,plan:{a:'guild',b:'line',first:.2,both:.6,openingCost:2,commands:5}}
test('No lookup of a retry after success, no credit or hash on an unfinished game',()=>{
  const run=n=>spend([job],n,false,(_,k)=>k==='guild'?end(true,3):forbid())
  assert.deepEqual(run(2).events,[{i:1,seat:0,k:'guild',charge:2,second:false,cut:true}])
  assert.equal(run(2).stats.two,0)
  assert.equal(run(4).stats.spent,3)
  assert.equal(run(4).stats.two,1)
  assert.deepEqual(run(0).events,[])
})
test('A faster victory with higher losses does not stop polishing',()=>{
  const t={...job,base:end(true,5,'orig')}
  const run=spend([t],10,false,(_,k)=>({...end(true,5,k),rounds:10,losses:k==='guild'?4:3}))
  assert.deepEqual(run.events.map(e=>e.hit),[false,true])
  assert.deepEqual([run.stats.one,run.stats.two],[0,1])
})
test('Queue pays every opening first. Different priorities change who gets a retry',()=>{
  const picks=[1,2].map(i=>{
    const old={...job.plan,both:.2+i*.1}
    return {i,seat:0,base,old,next:old}
  })
  const {reports,traces}=charge(picks,picks.map(t=>({results:{guild:end(false,1),line:end(t.i===2,2)}})),'rescue',2)
  assert.deepEqual(traces.reorder.map(t=>[t.i,t.second]),[[2,false],[1,false],[2,true]])
  assert.deepEqual([reports.previous.spent,reports.reorder.spent,reports.reorder.two],[4,4,1])
  assert.equal(compare(traces).reorder.gained[0].i,2)
  assert.equal(summarize([reports]).reorder.gains,1)
})
test('Paired resampling preserves all seats of each map and player strata',()=>{
  const ts=[2,3,2,4].flatMap((players,i)=>Array.from({length:players},(_,seat)=>({i,seat,invest:{players}})))
  const a=schedules(ts,812,20)
  assert.deepEqual(a,schedules(ts,812,20))
  assert.equal(a.rotates.length,4)
  for(const indices of [...a.rotates,...a.bootstrap]){
    assert.equal(indices.length,ts.length)
    const rows=indices.map(j=>ts[j])
    for(let j=0;j<rows.length;j++)if(rows[j].seat===0){
      const n=rows[j].invest.players
      assert.deepEqual(rows.slice(j,j+n),ts.filter(t=>t.i===rows[j].i))
    }
  }
})
test('Selector requires repeated gains, rejects extra timeouts and reverts after three stale blocks',()=>{
  const page=d=>{
    const methods=Object.fromEntries(search.map(k=>[k,{equal:{one:0,two:0,timeouts:0,repeats:0}}]))
    const scores=Object.fromEntries(live.map(k=>[k,{net:k==='both'?10:0,variance:0,
      wins:k==='both'?12:10,timeouts:k==='both'?1:0}]))
    const a={previous:{two:2},alternate:{two:2+d},reorder:{two:2}}
    return {report:{results:{live:scores,polish:methods,rescue:methods}},budget:{stats:{rescue:a,polish:a}}}
  }
  const good=[page(2),page(2)]
  assert.equal(select(good.slice(1)).polish,'previous')
  assert.equal(select(good).polish,'alternate')
  assert.equal(select(good).live,'base')
  const after=select([...good,page(0),page(0),page(0)])
  assert.equal(after.rescue,'previous')
  assert.ok(after.diagnosis.includes('rescue:stalled'))
})
