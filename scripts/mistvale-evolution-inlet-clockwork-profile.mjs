// Sample a complete sealed SEARCH trajectory inside this process only.
// Keep aggregate CPU samples, never the profiler's source or stack dump.
import assert from 'node:assert/strict'
import {Session} from 'node:inspector/promises'
import {join} from 'node:path'
import {native,check} from './mistvale-evolution-toll-eval-control.mjs'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {game} from './mistvale-evolution-estuary-series.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {protectedView} from './mistvale-evolution-inlet-sight.mjs'
import {controller} from './mistvale-evolution-inlet-contact-policy.mjs'
import {fixtures} from './mistvale-evolution-inlet-junction-replay.mjs'
import {save,home} from './mistvale-evolution-inlet-purse-data.mjs'

export function report(profile){
  const self=new Map(),inclusive=new Map(),parents=new Map(),names=new Map()
  for(const {id,callFrame:f,children=[]} of profile.nodes){
    names.set(id,[f.url.split('/').at(-1),f.functionName||'(anon)',f.lineNumber+1].join(':'))
    for(const c of children)parents.set(c,id)
  }
  const count=(m,k)=>m.set(k,(m.get(k)??0)+1)
  for(const tip of profile.samples){
    const chain=new Set()
    for(let i=tip;i;i=parents.get(i))chain.add(names.get(i))
    count(self,names.get(tip))
    for(const k of chain)count(inclusive,k)
  }
  const top=m=>[...m].sort((a,b)=>b[1]-a[1]).slice(0,40)
  return {samples:profile.samples.length,self:top(self),inclusive:top(inclusive)}
}
export async function profile(){
  const M=native(),samples=fixtures(),undo=installKnownForts(M),mask=protectedView(M)
  const session=new Session()
  session.connect()
  try{
    const {map,seat,items}=samples.find(t=>t.map.i===7420),arm='paired'
    await session.post('Profiler.enable')
    await session.post('Profiler.setSamplingInterval',{interval:600})
    await session.post('Profiler.start')
    const one=game(M,mask,map,seat,controller(arm))
    const {profile}=await session.post('Profiler.stop')
    assert.equal(digest(one),digest(items[arm].one))
    assert.deepEqual(check(M,map,one,seat),items[arm].receipt)
    return {split:'search',i:map.i,seat,arm,actions:one.data.trace.length,link:items[arm].link,...report(profile)}
  }finally{session.disconnect();mask.close();undo()}
}
if(import.meta.main){
  const p=await profile()
  save(join(home,'../inlet-clockwork'),'profile-'+digest(p),p)
  console.log(JSON.stringify(p))
}
