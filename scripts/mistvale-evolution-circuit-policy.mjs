// Improve a proposed volley without assuming a specific opponent order.
// Reuse the original shooter, weapon and target. Only the visible hex
// and possibly the need for a preliminary move may change.
import {staged} from './mistvale-evolution-maneuver-stage.mjs'
import {group,plans,choose} from './mistvale-evolution-maneuver-policy.mjs'
import {place,landings} from './mistvale-evolution-contact-field.mjs'
import {vector,project} from './mistvale-evolution-circuit-vector.mjs'

export function position(M,s,u,victim,attack,p,model){
  const at=p.hold?s:place(s,u.id,p),actor=at.units.find(t=>t.id===u.id)
  const odds=M.preview(at,actor.id,victim.id,attack)
  if(!odds)return
  const e=M.exchangeOdds(actor,victim,odds)
  const x=vector(M,at,actor,victim,attack,e)
  const [risk,death,harm]=project(model,x)
  // Charge immediate counters once. The model is conditional on keeping
  // the attacker alive, and estimates damage from what happens afterward.
  const immediate=e.dealt-e.taken+14*e.kill-15*e.loss
  const later=(1-e.loss)*(harm*Math.max(0,u.hp-e.taken)+15*death)
  const total=immediate-later
  if(!Number.isFinite(total))throw Error('Invalid predicted exchange')
  return {p:{x:p.x,y:p.y,z:p.z??0,cost:p.cost,hold:!!p.hold},
    risk,death,harm,immediate,later,total,dealt:e.dealt,taken:e.taken,kill:e.kill,loss:e.loss,
    cover:x[17],forward:x[34],close:x[31],physical:x[40]}
}
export function gain(base,other){
  if(other.kill+.06<base.kill||other.loss>base.loss+.025||other.dealt+2<base.dealt||
      other.immediate+2<base.immediate||other.later+1.3>base.later)return -Infinity
  const charge=.32*(other.p.cost-base.p.cost)+Number(base.p.hold)
  return other.total-base.total-charge
}
export function alter(M,team,t,model,minimum=1.6){
  const {s,chief,own,foes}=team,{id,target,attack}=t.attack
  const u=own.find(q=>q.id===id),victim=foes.find(q=>q.u.id===target)?.u
  if(!u?.mp||u===chief||u.acted||!victim||u.z||victim.z)return
  const menu=landings(M,s,id,{root:true}).filter(p=>!p.special&&!p.z&&
    M.distance(p,victim)<=M.stats(u).attacks[attack].reach)
  if(menu.length<=1)return
  const start=menu.find(p=>t.move?p.x===t.move.x&&p.y===t.move.y:p.hold)
  if(!start)return
  const base=position(M,s,u,victim,attack,start,model)
  if(!base||base.later<1.3)return
  let best
  for(const p of menu){
    if(p===start)continue
    const other=position(M,s,u,victim,attack,p,model)
    if(!other)continue
    const score=gain(base,other)
    if(score<minimum||best&&score<=best.score)continue
    const action=p.hold?t.attack:{kind:'move',id,x:p.x,y:p.y,z:0}
    best={action,attack:t.attack,base,other,score,role:t.role,original:t.move??t.attack}
  }
  return best
}
// Maintain focus only for the current volley. A public decision can be
// reconstructed from the same first-order event in an archived parent.
export function windowOf(M,model){
  let round,focus
  const moved=new Set()
  return (v,event,minimum)=>{
    if(event.stage!=='exchange')return
    if(round!==v.round){moved.clear();round=v.round;focus=undefined}
    const team=group(M,v,plans.volley)
    if(!team)throw Error('Volley outside contact')
    const a=event.action
    const t=a.kind==='attack'?{attack:a,move:null,role:event.role}:choose(M,v,team,plans.volley,focus,moved)
    if(!t||t.attack.id!==a.id||a.kind==='move'&&(!t.move||t.move.x!==a.x||t.move.y!==a.y))
      throw Error('Base volley no longer reproducible')
    focus=t.attack.target
    moved.add(t.attack.id)
    return alter(M,team,t,model,minimum)
  }
}
export function features(v,t){
  const x={players:v.gold.length,fog:+!!v.fog,eliminate:+(v.config?.victory==='eliminate'),score:t.score,
    archer:+(t.role==='archer'),line:+(t.role==='screen'),baseHold:+t.base.p.hold,endHold:+t.other.p.hold}
  for(const key of ['risk','death','harm','immediate','later','total','dealt','taken','kill','loss',
    'cover','forward','close','physical']){
    x[key]=t.base[key]
    x[key+'Delta']=t.other[key]-t.base[key]
  }
  return x
}
export function allows(rule,x){
  if(typeof rule==='boolean')return rule
  if(!rule||!Number.isFinite(rule.cut)||!rule.trees?.length)throw Error('Missing decision model')
  let sum=0
  for(let node of rule.trees){
    while(Array.isArray(node)){
      const v=x[node[0]]
      if(!Number.isFinite(v))throw Error('Unknown public decision feature')
      node=v<=node[1]?node[2]:node[3]
    }
    if(!Number.isFinite(node))throw Error('Invalid decision score')
    sum+=node
  }
  return sum/rule.trees.length>=rule.cut
}
export function circuit(M,ctx,model,observe=()=>{}){
  let intercept,decided=false
  const proxy={fallback:ctx.fallback,notify:e=>{intercept=e}}
  const base=staged(M,proxy,model.intent,'both')
  const inspect=windowOf(M,model.risk)
  return view=>{
    const driver=base(view)
    let pending=null
    return {next(v=view){
      if(pending){
        const {attack,role,side}=pending
        pending=null
        if(M.preview(M.v4Visible(v),attack.id,attack.target,attack.attack)){
          ctx.notify?.({round:v.round,role,side,stage:'finish',action:attack})
          return attack
        }
      }
      intercept=null
      const original=driver.next(v)
      if(!intercept)return original
      if(intercept.action!==original)throw Error('Base order changed')
      const pick=!decided&&inspect(v,intercept,model.minimum)
      if(!pick){ctx.notify?.(intercept);return original}
      decided=true
      const x=features(v,pick),accepted=allows(model.accept,x)
      observe({round:v.round,pick,x,accepted})
      if(!accepted){ctx.notify?.(intercept);return original}
      if(original.kind==='attack'&&pick.action.kind==='move')pending={...pick,side:intercept.side}
      // For an original move the staged driver holds the same pending
      // attack. It rechecks it after a new move and skips an acted unit.
      ctx.notify?.({...intercept,action:pick.action,stage:'adjust'})
      return pick.action
    }}
  }
}
