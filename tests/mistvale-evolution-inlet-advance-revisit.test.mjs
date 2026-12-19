import assert from 'node:assert/strict'
import test from 'node:test'
import {winners,audit,budget,verifyPrefix} from '../scripts/mistvale-evolution-inlet-advance-revisit-model.mjs'
import {status} from '../scripts/mistvale-evolution-inlet-advance-revisit-status.mjs'
import {save,digest} from '../scripts/mistvale-evolution-inlet-purse-data.mjs'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import {mkdtempSync,rmSync} from 'node:fs'

const y=(hash,rounds=10,losses=3,win=true)=>({hash,rounds,losses,win})
const arms=['together','sprint','later-together','later-sprint']
const run=(arm,result)=>({arm,y:result,link:arm+'-proof'})
test('all distinct victories survive, equal traces keep provenance, losing attempts cannot seed polishing',()=>{
  const t={i:55,seat:1,base:y('a'),control:run('previous',y('b')),trigger:{kind:'wave'},
    together:run('together',y('b')),sprint:run('sprint',y('c',11,1,false)),
    'later-together':run('later-together',y('d')),'later-sprint':run('later-sprint',y('a'))}
  const xs=winners(t,'proof',arms)
  assert.deepEqual(xs.map(j=>[j.arm,j.aliases.map(u=>u.arm)]),[
    ['base',['later-sprint']],['previous',['together']],['later-together',[]]])
  t.together.y.losses=2
  assert.throws(()=>winners(t,'proof',arms))
})
test('fallback prior is the same source, no wave need be present',()=>{
  const t={i:10,seat:0,base:y('a'),control:run('base',y('a'))}
  assert.deepEqual(winners(t,'base-proof',arms).map(t=>t.arm),['base'])
  assert.throws(()=>winners(t,'other-link',arms))
})
const job={i:20,seat:1,arm:'base',link:'a',aliases:[],y:y('a')}
function path(){
  const attempts=[]
  let best=job.y,link=job.link,edits=[]
  function add(after,round,accepted){
    const next=[...edits,{round,method:'finish'}].sort((a,b)=>a.round-b.round)
    attempts.push({label:'try-'+(attempts.length+1),after,point:{round,offset:round*2},method:'finish',
      action:{kind:'attack',id:1,target:3},accepted,confirmed:accepted,from:link,link:after.hash,before:best,edits:next})
    if(accepted){best=after;link=after.hash;edits=next}
  }
  add(y('b',11,2),9,false)
  add(y('c',9,3),7,true)
  add(y('d',8,2,false),6,false)
  add(y('e',9,1),5,true)
  return {job,attempts,best,link}
}
test('strict gains extend remaining attempts and rebranch from the latest win',()=>{
  assert.deepEqual([budget(3,false),budget(1,true),budget(1,false)],[2,2,0])
  const r=path()
  assert.equal(audit(r),2)
  const corrupt=structuredClone(r)
  corrupt.attempts[2].from=job.link
  assert.throws(()=>audit(corrupt))
  const worse=structuredClone(r)
  worse.attempts[0].accepted=true
  assert.throws(()=>audit(worse))
  const copy=structuredClone(r)
  copy.attempts[1].point.offset=copy.attempts[0].point.offset
  assert.throws(()=>audit(copy),/Duplicate action/)
})
test('prefix requires identical public events and actual first changed order',()=>{
  const was={kind:'end'},action={kind:'move',x:2},p={point:{round:5,was,offset:1},action}
  const parent={data:{combat:1,trace:[[0,4,was],[1,5,was]]},
    orders:[[],[{offset:0,round:4,action:was}]],observations:[{offset:0,value:2}]}
  parent.data.trace[0][0]=1
  const child=structuredClone(parent)
  child.data.repairs=[];child.data.trace[1][2]=action
  child.orders[1].push({offset:1,round:5,action})
  verifyPrefix(parent,child,1,p)
  child.observations[0].value=3
  assert.throws(()=>verifyPrefix(parent,child,1,p))
  child.observations[0].value=2
  child.data.trace[1][2]=was
  assert.throws(()=>verifyPrefix(parent,child,1,p))
})
test('reader skips incomplete folders and checks sealed links without starting games',t=>{
  const dir=mkdtempSync(join(tmpdir(),'advance-revisit-'))
  t.after(()=>rmSync(dir,{recursive:true,force:true}))
  const parent={split:'search'},chain=digest(parent),spec={jobs:[job],prior:'p',chain},key=digest(spec)
  save(dir,'plan',parent);save(join(dir,'block-1'),'plan',spec)
  assert.equal(status(dir).processed,0)
  const folder=join(dir,'block-1','route-1'),row=path()
  for(const a of row.attempts)save(folder,a.label,a)
  save(folder,'done',{key,chain,prior:'p',row,after:'h',totals:{routes:1,accepted:2}})
  assert.equal(status(dir).lastHit.hits,2)
  save(dir,'closed-1',{chain:'not-the-right-hash',key})
  assert.throws(()=>status(dir))
})
