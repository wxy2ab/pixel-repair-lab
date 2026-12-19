// Frozen training parents only. Archived battle outcomes select a time
// window, never an action or a target during a match.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {read,digest} from './mistvale-v13-auto-jobs.mjs'
import {existsSync} from 'node:fs'
import {version,packed,root} from './mistvale-evolution-jobs.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {hard} from './mistvale-evolution-duty-hard.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {outcome} from './mistvale-evolution-lineup-games.mjs'
import {load} from './mistvale-evolution-bastion-garrison.mjs'
import {open} from './mistvale-v138-ffa.mjs'
import {restore,chooseOrigin,parent} from './mistvale-evolution-rally-field-origin.mjs'
import {field} from './mistvale-evolution-rally-field-policy.mjs'
import {shift} from './mistvale-evolution-rally-field-shift-policy.mjs'
export const previous='89edd44f0c2d301a12c864c683f0323cf8533d8643d8c080707fec2968b22827'
export function sources(prior){
  const archives={field:'rally-field',shift:'rally-field-shift'}
  const rows={}
  for(const [key,name]of Object.entries(archives)){
    const dir=join(root,'training/mistvale/evolution',name,prior.receipts[key].key)
    const seal=read(join(dir,'summary.json'))
    assert.equal(seal.key,prior.receipts[key].key)
    const r=rows[key]=read(join(dir,'rows.json'))
    assert.equal(digest(r),seal.hash)
  }
  return {prior,old:load(prior.previous),rows}
}
export function pick(job,book){
  const old=parent(job,book.old)
  const list=[{...old,controller:{kind:'ordinary',script:old.script}}]
  for(const r of book.prior.attempts.filter(t=>t.id===job.id)){
    const key=r.mode.split('-')[1]
    if(!book.rows[key])continue
    const row=book.rows[key].find(t=>t.link===r.link)
    assert.equal(row.id,job.id)
    const {data,log,link}=packed(join(root,r.file))
    assert.equal(link,r.link)
    assert.equal(digest([r.key,data,log]),link)
    const actual=outcome(data,job.proof.row.seat)
    assert.deepEqual(actual.result,r.result)
    const {script,start,spec,before,span}=row
    list.push({mode:r.mode,actual,link,data,controller:{kind:key,script,start,spec:spec??null,
      before:before??null,span:span??null}})
  }
  return chooseOrigin(list)
}
export function resume(M,ctx,model,c){
  if(c.kind==='field')return field(M,ctx,model,c,[])
  if(c.kind==='shift')return shift(M,ctx,model,c,[])
  assert.equal(c.kind,'ordinary')
  return restore(M,ctx,c.script,model)
}
export function loss(start,end){
  const residual=new Map(end.units.map(t=>[t.id,t.hp]))
  const hp=start.units.reduce((v,t)=>v+Math.max(0,t.hp-(residual.get(t.id)??0)),0)
  const dead=end.loss-start.loss
  return {hp,dead,chiefLost:start.chief>0&&end.chief===0}
}
export function peak(cycles){
  return cycles.filter(c=>c.chief>0&&c.round>=3&&c.complete)
    .sort((a,b)=>b.dead-a.dead||b.hp-a.hp||a.round-b.round)[0]
}
// Seat numbers are re-labelled whenever the active player changes.
// A response spans the end of this seat's actions to its next opportunity.
// Count actual casualties, including losses after the final player departs.
export function cycles(M,job,data){
  const {seat,config}=job.proof.row,g=open(config),trace=data.trace
  const records=[],seen=new Set(),remnant=new Map()
  let current,before
  const state=()=>{
    const side=(seat-g.side+config.races.length)%config.races.length
    const units=g.s.units.filter(u=>u.side===side&&u.hp>0&&!u.guard)
    return {units:units.map(({id,hp})=>({id,hp})),chief:units.find(u=>u.type==='leader')?.hp??0,
      loss:g.result().losses[seat]}
  }
  const close=(after,complete)=>{
    if(!before)return
    const delta=loss(before,after)
    records.push({...current,complete,chief:before.chief,after:after.chief,units:before.units.length,
      ...delta,own:before.loss-current.loss})
    before=current=null
  }
  try{
    for(const [n,[k,r,a]]of trace.entries()){
      assert.equal(g.side,k)
      assert.equal(g.s.round,r)
      if(!seen.has(k)){const v=g.view();v.config.seed=0;M.wildUnits(v);seen.add(k)}
      if(!g.s.units.some(u=>!u.side&&u.type==='leader')&&remnant.get(k)!==r){
        remnant.set(k,r)
        g.remnantTurns[k]++
      }
      if(k===seat&&current?.round!==r){
        const start=state()
        close(start,true)
        current={round:r,n,loss:start.loss,begin:start.chief}
      }
      g.act(a)
      if(k===seat&&trace[n+1]?.[0]!==seat)before=state()
      else if(k===seat&&trace[n+1]?.[1]!==r)before=state()
    }
    close(state(),g.result().outAt[seat]!==null)
    assert.deepEqual(g.result(),data.result)
  }finally{g.dispose()}
  return records
}
export function analyze(M,job,book){
  const origin=pick(job,book),history=cycles(M,job,origin.data),pivot=peak(history)
  assert.ok(pivot,'No eligible response interval for '+job.id)
  const cuts=[1,2].map(d=>{
    const {n,round}=history.find(t=>t.round===pivot.round-d)
    return {round,n,hash:digest(origin.data.trace.slice(0,n))}
  })
  const {link,mode,actual,controller}=origin
  return {id:job.id,seat:job.proof.row.seat,link,mode,actual,controller,history,pivot,cuts}
}
export const home=join(root,'training/mistvale/evolution/circuit-relief')
export function selection({verify=false,audit=false}={}){
  const prior=load(previous),source=hard()
  assert.deepEqual(source.rows.map(t=>t.id),prior.ids)
  const jobs=source.rows.filter(j=>prior.remaining.includes(j.id))
  assert.equal(jobs.length,18)
  assert.ok(jobs.every(j=>j.proof.row.config.victory==='eliminate'))
  const input={previous,revision:version([import.meta.url,'mistvale-v138-ffa.mjs','mistvale-free-for-all.mjs',
    ...['rally-field-origin','rally-field-policy','rally-field-shift-policy','duty-hard','known-forts','runtime']
      .map(k=>'mistvale-evolution-'+k+'.mjs')]),source:source.key,proofs:jobs.map(j=>digest(j.proof))}
  const key=digest(input),dir=join(home,'parents',key)
  write(dir,'plan',input,verify)
  const file=join(dir,'targets.json')
  if(!existsSync(file)||audit){
    const M=runtime(),undo=installKnownForts(M)
    try{
      const book=sources(prior)
      const targets=jobs.map(j=>analyze(M,j,book))
      write(dir,'targets',{key,hash:digest(targets),targets},verify||existsSync(file))
    }finally{undo()}
  }
  const snapshot=read(file)
  assert.equal(snapshot.key,key)
  assert.equal(snapshot.hash,digest(snapshot.targets))
  assert.deepEqual(snapshot.targets.map(t=>t.id),jobs.map(t=>t.id))
  return {jobs,dir,...snapshot}
}
if(import.meta.main){
  const db=selection({verify:process.argv.includes('--verify'),audit:process.argv.includes('--audit')})
  for(const t of db.targets)console.log(t.id,t.mode,t.pivot.round,t.pivot.dead,t.pivot.hp,t.pivot.chiefLost)
}
