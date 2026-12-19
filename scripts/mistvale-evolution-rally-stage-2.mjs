// Re-open the decisive turn only. Preserve earlier target assignments
// and spent resources, compare alternative recipients and shot order.
import {choices} from './mistvale-evolution-expedition-end-order.mjs'
import {driver as previous} from './mistvale-evolution-rally-stage-1.mjs'
import {packed} from './mistvale-evolution-jobs.mjs'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {join} from 'node:path'
export const files=['mistvale-evolution-rally-stage-1.mjs','mistvale-evolution-expedition-end-order.mjs']

export function extend(db,r,round,spec){
  const {data,log,link}=packed(join(db.dir,r.arm,r.id+'.json.gz'))
  if(link!==r.link||link!==digest([r.key,data,log]))throw Error('Unsealed branch')
  const t=db.plan.targets.find(z=>z.id===r.id)
  const n=data.trace.findIndex(([k,tick,a])=>k===t.seat&&tick===round-1&&a.kind==='end')+1
  if(!n)throw Error('No earlier player turn')
  const prefix={round:round-1,n,hash:digest(data.trace.slice(0,n))}
  return {parent:r.link,prefix,origin:{role:r.role,origin:r.origin,spec:r.spec},spec:{round,...spec}}
}

export function proposals(t,history,db){
  const best=history.toSorted((a,b)=>b.marks.length-a.marks.length||a.closestHP-b.closestHP)[0]
  const wounded=t.role==='wounded',last=best.hits.at(-1).round
  const variants=wounded?[
    {swap:1},{swap:2},{swap:3},{pick:1,swap:1,axis:3},{axis:3},{axis:-1},
    {skipHeal:true},{skipHeal:true,swap:1},{skipHeal:true,axis:-2},{skipHeal:true,axis:3}
  ]:[
    {charge:true},{swap:1},{swap:2},{swap:3},
    {tonic:2},{tonic:2,charge:true},{tonic:2,charge:true,swap:2},
    {tonic:2,charge:true,swap:1},{tonic:1,charge:true,axis:1},{tonic:2,charge:true,axis:3}]
  return variants.map(s=>extend(db,best,s.skipHeal?last-1:last,s))
}

const ready=u=>!u.acted&&!u.guard&&!u.z&&!u.transport&&u.hp>0
export function cluster(M,s,c,order){
  const units=c.line.filter(ready),value=u=>c.range.get(u).reach
  const score=u=>M.recipients(s,u.id,order).filter(ready).reduce((v,x)=>v+value(x)**2,0)
  return units.sort((a,b)=>score(b)-score(a)||a.id-b.id)[0]
}
export function driver(M,ctx,task,log){
  const p=structuredClone(task.origin),spec=task.spec
  if(p.role==='wounded'&&spec.axis!==undefined)p.spec.axis=spec.axis
  let event
  const base=previous(M,{...ctx,notify:e=>{event=e}},p,log)
  return live=>{
    const round=live.round,on=round>=spec.round&&round<=spec.round+(spec.skipHeal?1:0)
    if(on){
      if(spec.skipHeal)p.spec.heal=false
      if(spec.axis!==undefined)p.spec.axis=spec.axis
      if(spec.tonic){
        p.spec.stock=Math.max(1,p.spec.stock-1)
        p.spec.size=0
      }
    }
    let turns=0,items=0,buffered,swaps=0
    const run=base(live)
    return {next(v=live){
      if(on&&spec.tonic&&turns<6&&items<spec.tonic){
        turns++
        const s=M.v4Visible(v),c=M.v7Context(s)
        const u=c.line.filter(ready).filter(x=>!x.tonic)
          .sort((a,b)=>c.range.get(b).reach-c.range.get(a).reach||a.id-b.id)[0]
        const action=u&&(M.usable(s,u,'hawkbrew')?M.v11Orders.item(u,'hawkbrew'):M.v11Orders.craft(s,'hawkbrew'))
        if(action){
          if(action.kind==='use')items++
          ctx.notify({action,stage:'boost',round})
          return action
        }
      }
      if(buffered){
        const action=buffered;buffered=null
        if(M.preview(M.v4Visible(v),action.id,action.target,action.attack)){
          ctx.notify({action,stage:'shot-second',round})
          return action
        }
      }
      event=null
      const a=run.next(v)
      if(on&&spec.charge&&a.kind==='order'&&a.order==='charge'){
        const s=M.v4Visible(v),c=M.v7Context(s)
        const target=cluster(M,s,c,'charge')
        if(target&&target.id!==a.id){
          const action={...a,id:target.id}
          ctx.notify({round,stage:'team-charge',action,original:a})
          return action
        }
      }
      if(on&&spec.swap&&a.kind==='attack'&&['duel','rally-shot'].includes(event?.stage)){
        const alt=choices(M,v,a,{risk:.2,position:.2})
        if(alt.length){
          const z=alt[spec.pick]??alt[0]
          const switchNow=spec.swap&(1<<swaps++)
          if(switchNow){
            if(z.move)buffered=z.act
            const action=z.move??z.act
            ctx.notify({round,stage:'shot-first',action,original:a})
            return action
          }
        }
      }
      if(event)ctx.notify(event)
      return a
    }}
  }
}
