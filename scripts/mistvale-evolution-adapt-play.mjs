// Every round re-evaluate visible pressure, cover and partners. Never
// carry a destination or target id from one decision window to the next.
import {evaluate} from './mistvale-evolution-adapt-situation.mjs'
import {masked} from './mistvale-evolution-relief-mask.mjs'
import {staged} from './mistvale-evolution-maneuver-stage.mjs'
import {finish,opening} from './mistvale-evolution-detach-policy.mjs'
import {following} from './mistvale-evolution-pressure-hold.mjs'
import {conserve} from './mistvale-evolution-relief-hard-aim.mjs'

export function posture(state,players,variant){
  const {roles,teams,zones,defending}=state
  const zone=zones[0]
  const imminent=teams.some(t=>t.intent==='lord')
  const contested=teams.filter(t=>t.seen&&t.press>=.38).length>1
  const urgent=imminent||contested||!!zone?.firing
  const protect=!!(defending&&state.strong&&state.move&&
    (urgent||state.deployment.after.screens>state.deployment.before.screens||
     state.deployment.after.evasion>=state.deployment.before.evasion+5))
  const prepare=variant==='reserve'&&players>=3&&roles.length>=6&&
    !!zone&&zone.step<=4&&!urgent&&state.round>=5
  return {protect,prepare,imminent,contested}
}
export function supply(M,s,state){
  // Prices and the remaining town action are checked by the native shop.
  // Only direct crafting is allowed here, never sale or purchase chains.
  if(s.bag.tailwind||s.gold[0]<18||!state.roles.some(r=>r.reach>=2))return
  const proposal=M.v11Orders.craft(s,'tailwind',18)
  if(proposal?.op==='craft')return proposal
}
export function changes(a,b){
  if(!a)return {partners:0,roles:0,redirect:false,intent:0}
  const roles=new Map(a.roles.map(t=>[t.id,t])),teams=new Map(a.teams.map(t=>[t.side,t]))
  const count=key=>b.roles.filter(t=>roles.has(t.id)&&roles.get(t.id)[key]!==t[key]).length
  const x=a.zones[0],y=b.zones[0]
  const redirect=!!(x&&y&&(x.side!==y.side||x.own.x!==y.own.x||x.own.y!==y.own.y))
  return {partners:count('partner'),roles:count('role'),redirect,
    intent:b.teams.filter(t=>teams.has(t.side)&&teams.get(t.side).intent!==t.intent).length}
}
export function adapt(M,ctx,intent,variant,record){
  if(!['guard','reserve','observe'].includes(variant))throw Error('Unknown strategy')
  const P=masked(M)
  const base=staged(P,ctx,intent,'both')
  let last=null,banked=null
  const controller=live=>{
    const state=evaluate(P,live,last)
    const note={round:state.round,zones:state.zones,teams:state.teams,change:changes(last,state),
      roles:state.roles.map(r=>[r.id,r.role,r.partner??null]),suggestion:state.deployment,
      sent:[],bank:false,release:false}
    record(note)
    last=state
    const s=P.v4Visible(live)
    const strategy=posture(state,s.gold.length,variant)
    note.plan=strategy
    const guard=variant!=='observe'&&strategy.protect
    const ready=strategy.prepare&&!(banked!==null&&live.round-banked>=2)
    const make=ready?supply(M,s,state):null
    // Let the unmodified commander act on immediate lethal opportunities.
    // The outer finish() checks before calling this driver's first next().
    const reserve=ready&&!opening(P,s)
    if(!reserve&&banked!==null){note.release=true;banked=null}
    const save=!!(reserve&&(make||s.bag.tailwind||s.commands?.[0]?.points>=2))
    if(save){note.bank=true;banked??=live.round}
    function view(v){
      if(!save)return v
      const q=conserve(v)
      // Withhold one refill for the next engagement. The live engine
      // retains the real inventory and validates every order.
      if(!q.bag.tailwind)return q
      return {...q,bag:{...q.bag,tailwind:q.bag.tailwind-1}}
    }
    let driver=base(view(live)),prepared=false,held=false
    const send=(action,stage)=>{
      note.sent.push({stage,action})
      ctx.notify({action,round:state.round,stage})
      return action
    }
    return {next(v=live){
      if(save&&make&&!prepared){
        prepared=true
        if(M.economy.quote(M.v4Visible(v),make)){
          driver=null
          return send(make,'adapt-stock')
        }
      }
      if(guard&&!held){
        const a=state.move,u=v.units.find(t=>!t.side&&t.id===a.id)
        if(u&&!u.acted&&M.moves(v,a.id,false).some(p=>!p.z&&p.x===a.x&&p.y===a.y)){
          held=true
          driver=null
          return send(a,'adapt-guard')
        }
      }
      const q=view(v)
      if(!driver&&!held)driver=ctx.fallback(q)
      driver??=following(M,ctx,{id:state.move.id,round:v.round},q,{planning:0,released:[]})
      return driver.next(q)
    }}
  }
  return finish(M,ctx,controller,()=>{})
}
