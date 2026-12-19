// A contact-only control. Use the current screen if it is already in
// place, including a spent front. Never spend an attack twice.
import {allowed} from './mistvale-evolution-fork-push.mjs'
import {matrix} from './mistvale-evolution-role-matrix.mjs'
import {engage,liveStrike} from './mistvale-evolution-duty-engage.mjs'
import {roster} from './mistvale-evolution-duty-roster.mjs'
import {lineStrike,followLine} from './mistvale-evolution-duty-support.mjs'

export function executePair(M,plan,roles,{fallback,notify},live){
  const {round}=live
  const stages=[...plan.moves.map(a=>a.id===plan.gun?'rear':'guard'),
    'fire','counterpress','medic','harrier']
  let driver,cursor=0
  return {next(v=live){
    while(cursor<stages.length){
      const i=cursor++,stage=stages[i]
      const at=(id,p)=>v.units.find(u=>!u.side&&u.hp>0&&u.id===id&&!M.distance(u,p))
      const gun=at(plan.gun,plan.rear)
      let action,extra={}
      if(i<plan.moves.length){
        action=plan.moves[i]
        if(!allowed(M,v,action)||stage==='guard'&&!gun)break
      }else{
        if(!gun||!at(plan.guard,plan.front))break
        if(stage==='fire'){
          const s=M.v4Visible(v)
          const pair=matrix(M,s).pairs.find(p=>p.a===plan.gun&&p.b===plan.target)
          const shot=liveStrike(M,s,gun,pair)
          if(!shot)break
          extra={shot}
          action=shot.action
        }else if(stage==='counterpress'){
          const shot=lineStrike(M,v,plan,roles,plan.guard)
          if(!shot)continue
          extra={shot}
          action=shot.action
        }else{
          const support=followLine(M,v,plan,roles,stage)
          if(!support||!allowed(M,v,support.action))continue
          extra={support}
          action=support.action
        }
      }
      notify({round,action,stage,...extra,...i===0?{plan,roles,x:plan.x}:{}})
      return action
    }
    cursor=stages.length
    driver??=fallback(v)
    return driver.next(v)
  }}
}

export function volley(M,{fallback,notify},model,mode='volley',decide=()=>true){
  let old=[],focus=null,start=null,stop=false
  return live=>{
    const {round}=live
    if(stop||round<2||(start===null?round>24:round>=start+5))return fallback(live)
    const roles=roster(M,live,null,old)
    old=roles
    const plan=engage(M,live,roles,focus)
    if(!plan)return fallback(live)
    if(start===null&&!decide(plan.x)){stop=true;return fallback(live)}
    return executePair(M,plan,roles,{fallback,notify:event=>{
      const opening=start===null
      start??=round
      focus={gun:plan.gun,guard:plan.guard,target:plan.target}
      notify?.({...event,opening})
    }},live)
  }
}
