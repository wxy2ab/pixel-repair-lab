// Compact read-only diagnosis from the fixed training history. Only
// direct leader attacks are expanded. Counter-only kills on unseen attacks
// and environmental deaths are not counted as successful strikes here.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {open} from './mistvale-v138-ffa.mjs'
import {version,packed,root} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {load} from './mistvale-evolution-bastion-garrison.mjs'
import {hard} from './mistvale-evolution-duty-hard.mjs'
import {traceHash} from './mistvale-evolution-rescue.mjs'
import {observe} from './mistvale-evolution-truce-hard-exchange.mjs'
export const previous='8e8566191705fc8cffd384953396358896b45cbac8a35be1921c3497bdc5c3aa'
export const home=join(root,'training/mistvale/evolution/truce-next')
const revision=version([import.meta.url,'mistvale-v138-ffa.mjs','mistvale-evolution-truce-hard-exchange.mjs'])
export function history(){
  const prior=load(previous)
  assert.equal(prior.training.after,1018)
  const jobs=hard().rows.filter(t=>prior.remaining.includes(t.id))
  const all=[]
  for(let old=prior;old.attempts;old=load(old.previous)){
    for(const a of old.attempts)if(prior.remaining.includes(a.id))all.push(a)
  }
  return {prior,all,jobs}
}
export function sample(t){
  const u=packed(join(root,t.file)),out=u.data?u:u.results[t.index]
  assert.equal(out.link,t.link)
  assert.equal(out.data.hash,t.result.hash)
  assert.equal(traceHash(out.data.trace),out.data.hash)
  return out
}
export function stats(rows){
  return {n:rows.length,unique:new Set(rows.map(t=>t.hash)).size,
    timeout:rows.filter(t=>t.timeout).length,survivingTimeout:rows.filter(t=>t.timeout&&t.alive).length,
    attack:rows.filter(t=>t.attempt.length).length,kill:rows.filter(t=>t.kill.length).length,
    latest:Math.max(...rows.map(t=>t.out??0))}
}
export function run(verify=false){
  const {all,jobs}=history()
  const plan={revision,previous,sources:all.map(t=>[t.id,t.mode,t.file,t.link])}
  const key=digest(plan),dir=join(home,'audit',key)
  write(dir,'plan',plan,verify)
  const M=runtime(),release=installKnownForts(M)
  const rows=[],summary={}
  try{
    for(const job of jobs){
      const {id}=job,{seat,config}=job.proof.row
      const g=open(config),targets=g.s.units.filter(t=>t.type==='leader'&&t.side!==seat).map(t=>t.id)
      g.dispose()
      const cache=new Map()
      for(const a of all.filter(t=>t.id===id)){
        const {data}=sample(a)
        assert.equal(data.combat,job.base.combat)
        assert.equal(data.terrain,job.base.terrain)
        assert.equal(a.seat,seat)
        const {result:r,trace,hash}=data
        const orders=trace.filter(([k,r,s])=>k===seat&&targets.includes(s.target)&&
          (s.kind==='attack'||s.kind==='skill'&&M.skills[s.skill]?.kind==='attack'))
        if(orders.length&&!cache.has(hash)){
          const ann=observe(M,job,data)
          const hits=ann.leaders.filter(t=>t.k===seat&&t.unit==='leader')
          assert.equal(hits.length,orders.length)
          cache.set(hash,hits)
        }
        const hits=cache.get(hash)??[]
        const attempt=hits.map(t=>[t.r,t.to,t.id,t.hp,t.after])
        const kill=attempt.filter(t=>t[4]===0)
        rows.push({id,seat,mode:a.mode,link:a.link,hash,timeout:r.reason==='timeout',alive:r.survivors[seat]>0,
          out:r.outAt[seat],winner:r.winner,attack:orders.length,attempt,kill})
      }
      console.log(id,summary[id]=stats(rows.filter(t=>t.id===id)),rows.filter(t=>t.id===id&&t.attempt.length)
        .map(t=>[t.mode,t.out,t.attempt.map(q=>q[4]).join('/')]))
    }
    write(dir,'rows',rows,verify)
    write(dir,'summary',{key,hash:digest(rows),summary},verify)
    console.log(key)
    return {key,summary,rows}
  }finally{release()}
}
if(import.meta.main)run(process.argv.includes('--verify'))
