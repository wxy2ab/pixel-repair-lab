// Archive diagnostic evidence without supplying private state to a driver.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {parseArgs} from 'node:util'
import {open} from './mistvale-v138-ffa.mjs'
import {digest,read} from './mistvale-v13-auto-jobs.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {observe} from './mistvale-evolution-truce-hard-exchange.mjs'
import {walk} from './mistvale-evolution-sequence-windows.mjs'
import {sealed} from './mistvale-evolution-ledger-hard-seal.mjs'
import {home,previous} from './mistvale-evolution-ledger-hard-games.mjs'
const revision=version([import.meta.url,...['ledger-hard-seal','ledger-hard-raid','ledger-hard-wave',
 'ledger-hard-break','ledger-hard-duo','ledger-hard-second','ledger-hard-transfer','truce-hard-exchange',
 'sequence-windows'].map(t=>'mistvale-evolution-'+t+'.mjs')])
export function releases(log){
  const result=[]
  for(const [r,events]of Map.groupBy(log,t=>t.round)){
    let front=new Set(),wing=new Set()
    for(const q of events){
      if(q.reason==='ride')front.add(q.action.id)
      if(q.reason==='wing')wing.add(q.action.id)
      if(q.reason!=='wind')continue
      assert.equal(front.intersection(wing).size,0)
      result.push({r,front:[...front],wing:[...wing]})
      front.clear();wing.clear()
    }
  }
  return result
}
export function local(M,root,candidate){
  const {job,data}=root,g=open(job.proof.row.config)
  try{
    const mark=candidate.data.events.find(t=>t.reason==='focus')
    const offset=mark.offset
    assert.deepEqual(candidate.data.trace.slice(0,offset),data.trace.slice(0,offset))
    for(const [k,r,a]of data.trace.slice(0,offset)){
      assert.deepEqual([g.side,g.s.round],[k,r])
      assert.ok(g.act(a))
    }
    const tree=walk(M,g,mark.target,false,430)
    const hit=tree.leaves.filter(t=>!t.hp)
    assert.ok(hit.some(h=>h.line.every((a,i)=>digest(candidate.data.trace[offset+i][2])===digest(a))))
    return {offset,goal:mark.target,down:hit.length,...tree}
  }finally{g.dispose()}
}
export function run({keys,verify=false,replay=false}={}){
 const {games,receipts,roots}=sealed(keys)
 const plan={revision,previous,receipts}
 const key=digest(plan),dir=join(home,'review',key)
 write(dir,'plan',plan,verify)
 const M=runtime(),release=installKnownForts(M)
 const rows=[]
 try{
   const arms=new Map(games.map(t=>[t.row.arm,t]))
   assert.equal(arms.size,games.length)
   const tree=local(M,roots['1-20'],arms.get('follow-0').sample)
   write(dir,'window',tree,verify)
   const samples=['1-20','1-53','4-65'].map(id=>({job:roots[id].job,row:{id,arm:'base-'+id},sample:roots[id]}))
   for(const {row,job,sample}of [...samples,...games]){
     const {id,arm,spec}=row,{data,link,log=[]}=sample
     const {result,hash}=data,seat=job.proof.row.seat
     const counts=Object.fromEntries([...Map.groupBy(log,t=>t.reason)].map(([r,l])=>[r,l.length]))
     const t={id,arm,link,hash,seat,win:result.winner===seat,result,main:spec?.main,counts,releases:releases(log)}
     const origin=spec?.origin||(arm.startsWith('dawn-')?'rush-4':arm.startsWith('twin-')?'rush-5':null)
     if(origin){
       const base=arms.get(origin).sample.data.trace
       const offset=base.findIndex((q,i)=>digest(q)!==digest(data.trace[i]))
       assert.ok(offset>0)
       t.overlap={origin,offset,round:base[offset][1],first:data.trace[offset][2]}
       assert.ok(t.overlap.round>=(spec.origin?14:13))
     }
     const replayed=arm.startsWith('base-')||['follow-0','follow-2','rush-4','rush-5','stock-5',
       'opening-1','bolt-4','spring-2','captain-0'].includes(arm)||t.win||
       /^(twin|dawn)-/.test(arm)||/^(stone|forest|rain)-0$/.test(arm)
     if(replayed){
       const ann=verify&&!replay?read(join(dir,arm+'.json')):observe(M,job,data)
       assert.equal(ann.hash,hash);assert.deepEqual(ann.result,result)
       write(dir,arm,ann,verify)
       t.annotation=digest(ann)
       const hits=ann.leaders.filter(t=>t.k===seat&&t.unit==='leader')
       t.attacks=hits.map(t=>[t.r,t.to,t.id,t.hp,t.after])
       t.kills=t.attacks.filter(t=>!t[4])
     }
     rows.push(t)
   }
   const tests=rows.slice(samples.length)
   const groups=Object.fromEntries(Array.from(Map.groupBy(tests,t=>t.arm.split('-')[0]),([group,v])=>
     [group,{id:v[0].id,n:v.length,w:v.filter(t=>t.win).length}]))
   const summary={key,hash:digest(rows),window:digest(tree),n:tests.length,groups,
     unique:new Set(tests.map(t=>t.hash)).size,wins:tests.filter(t=>t.win).map(t=>[t.id,t.arm])}
   write(dir,'rows',rows,verify);write(dir,'summary',summary,verify)
   console.log(JSON.stringify(summary));return {rows,summary}
 }finally{release()}
}
if(import.meta.main){
 const {values:v}=parseArgs({options:{key:{type:'string',multiple:true},verify:{type:'boolean'},replay:{type:'boolean'}}})
 run({...v,keys:v.key})
}
