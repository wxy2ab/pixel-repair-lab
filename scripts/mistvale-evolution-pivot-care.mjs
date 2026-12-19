// One chance before the first committed salvo. A veteran is a unit seen
// alive on the previous friendly turn. No map identity or terminal labels.
import {finish,opening} from './mistvale-evolution-detach-policy.mjs'
import {publicField} from './mistvale-evolution-detach-lanes.mjs'
import {staged} from './mistvale-evolution-maneuver-stage.mjs'
import {masked} from './mistvale-evolution-relief-mask.mjs'
import {landings,place} from './mistvale-evolution-contact-field.mjs'

export function retained(before,after){
  return !!after&&after.target===before.target&&after.plan.slots>=before.slots-1&&
    after.plan.damage>=.9*before.damage
}
export function roster(M,v){
  return new Set(M.v4Visible(v).units.filter(u=>!u.side&&u.hp>0).map(u=>u.id))
}
const ready=u=>!u.side&&u.hp>0&&!u.z&&!u.transport&&!u.guard
function preview(M,s,a){
  const u=s.units.find(t=>t.id===a.id),t=s.units.find(t=>t.id===a.target)
  if(!u||!t||!ready(u)||!ready(t)||u.acted)return
  if(u!==t&&!M.sight(s,u,t,publicField(M,s).tiles))return
  return M.skillPreview(s,a.id,a.skill,a.target)
}
// Even the FIRST ply here is hypothetical. Use the public pathfinder
// instead of rebinding a projected position to the live legal-move overlay.
function forecast(M,s){
  const P=masked(M)
  const Q=Object.create(M,{moves:{value:(b,...args)=>P.moves(Object.create(b,{config:{value:b.config}}),...args)}})
  return opening(Q,s)
}
export function care(M,live,first,old){
  const s=M.v4Visible(live),own=s.units.filter(ready)
  const wounded=own.filter(t=>old.has(t.id)&&t.hp<=.6*M.stats(t).hp)
  const audit={wounded:wounded.length,healers:0,legal:0,considered:0,choice:null}
  if(!wounded.length)return audit
  const field=publicField(M,s),list=[]
  for(const u of own){
    if(u.acted||!field.safe(u))continue
    const spells=M.abilities(u).filter(k=>M.skills[k].kind==='heal')
    if(!spells.length)continue
    audit.healers++
    for(const p of landings(M,s,u.id,{root:true})){
      if(p.special||p.z||!field.safe(p))continue
      const board=p.hold?s:place(s,u.id,p),caster=board.units.find(t=>t.id===u.id)
      for(const id of wounded){
        const t=id===u?caster:id
        if(!field.safe(t)||t===caster&&!p.hold)continue
        for(const skill of spells){
          if(M.distance(caster,t)>M.skills[skill].reach||caster!==t&&!M.sight(s,caster,t,field.tiles))continue
          const offer=M.skillPreview(board,u.id,skill,t.id)
          if(!offer||!(offer.amount>=8)||(offer.selfCost??0)>=u.hp)continue
          const r=M.stats(t),gain=Math.min(offer.amount,r.hp-t.hp)
          if(gain<8)continue
          const score=gain*(1-t.hp/r.hp)+.6*r.reach+4*(t.type==='leader')-(offer.selfCost??0)-.3*p.cost
          list.push({score,hp:t.hp,max:r.hp,gain,move:p.hold?null:{kind:'move',id:u.id,x:p.x,y:p.y,z:0},
            heal:{kind:'skill',skill,id:u.id,target:t.id},board})
        }
      }
    }
  }
  audit.legal=list.length
  for(const {board,...candidate} of list.sort((a,b)=>b.score-a.score)){
    audit.considered++
    // Do not grant the prospective healing or roll any effects. Remove the
    // caster's action conservatively and keep the actual occupied square.
    const next={}
    for(const k of Object.keys(board))if(k!=='rng'&&k!=='seed'&&k!=='units')next[k]=board[k]
    next.units=board.units.map(t=>t.id===candidate.heal.id?{...t,acted:true,mp:0}:t)
    const after=forecast(M,next)
    if(!retained(first,after))continue
    audit.choice={...candidate,after:{target:after.target,damage:after.plan.damage,slots:after.plan.slots}}
    break
  }
  return audit
}

export function careDriver(M,ctx,intent,log){
  const base=staged(masked(M),ctx,intent,'both')
  let prior=new Set(),offered=false,first,held
  const buffered={...ctx,notify:event=>{
    if(first&&event.stage.startsWith('salvo-'))held=event
    else ctx.notify(event)
  }}
  const original=finish(M,buffered,base,e=>{
    if(!offered){offered=true;first=e}
    else log.salvo.push(e)
  })
  return live=>{
    const old=prior
    if(!offered)prior=roster(M,live)
    let turn=original(live),pending
    const issue=(action,stage)=>{ctx.notify({round:live.round,stage,action});return action}
    return {next(v=live){
      if(pending){
        const a=pending
        pending=null
        if(preview(M,M.v4Visible(v),a))return issue(a,'care-heal')
        log.skipped=true
      }
      if(!turn)turn=finish(M,ctx,z=>ctx.fallback(z),e=>log.salvo.push(e))(v)
      const action=turn.next(v)
      if(!first)return action
      if(!held||held.action!==action)throw Error('Uncommitted first salvo')
      const point=first,event=held
      first=held=null
      const test=care(M,v,point,old)
      log.probe={first:point,original:action,...test}
      if(!test.choice){ctx.notify(event);log.salvo.push(point);return action}
      const {move,heal}=test.choice
      turn=null
      if(move){pending=heal;return issue(move,'care-move')}
      if(!preview(M,M.v4Visible(v),heal))throw Error('Illegal heal')
      return issue(heal,'care-heal')
    }}
  }
}
