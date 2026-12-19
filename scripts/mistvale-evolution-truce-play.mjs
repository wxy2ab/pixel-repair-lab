// One observable commitment per game. The stage after it is re-evaluated
// on the live board; no saved opponent action or attack calendar is used.
import {masked} from './mistvale-evolution-relief-mask.mjs'
import {staged} from './mistvale-evolution-maneuver-stage.mjs'
import {finish} from './mistvale-evolution-detach-policy.mjs'
import {lanes,publicField} from './mistvale-evolution-detach-lanes.mjs'
import {replies} from './mistvale-evolution-crossfire-policy.mjs'
import {screen} from './mistvale-evolution-concert-post.mjs'
import {shelter} from './mistvale-evolution-concert-shelter.mjs'
import {evaluate} from './mistvale-evolution-adapt-situation.mjs'
import {changes} from './mistvale-evolution-adapt-play.mjs'

const chief=s=>s.units.find(u=>!u.side&&u.type==='leader'&&u.hp>0)
const front=(P,t)=>['armor','line'].includes(P.formation(t))
const xy=t=>({x:t.x,y:t.y,z:0})
export function candidate(a){
  return a.kind==='attack'||a.kind==='use'&&['elixir','tailwind'].includes(a.item)
}
export function point(P,live,a){
  if(live.gold.length<3||!candidate(a))return null
  const s=P.v4Visible(live),boss=chief(s)
  if(!boss||boss.z||boss.transport)return null
  const cap=P.townLimits(s).actions
  const hit=a.kind==='attack',target=hit&&s.units.find(t=>t.id===a.target&&t.side&&t.type==='leader')
  // On an unrestricted market one runner can cross the entire map.
  // On a limited market a refill is often only a normal deployment.
  if(hit?!target:cap)return null
  const opponents=s.units.filter(u=>u.side&&u.hp>0&&!u.z)
  const visible=new Set(opponents.map(u=>u.side))
  if(!s.fog&&visible.size<2)return null
  const field=publicField(P,s)
  if(!field.safe(boss))return null
  const actor=s.units.find(t=>!t.side&&t.id===a.id)
  if(!actor)return null
  const friends=s.units.filter(t=>!t.side&&!t.z&&t.hp>0&&t.id!==boss.id)
  const home=friends.filter(t=>P.distance(t,boss)<=3)
  const guards=home.filter(t=>front(P,t)&&t.hp>=.4*P.stats(t).hp)
  const near=opponents.filter(t=>P.distance(t,boss)<=P.stats(t).reach+2*P.stats(t).mp)
  const threats=replies(P,s,[boss.id],field)
  const direct=threats.filter(t=>!target||t.side!==target.side)
  const damage=direct.reduce((v,t)=>v+t.damage,0)
  const saved=Object.fromEntries(['elixir','tailwind','skyhorn','potion'].map(k=>[k,s.bag[k]??0]))
  let kill=0,loss=0
  if(target){
    const forecast=P.preview(s,a.id,a.target,a.attack)
    if(!forecast)return null
    const odds=P.exchangeOdds(actor,target,forecast)
    kill=odds.kill;loss=odds.loss
  }
  return {round:s.round,action:a,cap,players:s.gold.length,fog:!!s.fog,kind:hit?'attack':a.item,
    target:target?.side??null,visible:visible.size,others:new Set(near.filter(t=>!target||t.side!==target.side).map(t=>t.side)).size,
    hp:boss.hp,ratio:boss.hp/P.stats(boss).hp,evade:P.evasion(s,boss),cover:guards.length,
    support:home.length,ready:home.filter(t=>t.mp&&!t.acted).length,army:friends.length,
    attackers:direct.length,damage,threat:damage/boss.hp,gold:s.gold[0],points:s.commands?.[0]?.points??0,
    spent:!!s.commands?.[0]?.used,stored:saved,away:P.distance(boss,actor),kill,loss}
}

// While breaking off, suppress threats to the leader, without a second
// long-range expedition. Reprice both retaliation and allies after each hit.
export function intercept(P,v){
  const s=P.v4Visible(v),lord=chief(s)
  if(!lord)return null
  const field=publicField(P,s)
  const risks=replies(P,s,[lord.id],field).slice(0,3)
  let best
  for(const r of risks){
    const t=s.units.find(u=>u.id===r.id)
    if(!t||t.type==='leader')continue
    for(const e of lanes(P,s,t,field,true)){
      const {id,p,loss,kill,taken}=e
      if(loss>.18||P.distance(lord,p)>5)continue
      const score=e.dealt+kill*(12+r.damage)-taken-20*loss-.22*p.cost
      if(score<=3||score<=(best?.score??0))continue
      best={score,move:p.hold?null:{kind:'move',id,...xy(p)},attack:{kind:'attack',id,target:t.id,attack:e.attack}}
    }
  }
  return best
}

export function rearguard(P,s,lord,state,sent){
  const q=state.deployment
  if(q&&state.strong&&['front','guard','recover'].includes(q.role)&&
     P.distance(q.action,lord)<=3&&!sent.has(q.action.id))return q.action
  return null
}

export function truce(M,ctx,intent,select,record=()=>{}){
  const P=masked(M)
  let buffer=[]
  const team={...ctx,notify:e=>buffer.push(e)}
  const base=finish(M,team,staged(P,team,intent,'both'),()=>{})
  let log=null,last=null
  return live=>{
    const round=live.round,driver=base(live)
    let end=null,pending=null,hired=0,remaining=0,steps=0,turn=null,done=false
    const sent=new Set()
    function keep(a){
      for(const e of buffer)ctx.notify(e)
      buffer=[]
      return a
    }
    function send(action,reason){
      const e={round,action,stage:'truce',reason}
      turn.sent.push(e)
      ctx.notify(e)
      return action
    }
    return {next(v=live){
      if(!end){
        const a=driver.next(v)
        if(!log&&candidate(a)){
          const forecast=point(P,v,a)
          if(forecast){
            const mode=select(forecast)
            if(!['base','shield','wait'].includes(mode))throw Error('Unknown truce action')
            log={forecast,mode,turns:[]}
            record(log)
            if(mode==='wait'){
              // Discard the rest of the queued advance, retain supplies.
              // Releasing other units to attack home threats is still legal.
              buffer=[]
              end={kind:'end'}
              remaining=2
            }
          }
        }
        if(!end){
          if(!log||log.mode==='base'||round>=log.forecast.round+3||a.kind!=='end')return keep(a)
          end=keep(a)
        }
      }
      if(done||steps++>=18)return end
      if(!turn){
        const next=evaluate(P,v,last)
        turn={round,change:changes(last,next),teams:next.teams,zones:next.zones,
          roles:next.roles.map(t=>[t.id,t.role,t.partner??null]),sent:[]}
        log.turns.push(turn)
        last=next
      }
      if(pending){
        const a=pending
        pending=null
        if(P.preview(P.v4Visible(v),a.id,a.target,a.attack))return send(a,'intercept')
        remaining=0
      }
      if(remaining){
        const q=intercept(P,v)
        if(q){
          remaining--
          if(q.move)pending=q.attack
          return send(q.move??q.attack,'intercept')
        }
        remaining=0
      }
      const s=P.v4Visible(v),lord=chief(s)
      if(!lord||lord.z||lord.transport)return end
      if(!sent.size){
        const state=turn.sent.length?evaluate(P,v):last
        const a=rearguard(P,s,lord,state,sent)
        if(a&&P.moves(v,a.id,false).some(t=>!t.z&&t.x===a.x&&t.y===a.y)){
          sent.add(a.id)
          return send(a,'guard')
        }
      }
      if(lord.hp+9<=P.stats(lord).hp){
        if(P.usable(s,lord,'potion'))return send({kind:'use',id:lord.id,item:'potion'},'heal')
        const action=P.v11Orders.craft(s,'potion',4)
        if(action&&P.economy.quote(s,action))return send(action,'heal')
      }
      const plan=screen(P,s,lord)
      const alarm=last.teams.some(t=>t.intent==='lord')||!P.townLimits(s).actions
      if(hired<(alarm?2:1)&&steps<=13){
        const q=plan.recruit()
        if(q&&(alarm||q.action.kind==='recruit'&&s.gold[0]>=q.cost+10)){
          if(q.action.kind==='recruit')hired++
          if(q.action.kind!=='economy'||P.economy.quote(s,q.action))return send(q.action,'screen')
        }
      }
      const pool=s.commands?.[0]
      if(pool&&!pool.used&&pool.points>=M.commandTypes.ward.cost&&M.recipients(s,lord.id,'ward').length)
        return send({kind:'order',id:lord.id,order:'ward'},'ward')
      done=true
      const move=shelter(P,v)?.move??(alarm?plan.retreat()?.action:null)
      if(move)return send(move,'shelter')
      return end
    }}
  }
}
