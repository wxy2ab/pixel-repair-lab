import assert from 'node:assert/strict'
import test from 'node:test'
import {join} from 'node:path'
import {constants,setPriority} from 'node:os'
import {existsSync,readFileSync} from 'node:fs'
setPriority(0,constants.priority.PRIORITY_BELOW_NORMAL)
const {start}=await import('../scripts/mistvale-evolution-inlet-ford-opening-fork.mjs')
const {actor}=await import('../scripts/mistvale-evolution-inlet-grid.mjs')
const {native,sources}=await import('../scripts/mistvale-evolution-toll-eval-control.mjs')
const {version}=await import('../scripts/mistvale-evolution-jobs.mjs')
const {installKnownForts}=await import('../scripts/mistvale-evolution-known-forts.mjs')
const {protectedView}=await import('../scripts/mistvale-evolution-inlet-sight.mjs')
const {digest,home,save}=await import('../scripts/mistvale-evolution-inlet-purse-data.mjs')
const {stages}=await import('../scripts/mistvale-evolution-inlet-polish.mjs')
const {artifact}=await import('../scripts/mistvale-evolution-inlet-grid-snap.mjs')
const {runOne}=await import('../scripts/mistvale-evolution-tideline-base.mjs')
const {driver,inputs}=await import('../scripts/mistvale-evolution-inlet-ford-policy.mjs')
const eq=assert.deepEqual

// A constant head makes runOne exercise an actual intervention. The policy
// itself must still find the live contact and encode it from the first turn.
function force(arm,{x,z}){
  const keys=Object.keys(z),zero=inputs(x,z,keys).map(()=>0)
  function head(name){
    const w=[zero.slice(),zero,zero]
    w[0][0]=Number(name===arm)
    return {mean:zero,scale:zero.map(()=>1),keys,w,trees:[{y:[0,0,0]}]}
  }
  return {rule:{mix:0,margin:.1,care:0},models:{early:head('early'),paired:head('paired'),focus:head('focus')}}
}
function sample(index,i,seat){
  const [s]=stages(index,index),map=s.plan.maps.find(t=>t.i===i)
  const j=s.rows.findIndex(t=>t.i===i&&t.seat===seat),row=s.rows[j]
  eq([s.plan.config.split,row.group],['search','leaders/limited/2'])
  function ref(opening){
    const item=artifact(s,j,opening)
    eq(item.link,row.links[opening])
    return item.one.data
  }
  return {map,seat,ref,group:row.group,config:s.plan.config,source:s.grid}
}
function visit(f){
  const M=native(),undo=installKnownForts(M),mask=protectedView(M)
  try{f(M,mask)}finally{mask.close();undo()}
}
test('an economy opening with no proposal reaches its original terminal state',()=>visit((M,mask)=>{
  const {map,seat,ref,config}=sample(184,6654,1)
  assert.throws(()=>start(M,mask,map,seat,'invalid',config))
  for(const opening of ['base','guild']){
    const fork=start(M,mask,map,seat,opening,config),source=ref(opening)
    try{
      eq(fork.contact,null)
      eq(fork.run,undefined)
      eq(digest(fork.prefix),digest(source.trace))
      eq(fork.result,source.result)
    }finally{fork.close()}
  }
}))
test('all opening continuations match Grid and real contact branches match full runOne',()=>visit((M,mask)=>{
  const {map,seat,ref,group,config,source}=sample(198,7155,1)
  const openings=['guild','line','caravan','foundry','base']
  const files=sources('mistvale-evolution-inlet-ford-opening-fork.mjs')
  sources('mistvale-evolution-inlet-ford-policy.mjs',files)
  const plan={source,map,seat,split:'search',openings,revision:version([...files]),
    test:digest(readFileSync(new URL(import.meta.url),'utf8')),selection:'constant head for branch equivalence'}
  const key=digest(plan),dir=join(home,'..','inlet-ford-opening-fork',key)
  const sealed=existsSync(join(dir,'summary.json')),rows=[]
  save(dir,'plan',plan,sealed)
  for(const opening of openings){
    const fork=start(M,mask,map,seat,opening,config),source=ref(opening)
    const {prefix,contact,run,close}=fork
    try{
      const ordinary=contact?run('base'):{trace:[],result:fork.result}
      eq(digest([...prefix,...ordinary.trace]),digest(source.trace))
      eq(ordinary.result,source.result)
      const stats={opening,base:source.hash,offset:prefix.length,contact:contact&&digest(contact)}
      rows.push(stats)
      if(!contact)continue
      eq(Object.keys(contact.z).length,64)
      const arm=opening==='guild'&&contact.x.flags==='011'?'early':'paired'
      const name=opening+'-'+arm,head=force(arm,contact)
      const policy=(P,ctx,base,record)=>driver(head)(P,ctx,actor(group,opening,config)(P,ctx,base,record),record)
      const {link,one}=runOne(M,mask,map,seat,name,dir,key,policy,sealed,sealed)
      const [mark]=one.observations.filter(t=>t.value.stage==='ford')
      eq([mark.offset,mark.value],[prefix.length,{stage:'ford',...contact,arm,round:contact.x.round}])
      eq(run(arm,0),{paid:0,trace:[]})
      const batch=run(arm,3)
      eq(batch.paid,3)
      assert.ok(!('result' in batch))
      const actual=run(arm,one.data.trace.length+100)
      eq(actual.paid,actual.trace.length)
      eq(actual.trace.slice(0,3),batch.trace)
      eq(digest([...prefix,...actual.trace]),digest(one.data.trace))
      eq(actual.result,one.data.result)
      eq(run('base'),ordinary)
      eq(run(arm,3),batch)
      Object.assign(stats,{arm,flags:contact.x.flags,paid:actual.paid,hash:one.data.hash,link})
    }finally{close()}
  }
  assert.ok(rows.some(t=>t.opening!=='base'&&t.link&&t.base!==t.hash))
  assert.ok(new Set(rows.map(t=>t.offset)).size>1)
  save(dir,'summary',{key,rows},sealed)
  console.log(JSON.stringify({key,rows:rows.map(({opening,offset,arm,flags,paid})=>({opening,offset,arm,flags,paid}))}))
}))
