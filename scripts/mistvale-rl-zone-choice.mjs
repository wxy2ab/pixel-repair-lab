// Use a trained single-rotation forecast as a proposal, never as a win label.
import {publicField} from './mistvale-evolution-detach-lanes.mjs'
import {landings} from './mistvale-evolution-contact-field.mjs'
import {formation,fields} from './mistvale-rl-zone.mjs'
import {predictor} from './mistvale-rl-zone-net.mjs'

const slot=Object.fromEntries(fields.map((k,i)=>[k,i]))
const same=(p,q)=>p.x===q.x&&p.y===q.y&&(p.z??0)===(q.z??0)
export function gain(before,after){
  return after.dealt-before.dealt+before.taken-after.taken+
    20*(after.kill-before.kill)+30*(before.fall-after.fall)
}
export function admit(before,after,x,y){
  if(before.fall<.16||after.fall>before.fall-.08)return false
  if(after.fire<before.fire-.05||after.kill<before.kill-.06||after.dealt<before.dealt-2)return false
  if(y[slot.cover]<x[slot.cover]||y[slot.support]<Math.min(1,x[slot.support])||
    y[slot.lordGap]>x[slot.lordGap]&&x[slot.lordGap]<=2)return false
  if(y[slot.minRange]>x[slot.minRange]+1)return false
  return gain(before,after)>=5
}
export function inspect(M,v,a,predict){
  if(a?.kind!=='move'||v.round<3||v.side!==0||v.phase!=='playing'||a.z)return null
  const me=v.units.find(t=>t.id===a.id)
  if(!me||me.type==='leader'||me.side||me.acted||!me.mp||me.gear==='phoenix')return null
  if(v.fog&&!M.explored(v,a))return null
  if(!v.units.some(t=>t.side>0&&t.hp>0&&(!v.fog||M.explored(v,t))&&M.distance(a,t)<=13))return null
  const encode=formation(M,v,a.id)
  if(!encode)return null
  const x=encode(a)
  if(!x||!x[slot.hostile])return null
  const before=predict(x)
  if(before.fall<.16)return null
  const s=M.v4Visible(v),field=publicField(M,s)
  const cells=landings(M,s,a.id,{root:true})
  const root=cells.find(p=>same(p,a))
  if(!root||root.hold||root.special||!field.safe(root))return null
  const r=M.stats(me)
  const targets=s.units.filter(t=>t.side>0&&t.hp>0&&field.safe(t)&&
    M.distance(a,t)<=r.reach&&M.sight(s,a,t,field.tiles))
  let best
  for(const p of cells){
    if(p.hold||p.special||same(p,a)||!field.safe(p)||p.cost>root.cost||M.distance(a,p)>2)continue
    // Keep the weapons previously in range and all their visible targets.
    if(targets.some(t=>!M.sight(s,p,t,field.tiles)||r.attacks.some(w=>
      M.distance(a,t)<=w.reach&&M.distance(p,t)>w.reach)))continue
    const y=encode(p)
    if(!y)continue
    const after=predict(y)
    if(!admit(before,after,x,y))continue
    const benefit=gain(before,after)
    if(!best||benefit>best.benefit)best={a:{kind:'move',id:a.id,x:p.x,y:p.y,z:0},after,benefit,y}
  }
  return best?{prior:a,before,x,...best}:null
}
export function adapter(parent,model){
  const predict=predictor(model)
  return (M,ctx,base,record)=>{
    const pending=[],start=parent(M,{...ctx,notify:e=>pending.push(e)},base,record)
    let used=false
    return initial=>{
      let driver=start(initial)
      return {next(v=initial){
        driver??=base(v)
        const a=driver.next(v)
        const choice=!used&&inspect(M,v,a,predict)
        if(choice){
          used=true
          driver=null
          pending.length=0
          ctx.notify({stage:'zone',action:choice.a,round:v.round,choice})
          return choice.a
        }
        for(const e of pending)ctx.notify(e)
        pending.length=0
        return a
      }}
    }
  }
}
