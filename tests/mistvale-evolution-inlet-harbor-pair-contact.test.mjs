import assert from 'node:assert/strict'
import test from 'node:test'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {constants,setPriority} from 'node:os'
setPriority(0,constants.priority.PRIORITY_BELOW_NORMAL)
const {root,first,read}=await import('../scripts/mistvale-evolution-inlet-harbor-pair-contact.mjs')
const {get,digest}=await import('../scripts/mistvale-evolution-inlet-purse-data.mjs')
const {root:budget}=await import('../scripts/mistvale-evolution-inlet-ford-budget.mjs')
const {root:series}=await import('../scripts/mistvale-evolution-inlet-contact-series.mjs')
const {context}=await import('../scripts/mistvale-evolution-inlet-ford-native.mjs')
const {native}=await import('../scripts/mistvale-evolution-toll-eval-control.mjs')
const {protectedView}=await import('../scripts/mistvale-evolution-inlet-sight.mjs')
const {installKnownForts}=await import('../scripts/mistvale-evolution-known-forts.mjs')
const eq=assert.deepEqual,has=k=>existsSync(join(root,k+'.json'))
const {map,base}=context(7030,0),source=get(join(series,'7030'),'rows')
const offsets=source.map(t=>t.contact.offset)

test('One replay samples three real pre-command views and matches the held actions without reading them',()=>{
  const M=native(),undo=installKnownForts(M),mask=protectedView(M)
  try{
    const points=first(M,mask,map,base,offsets,source)
    eq(offsets,[432,476,769])
    eq([...points.keys()],map.seats)
    for(const [seat,t] of points){
      const n=offsets[seat],r=source[seat].contact.round
      eq([t.offset,t.x.round,t.x.players,t.prefix],[n,r,3,digest(base.trace.slice(0,n))])
      eq(Object.keys(t.x).length,249)
      const trace=base.trace.slice(0,n).concat([[seat,r,{kind:'must-never-run'}]])
      const partial={trace,repairs:[],combat:base.combat}
      const one=first(M,mask,map,partial,offsets.map((v,j)=>j===seat?v:null))
      eq([...one],[[seat,t]])
    }
    if(has('map-2'))eq(read(7030),map.seats.map(seat=>({i:7030,seat,...points.get(seat)})))
  }finally{mask.close();undo()}
})

test('No trigger stays empty. A wrong seat, interior command or changed proposal is rejected',()=>{
  eq(first(null,null,map,base,[null,null,null]).size,0)
  assert.throws(()=>first(null,null,map,base,[null,432,null]))
  assert.throws(()=>first(null,null,map,base,[0,-1,null]))
  const M=native(),undo=installKnownForts(M),mask=protectedView(M)
  try{
    eq(base.trace[1][0],0)
    assert.throws(()=>first(M,mask,map,base,[1,null,null]),/inside an active turn/)
    const bad=structuredClone(source)
    bad[0].contact.x.round=999
    assert.throws(()=>first(M,mask,map,base,[432,null,null],bad))
    if(has('map-1'))eq(read(6948),[0,1].map(seat=>({i:6948,seat,x:null,offset:null,prefix:null})))
  }finally{mask.close();undo()}
})

test('The contact panel matches the preselected 891 seats from Ford, excluding pages 34–36',()=>{
  const labels=get(budget,'rows'),p=get(series,'plan')
  eq([labels.length,labels.filter(t=>t.offset!==null).length],[891,768])
  eq([...new Set(labels.map(t=>t.i))],p.jobs.slice(0,297).map(q=>q.map.i))
  if(!has('plan'))return
  assert.throws(()=>read(p.jobs[297].map.i),/Not a contact SEARCH map/)
  if(!has('summary'))return
  const rows=read(),summary=get(root,'summary')
  const id=t=>[t.i,t.seat,t.offset]
  eq(rows.map(id),labels.map(id))
  eq([summary.seats,summary.contacts,summary.hash],[891,768,digest(rows)])
  eq(rows.filter(t=>!t.x).length,123)
  assert.ok(summary.shots>0&&summary.exposed>0)
})
