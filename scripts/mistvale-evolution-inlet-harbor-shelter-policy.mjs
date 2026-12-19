// Give the incumbent the entire turn and all of its money. Only a declared
// end can be delayed, for one free commander move after a public kill.
import {visible} from './mistvale-evolution-harbor-clear.mjs'
import {masked} from './mistvale-evolution-relief-mask.mjs'
import {control} from './mistvale-evolution-inlet-field.mjs'
import {confirmed,eligible} from './mistvale-evolution-inlet-harbor-policy.mjs'

export function freeStep(P,v,s,c){
  const u=c.chief
  if(!u||u.hp<=0||u.acted||u.guard||u.transport||u.z||!u.mp)return {reason:'spent'}
  const d=P.distance,home=P.mapOf(s).spawns.find(t=>t.type==='leader'&&!t.side)
  const hide=!!s.fog&&home&&d(home,u)<8
  const margin=p=>Math.min(16,...c.foes.map(f=>{
    const r=c.range.get(f)
    return d(p,f)-2*r.mp-r.reach
  }))
  if(!hide&&margin(u)>0)return {reason:'clear'}
  const value=p=>margin(p)*2+(hide?Math.min(12,d(p,home))*2.5:0)+
    .1*P.evasion(s,{...u,x:p.x,y:p.y})+c.line.filter(a=>a.hp>0&&d(a,p)===1).length*1.25
  const p=P.moves(v,u.id,true).filter(p=>!p.z&&p.path?.length&&(!s.fog||
    P.explored(s,p)&&p.path.every(x=>P.explored(s,x)))).sort((a,b)=>value(b)-value(a))[0]
  if(!p||value(p)<value(u)+2||margin(p)<Math.min(margin(u),0))return {reason:'stay'}
  return {reason:hide?'leave-home':'evade',action:P.v11Orders.move(u,p)}
}
// Keep the original controller's end notification paired with its original
// command even after inserting one move. Never call the same turn twice.
export function deferEnd(next,pending,notify,intervene){
  let deferred
  const release=a=>{
    for(const event of pending.splice(0))notify(event)
    return a
  }
  return v=>{
    if(deferred){const a=deferred;deferred=null;return release(a)}
    const a=next(v)
    if(a.kind==='end'){
      const move=intervene(v)
      if(move){deferred=a;return move}
    }
    return release(a)
  }
}
export function shelter(M,ctx,base,record,player){
  const P=masked(visible(M)),pending=[]
  const prior=control(M,{...ctx,notify:t=>pending.push(t)},base,record,player,()=> 'prior')
  let watch,start,moved=false
  return live=>{
    const turn=prior(live)
    const next=deferEnd(v=>turn.next(v),pending,t=>ctx.notify(t),v=>{
      if(!start||moved||v.round>start+1)return
      const s=P.v4Visible(v),{reason,action}=freeStep(P,v,s,P.v7Context(s))
      record({stage:'shelter-end',round:v.round,reason})
      if(!action)return
      moved=true
      ctx.notify({stage:'shelter',round:v.round,action,why:reason,funds:P.v11Orders.funds(s),stock:s.bag.skyhorn||0})
      return action
    })
    return {next(v=live){
      if(watch){
        if(confirmed(P,P.v4Visible(v),watch)){
          start=v.round
          record({stage:'harbor-start',round:start,side:watch.side})
        }
        watch=null
      }
      const a=next(v)
      if(!start&&a.kind==='attack'&&eligible(P,v)){
        const target=P.v4Visible(v).units.find(t=>t.id===a.target&&t.side&&t.type==='leader'&&t.hp>0)
        if(target)watch={id:target.id,side:target.side,x:target.x,y:target.y,z:target.z}
      }
      return a
    }}
  }
}
