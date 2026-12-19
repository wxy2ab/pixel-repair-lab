import assert from 'node:assert/strict'
import test from 'node:test'
import {join} from 'node:path'
import {constants,setPriority} from 'node:os'
setPriority(0,constants.priority.PRIORITY_BELOW_NORMAL)
const {prepare}=await import('../scripts/mistvale-evolution-inlet-ford-fork.mjs')
const {native}=await import('../scripts/mistvale-evolution-toll-eval-control.mjs')
const {installKnownForts}=await import('../scripts/mistvale-evolution-known-forts.mjs')
const {protectedView}=await import('../scripts/mistvale-evolution-inlet-sight.mjs')
const {root}=await import('../scripts/mistvale-evolution-inlet-contact-series.mjs')
const {get,digest}=await import('../scripts/mistvale-evolution-inlet-purse-data.mjs')
const {stages}=await import('../scripts/mistvale-evolution-inlet-polish.mjs')
const {artifact}=await import('../scripts/mistvale-evolution-inlet-grid-snap.mjs')
const {verified}=await import('../scripts/mistvale-evolution-cairn-arena.mjs')
const eq=assert.deepEqual

function fixture(i,seat,flags,offset){
  const plan=get(root,'plan')
  assert.equal(plan.split,'search')
  const j=plan.jobs.findIndex(t=>t.map.i===i)
  const {map}=plan.jobs[j],stamp=get(root,'map-'+(j+1)),dir=join(root,String(i))
  const rows=get(dir,'rows'),row=rows[seat]
  eq([stamp.i,stamp.key,stamp.hash,row.seat,row.contact.offset,row.contact.x.flags],
    [i,digest(get(dir,'plan')),digest(rows),seat,offset,flags])
  const [stage]=stages(map.index,map.index)
  const base=artifact(stage,stage.rows.findIndex(t=>t.i===i&&t.seat===seat),'base')
  function expected(arm){
    const k=row.alias[arm]??arm
    const item=k==='base'?base:verified(dir,stamp.key,map,seat,k)
    eq([item.link,item.one.data.hash],[row.links[arm],row.results[arm].hash])
    return item.one.data
  }
  return {map,expected}
}

for(const [i,seat,flags,offset] of [[7155,1,'011',87],[7410,0,'111',209]]){
  test('fresh V13.12 prefix and independent branches match SEARCH '+i+'/'+seat+' '+flags,()=>{
    const {map,expected}=fixture(i,seat,flags,offset)
    const M=native(),undo=installKnownForts(M),mask=protectedView(M)
    let fork
    try{
      fork=prepare(M,mask,map,seat,offset)
      const {prefix,run,close}=fork
      eq(prefix.length,offset)
      eq(digest(prefix),digest(expected('base').trace.slice(0,offset)))
      eq(run('focus',0),{trace:[],paid:0})
      assert.throws(()=>run('x',1))
      assert.throws(()=>run('base',-1))
      const first=run('paired',3)
      eq(first.paid,3)
      assert.ok(!('result' in first))
      eq(digest(first.trace),digest(expected('paired').trace.slice(offset,offset+3)))
      const completed={}
      for(const arm of ['early','base','focus','paired']){
        const {trace,result}=expected(arm)
        const n=trace.length-offset
        const trial=run(arm,n+999)
        eq([trial.paid,trial.trace.length],[n,n])
        eq(digest([...prefix,...trial.trace]),digest(trace))
        eq(trial.result,result)
        completed[arm]=trial
      }
      eq(run('paired',3),first)
      const {trace,paid}=completed.early
      eq(run('early',paid-1),{trace:trace.slice(0,-1),paid:paid-1})
      eq(run('early',paid),completed.early)
      eq(run('base'),completed.base)
      if(flags==='011')eq(completed.focus,completed.base)
      else eq(completed.early,completed.focus)
      close()
      assert.throws(()=>run('paired',3),/Closed fork/)
      assert.throws(()=>prepare(M,mask,map,seat,1),/Offset inside a turn/)
    }finally{fork?.close();mask.close();undo()}
  })
}
