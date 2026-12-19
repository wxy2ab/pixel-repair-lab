// Full all-seat paired reruns, with a single shared decision point.
// An unchanged action or an exact alias reuses the same game receipt.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {version} from './mistvale-evolution-jobs.mjs'
import {native,sources} from './mistvale-evolution-toll-eval-control.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {protectedView} from './mistvale-evolution-inlet-sight.mjs'
import {home,get,digest,save} from './mistvale-evolution-inlet-purse-data.mjs'
import {decide,action,styles} from './mistvale-evolution-inlet-watchtower-policy.mjs'
import {setTimeout as wait} from 'node:timers/promises'
import {runOne,opponent} from './mistvale-evolution-tideline-base.mjs'
import {domain} from './mistvale-evolution-inlet-flow.mjs'
import {actor} from './mistvale-evolution-inlet-grid.mjs'
import {root as input,setup as source,reference} from './mistvale-evolution-inlet-watchtower-scan.mjs'
import {intervene} from './mistvale-evolution-inlet-watchtower-driver.mjs'
const revision=version([...sources('mistvale-evolution-inlet-watchtower-trial.mjs')])
export const root=join(home,'watchtower-trial',revision)
const eq=assert.deepEqual
export function setup(){
  const p=source()
  eq(get(input,'plan'),p.plan)
  const plan={revision,source:p.key,split:'search',opponent,styles,maps:p.plan.maps,
    protocol:'Fixed Shoal prefix, first eligible attack, same unit and cell, reset current turn after substitution, then resume. Complete six-map pages in archive order.'}
  return {p,plan,key:digest(plan)}
}
export function verifyPrefix(data,other,seat,q,changed){
  const {round,offset,prior}=q
  eq(data.trace[offset],[seat,round,prior])
  eq(other.trace[offset],[seat,round,changed])
  eq([other.repairs,other.combat,changed.id,changed.kind],[[],data.combat,prior.id,'attack'])
  assert.notDeepEqual(prior,changed)
  eq(other.trace.slice(0,offset),data.trace.slice(0,offset))
}
export function trial(M,mask,setup,m,t,verify=false,again=false){
  const {p,key}=setup,{i,seat,first,empty}=t
  const r=p.plan.rows.find(r=>r.i===i&&r.seat===seat)
  const {data,arm,link,y}=reference(p,m,r)
  eq([link,y,arm,r.empty],[t.link,t.y,t.arm,empty])
  const links={shoal:link},results={shoal:y},from={}
  const parent=actor(domain(m.config),arm,p.config)
  for(const style of styles){
    const a=first&&action(first,style)
    const other=a&&Object.keys(from).find(k=>first.picks[k]===first.picks[style])
    if(!a||other){
      const k=other||'shoal'
      from[style]=k;links[style]=links[k];results[style]=results[k]
      continue
    }
    const driver=intervene(parent,()=>style)
    const run=(check,repeat)=>runOne(M,mask,m,seat,style,root,key,driver,check,repeat)
    const item=run(verify,again),one=item.one
    verifyPrefix(data,one.data,seat,first,a)
    const log=one.orders[seat]
    for(const e of log)eq(one.data.trace[e.offset],[seat,e.round,e.action])
    const hits=log.filter(e=>e.stage==='command/watchtower')
    eq(hits.length,1)
    const {offset,...event}=first
    eq([hits[0].why,hits[0].offset,hits[0].event],[style,offset,event])
    const z=terminal(one.data,seat)
    if(!verify&&!y.win&&z.win)eq(run(true,true).link,item.link)
    from[style]=style;links[style]=item.link;results[style]=z
  }
  return {key,i,seat,players:m.players,empty,arm,first,results,from,links}
}
export function summary(rows){
  return Object.fromEntries(styles.map(k=>{
    const affected=rows.filter(t=>t.from[k]!=='shoal')
    const flip=affected.filter(t=>t.results[k].win!==t.results.shoal.win)
    return [k,{affected:affected.length,gain:flip.filter(t=>t.results[k].win).length,
      lost:flip.filter(t=>t.results.shoal.win).length,empty:flip.filter(t=>t.empty).length}]
  }))
}
export async function run(mode,n=36){
  assert.ok(['run','verify','replay'].includes(mode)&&Number.isInteger(n)&&n>=1&&n<=36)
  const verify=mode!=='run',unlock=verify?()=>{}:lock(root)
  let undo,mask
  try{
    const spec=setup(),{plan,key}=spec,rows=[]
    console.log(root)
    save(root,'plan',plan,verify)
    const M=native()
    undo=installKnownForts(M);mask=protectedView(M)
    for(let b=0;b<n;b++){
      const tasks=[]
      for(let j=b*6;j<b*6+6;j++){
        const file='map-'+j
        while(!verify&&!existsSync(join(input,file+'.json'))){
          if(existsSync(join(root,'STOP')))return
          await wait(8000)
        }
        const q=get(input,file),m=plan.maps[j]
        eq([q.key,q.batch.map(t=>[t.i,t.seat])],[plan.source,m.seats.map(k=>[m.i,k])])
        for(const t of q.batch)tasks.push({t,m})
      }
      const batch=[]
      // Scheduling within a page never affects training or inclusion.
      for(const {t,m} of tasks.sort((a,b)=>a.t.y.actions-b.t.y.actions)){
        if(!verify&&existsSync(join(root,'STOP')))return
        const row=trial(M,mask,spec,m,t,verify,mode==='replay')
        save(root,'seat-'+t.i+'-'+t.seat,row,verify)
        batch.push(row)
        console.log(b,batch.length,t.i,t.seat,JSON.stringify(summary([row])))
      }
      eq(batch.length,18)
      rows.push(...batch)
      save(root,'rows-'+b,batch,verify)
      save(root,'closed-'+b,{key,b,hash:digest(batch),stats:summary(rows)},verify)
    }
    if(n===36)save(root,'summary',{key,hash:digest(rows),stats:summary(rows)},verify)
  }finally{mask?.close();undo?.();unlock()}
}
if(import.meta.main)await run(process.argv[2]?.slice(2),process.argv[3]===undefined?36:Number(process.argv[3]))
