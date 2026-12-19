import {test} from 'node:test'
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {setPriority,constants} from 'node:os'
import {root,inputs,fixture,reference,runPaid} from '../scripts/mistvale-evolution-inlet-shoal-probe.mjs'
import {get,digest} from '../scripts/mistvale-evolution-inlet-purse-data.mjs'
import {native} from '../scripts/mistvale-evolution-toll-eval-control.mjs'
import {installKnownForts} from '../scripts/mistvale-evolution-known-forts.mjs'
import {protectedView} from '../scripts/mistvale-evolution-inlet-sight.mjs'
import {traceHash} from '../scripts/mistvale-evolution-rescue.mjs'
import {meter} from '../scripts/mistvale-evolution-inlet-shoal-meter.mjs'
import {terminal} from '../scripts/mistvale-evolution-fork-play.mjs'
import {improves} from '../scripts/mistvale-evolution-inlet-shoal-policy.mjs'
setPriority(0,constants.priority.PRIORITY_BELOW_NORMAL)
const eq=assert.deepEqual
test('Paid native decisions, interruption points, charges and terminal facts match the archived controls',()=>{
  const {plan}=inputs(),seal=get(root,'summary')
  eq(digest(seal),'de66723f1313ef834cf3f370a51b8851a216056bae9079812a653e8a7bc5fb27')
  eq([seal.key,get(root,'plan')],[digest(plan),plan])
  const reasons=[]
  for(const [j,[i,s]] of plan.sample.entries()){
    const {base,read}=fixture(i,s),dir=join(root,i+'-'+s),r=get(dir,'checked')
    eq([digest(r),r.base],[seal.rows[j],base.link])
    const {b}=reference(base.one.data,s)
    let spent=0,hit=null
    for(const [k,detail] of r.details.entries()){
      const {arm,reason,paid}=detail,t=get(dir,arm),src=read(arm),{data}=t.one
      eq([digest(t),src.link],[detail.record,detail.link])
      eq([paid,t.paid,data.hash,t.available],[data.trace.length,paid,traceHash(data.trace),2*b.actions-spent])
      eq(data.trace,src.one.data.trace.slice(0,paid))
      eq(r.call.log[k],{k:arm,reason,paid})
      const measure=meter(),points=[]
      for(const [j,[seat,round,a]] of data.trace.entries()){
        if(seat!==s)continue
        const p=measure(j+1,round,a)
        if(p&&j+1<src.one.data.trace.length)points.push(p)
      }
      eq(points,t.points)
      if(reason==='hit'||reason==='miss'){
        eq(data,src.one.data)
        eq(improves(b,terminal(data,s)),reason==='hit')
        if(reason==='hit')hit=arm
      }else{
        assert.ok(!Object.hasOwn(data,'result'))
        if(reason==='cap')eq(paid,t.available)
        else{
          eq(points.at(-1).spent,paid)
          eq([data.trace.at(-1)[0],data.trace.at(-1)[2].kind],[s,'end'])
        }
      }
      reasons.push(reason)
      spent+=paid
    }
    eq([r.call.spent,r.call.hit],[spent,hit])
    assert.ok(spent<=2*b.actions)
  }
  eq(reasons,['switch','hit','miss','switch','cap','late','cap','hit','hit'])
})
test('Hard cutoff on opponent command, simultaneous gate/budget and exact terminal payment',()=>{
  const {map,seat,config,read}=fixture(7515,1),runs=[]
  const M=native(),undo=installKnownForts(M),mask=protectedView(M)
  try{
    const run=runPaid(M,mask,map,seat,config,t=>runs.push(t))
    eq(run('line',1,()=>assert.fail()),{paid:1})
    eq(runs[0].one.data.trace[0][0],0)
    let calls=0
    eq(run('line',57,p=>{calls++;eq(p.spent,57);return true}),{paid:57})
    eq([calls,runs[1].why,runs[1].one.data.trace.length],[1,'stop',57])
    eq(run('caravan',96,()=>false),{paid:96,y:terminal(read('caravan').one.data,seat)})
    eq(runs[2].why,'terminal')
    assert.throws(()=>run('line',0,()=>false))
    assert.throws(()=>runPaid(M,mask,{...map,config:{...map.config,seed:0x80000000}},seat,config))
  }finally{mask.close();undo()}
})
