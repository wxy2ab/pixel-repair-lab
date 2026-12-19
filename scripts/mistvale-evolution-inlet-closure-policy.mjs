// Only a protected current position is passed to a tactical driver. Turn
// and command indices are offline search interventions, not policy inputs.
import assert from 'node:assert/strict'
import {visible} from './mistvale-evolution-harbor-clear.mjs'
import {masked} from './mistvale-evolution-relief-mask.mjs'
import {landings} from './mistvale-evolution-contact-field.mjs'
import {publicField} from './mistvale-evolution-detach-lanes.mjs'
import {revised} from './mistvale-evolution-inlet-polish-play.mjs'
import {assault} from './mistvale-evolution-inlet-closure-assault.mjs'

export const tactics=['volley','rush','finish','advance','rotate','retreat','wall','cover']
const ground=u=>u.hp>0&&!u.z&&!u.guard&&!u.transport
const front=(P,u)=>['line','armor'].includes(P.formation(u))
// Reprice the lord's possible landing and one follow-up guard at each
// actual step. A distant, mobile enemy is a weaker threat than a ready shot.
export function danger(P,s,chief,allies,foes){
  const adjacent=allies.filter(u=>P.distance(u,chief)===1)
  const shields=adjacent.filter(u=>front(P,u))
  let sum=0,peak=0
  for(const v of foes){
    const stats=P.stats(v),d=P.distance(v,chief)
    if(d>stats.mp+stats.reach)continue
    let high=0
    for(const w of stats.attacks){
      const steps=Math.max(0,d-w.reach)
      if(steps>stats.mp)continue
      const covered=!w.magic&&w.reach>1&&shields.some(u=>P.canScreen(v,chief,u))
      const impact=(w.damage*w.strikes)*(covered?.68:1)/(1+steps*.38)
      high=Math.max(high,impact)
    }
    peak=Math.max(peak,high)
    sum+=high
  }
  const heal=adjacent.some(u=>P.stats(u).heal>0)
  return .65*sum+.35*peak-.11*P.evasion(s,chief)-4*Number(heal)-2.2*shields.length
}
function defend(P,s,mode,used){
  const alive=s.units.filter(ground),chief=alive.find(u=>!u.side&&u.type==='leader')
  if(!chief)return
  const allies=alive.filter(u=>!u.side&&u!==chief)
  const foes=alive.filter(u=>u.side&&(!s.fog||P.explored(s,u)))
  if(!foes.some(u=>P.distance(u,chief)<=P.stats(u).reach+P.stats(u).mp+1))return
  const field=publicField(P,s),initial=danger(P,s,chief,allies,foes)
  const moveChief=mode==='retreat'&&!used.size
  const pool=moveChief?[chief]:allies.filter(u=>front(P,u)||P.stats(u).heal>0)
  let best
  for(const u of pool){
    if(used.has(u.id)||u.acted||!u.mp||P.distance(u,chief)>u.mp+1)continue
    for(const p of landings(P,s,u.id,{root:true})){
      if(p.z||p.hold||p.special||!field.safe(p)||!moveChief&&P.distance(p,chief)!==1)continue
      const at={...u,x:p.x,y:p.y}
      const after=moveChief?danger(P,s,at,allies,foes):danger(P,s,chief,allies.map(v=>v===u?at:v),foes)
      const score=initial-after-.21*p.cost
      if(score>(moveChief?4:1)&&(!best||score>best.score))best={score,action:P.v11Orders.move(u,p)}
    }
  }
  return best?.action
}
export function tactic(M,ctx,base,method){
  assert.ok(tactics.includes(method))
  if(method==='rush'||method==='volley')return assault(M,ctx,base,method)
  if(method!=='retreat'&&method!=='wall')
    return live=>revised(()=>base,[{round:live.round,method}])(M,ctx,base,()=>{})(live)
  const P=masked(visible(M))
  return live=>{
    const used=new Set()
    let driver
    return {next(v=live){
      if(!driver&&used.size<2){
        const action=defend(P,P.v4Visible(v),method,used)
        if(action){
          used.add(action.id)
          ctx.notify({stage:'closure',why:method,round:v.round,action})
          return action
        }
      }
      driver??=base(v)
      return driver.next(v)
    }}
  }
}
export function change(build,edits){
  const schedule=new Map(edits.map(e=>[e.round,e]))
  assert.equal(edits.length,schedule.size)
  return (M,ctx,base,record)=>{
    const ordinary=build(M,ctx,base,record)
    return live=>{
      const point=schedule.get(live.round)
      if(!point)return ordinary(live)
      let driver=point.step?ordinary(live):null,n=0
      return {next(v=live){
        if(n++===point.step)driver=tactic(M,ctx,ordinary,point.method)(v)
        return driver.next(v)
      }}
    }
  }
}
