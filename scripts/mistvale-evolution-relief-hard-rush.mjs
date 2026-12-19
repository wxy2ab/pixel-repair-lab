// Join the mobile detachment on a public objective instead of waiting
// for every new unit to trickle into contact on its own.
import {front} from './mistvale-evolution-rally-field-policy.mjs'
import {approach} from './mistvale-evolution-outrider-wing.mjs'
import {options} from './mistvale-evolution-expedition-end-policy.mjs'
import {command} from './mistvale-evolution-relief-hard-hire.mjs'
import {instruct} from './mistvale-evolution-tempo-hard-pivot.mjs'
const ready=t=>!t.guard&&!t.z&&!t.acted&&!t.transport&&t.hp>0
export function destination(M,c,prefer,last){
  const d=M.distance
  const rows=[]
  for(const [side,units]of Map.groupBy(c.foes,u=>u.side)){
    const lord=units.find(u=>u.type==='leader')
    if(!lord)continue
    const strength=units.reduce((n,t)=>n+t.hp,0)
    const eta=c.line.filter(ready).map(t=>Math.max(0,d(t,lord)-c.range.get(t).reach)/
      Math.max(1,c.range.get(t).mp)).sort((a,b)=>a-b).slice(0,6)
    const travel=eta.reduce((n,t)=>n+t,0)/Math.max(1,eta.length)
    const score=(prefer==='large'?strength:-.55*strength)-travel*32
    rows.push({side,lord,strength,travel,score})
  }
  return rows.find(t=>t.side===last)??rows.sort((a,b)=>b.score-a.score)[0]
}
export function wave(M,c,goal,used,spec){
  const d=M.distance
  const defense=c.foes.filter(u=>d(c.chief,u)<=c.range.get(u).reach+c.range.get(u).mp+1)
  const available=c.line.filter(ready)
  const near=available.filter(u=>d(u,c.chief)<9)
  const keep=new Set(near.sort((a,b)=>d(a,c.chief)-d(b,c.chief))
    .slice(0,Math.max(spec.keep,defense.length+1)))
  const eta=u=>(d(u,goal)-c.range.get(u).reach)/Math.max(1,c.range.get(u).mp)
  return available.filter(t=>!keep.has(t)&&!used.has(t.id)&&t.mp>0&&t.hp>.38*c.range.get(t).hp&&
    d(t,goal)>c.range.get(t).reach&&(!spec.free||!c.meta.get(t).here))
    .sort((a,b)=>eta(a)-eta(b))
}
export function raid(M,ctx,model,task,log){
  const {controller,start,spec}=task
  const prior=controller.guard?command(M,ctx,model,controller.guard,log):instruct(M,ctx,model,controller.phase,log)
  let heading
  return v=>{
    if(v.round<start||v.round>=start+spec.span)return prior(v)
    let driver,stocked=false,refilled=false,pending
    const used=new Set(),hits=new Set()
    const send=(action,reason,detail)=>{
      const e={stage:'sentry',round:v.round,reason,action,...detail}
      ctx.notify(e);log.push(e)
      return action
    }
    return {next(live=v){
      if(!driver){
        const s=M.v4Visible(live),c=front(M,s)
        if(pending){
          const a=pending
          pending=null
          if(M.preview(s,a.id,a.target,a.attack))return send(a,'impact')
        }
        const t=destination(M,c,spec.prefer,heading)
        if(t){
          const {side,lord}=t
          heading=side
          if(!stocked){
            stocked=true
            if(!s.bag.tailwind&&c.line.filter(ready).length>=3){
              const a=M.v11Orders.craft(s,'tailwind',12)
              if(a)return send(a,'reserve')
            }
          }
          if(hits.size<9){
            const r=options(M,live,c,lord,{risk:.31,position:.42}).find(t=>!hits.has(t.u.id))
            if(r){
              hits.add(r.u.id)
              const hit={kind:'attack',id:r.u.id,target:lord.id,attack:r.attack}
              if(r.here)return send(hit,'impact')
              pending=hit
              return send({kind:'move',id:r.u.id,x:r.from.x,y:r.from.y,z:0},'in-range',{victim:lord.id})
            }
          }
          if(used.size<spec.width){
            for(const u of wave(M,c,lord,used,spec)){
              const a=approach(M,live,c,u,lord,0,spec.axis)
              if(a){
                used.add(u.id)
                return send(a,'spear',{side,goal:lord.id,before:M.distance(u,lord),after:M.distance(a,lord)})
              }
            }
          }
          if(!refilled&&used.size>=spec.refill&&M.usable(s,c.chief,'tailwind')){
            refilled=true
            const n=used.size
            used.clear()
            return send(M.v11Orders.item(c.chief,'tailwind'),'wind',{n})
          }
        }
        driver=prior(live)
      }
      return driver.next(live)
    }}
  }
}
