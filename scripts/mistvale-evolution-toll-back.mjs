import {masked} from './mistvale-evolution-relief-mask.mjs'
import {landings,place} from './mistvale-evolution-contact-field.mjs'
import {publicField} from './mistvale-evolution-detach-lanes.mjs'
import {replies} from './mistvale-evolution-crossfire-policy.mjs'
import {exposure} from './mistvale-evolution-concert-shelter.mjs'
import {situation} from './mistvale-evolution-toll-position.mjs'
import {control} from './mistvale-evolution-toll-driver.mjs'

// A castle is worth returning to only while there is still a legal hiring
// site. Plan a single ordinary move. Never assume the subsequent order.
export function returnPlan(P,v){
  const b=situation(P,v)
  if(!b)return
  const {s,lord}=b
  if(lord.acted||!lord.mp||s.gold[0]<10)return
  const home=P.mapOf(s).spawns.find(u=>u.type==='leader'&&!u.side&&!u.z)
  if(!home||!P.distance(lord,home)||P.distance(lord,home)>lord.mp)return
  const field=publicField(P,s)
  if(!field.safe(home)||field.tiles[home.y][home.x]!=='k')return
  const p=landings(P,s,lord.id,{root:true}).find(t=>!t.z&&t.x===home.x&&t.y===home.y)
  if(!p||P.defensePreview?.(s,lord,p)||P.wildAt?.(s,p))return
  const q=place(s,lord.id,p)
  const free=P.recruitCells(q).filter(t=>field.safe(t)).length
  if(!free)return
  const estimate=w=>exposure(replies(P,w,[lord.id],field),lord.hp)
  const after=estimate(q),before=estimate(s)
  if(after.fatal>.08||after.risk>.55*lord.hp||after.risk>before.risk+.32*lord.hp)return
  return {action:{kind:'move',id:lord.id,x:p.x,y:p.y,z:0},gold:s.gold[0],hp:lord.hp,free,after,before}
}
export function back(M,ctx,intent,model,record){
  const P=masked(M)
  let departed=null
  const normal=control(M,{...ctx,notify:e=>{
    if(e.stage==='toll'&&e.reason==='move')departed=e.round
    ctx.notify(e)
  }},{intent},()=>{},model)
  return live=>{
    const round=live.round
    if(departed===null||round<=departed||round>departed+4)return normal(live)
    const q=returnPlan(P,live)
    if(!q)return normal(live)
    departed=null
    record({round,...q})
    let first=true,next
    return {next(v=live){
      if(first){
        first=false
        ctx.notify({round,action:q.action,stage:'toll-return'})
        return q.action
      }
      next??=normal(v)
      return next.next(v)
    }}
  }
}
