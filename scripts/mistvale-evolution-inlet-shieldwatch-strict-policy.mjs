// A short preparation phase BEFORE the existing turn planner. Both
// executions share the public alarm and preserve the same attack reserve.
import {visible} from './mistvale-evolution-harbor-clear.mjs'
import {masked} from './mistvale-evolution-relief-mask.mjs'
import {situation} from './mistvale-evolution-toll-position.mjs'
import {order,inspire} from './mistvale-evolution-cairn-shelter.mjs'
import {fill} from './mistvale-evolution-cairn-formation.mjs'
import {control} from './mistvale-evolution-inlet-field.mjs'

const preparations=['escort','muster']
export function enabled(P,v){
  return [3,4].includes(v.config.sides)&&v.config.victory==='leaders'&&!P.townLimits(v).actions&&v.round>=5&&v.round<=13
}
export function alarm({x,hit,dead,risk}){
  if(x.direct||risk>=.5||dead>=.10||hit>=.16)return 'alert'
  if(x.wind||x.third&&x.guard===0)return 'approach'
  if(x.fog&&x.round>=7&&x.move<=6&&x.guard===0&&x.adj<3)return 'exposed'
  return null
}
export function reserve(funds){
  // At least the cost of a repeat, or as much as possible if poorer.
  return Math.min(funds,Math.max(70,funds-30))
}
function guard(P,u){
  return ['line','armor'].includes(P.formation(u))||P.abilities(u).includes('ward')||
    ['guard','magicDefense','physicalDefense'].includes(P.auraOf(u)?.stat)
}
function cast(P,b){
  for(const u of b.friends){
    if(u.acted||P.distance(u,b.lord)>2)continue
    for(const skill of ['ward','veil']){
      if(P.skillPreview(b.s,u.id,skill,b.lord.id))return {kind:'skill',id:u.id,target:b.lord.id,skill}
    }
  }
}
export function bolster(P,b,keep){
  const {s,lord:u}=b
  const type=P.stats(u).hp-u.hp>=12?'potion':!u.tonic?'oakbalm':null
  if(!type)return
  if(s.bag[type])return P.usable(s,u,type)?P.v11Orders.item(u,type):undefined
  if(P.v11Orders.funds(s)>keep)return P.v11Orders.craft(s,type,keep)
}
function picture(P,b){
  const near=b.friends.filter(u=>P.distance(u,b.lord)===1)
  return {adjacent:near.length,guards:near.filter(u=>guard(P,u)).length,
    money:b.s.gold[0],funds:P.v11Orders.funds(b.s),hp:b.lord.hp}
}
function shieldwatch(M,ctx,base,record,player,method){
  if(!preparations.includes(method))throw Error('Unknown defense')
  const P=masked(visible(M))
  let finished=false
  const incumbent=control(M,ctx,base,t=>{
    if(t.stage==='decision')finished=true
    record(t)
  },player,()=> 'prior')
  return live=>{
    if(finished||!enabled(P,live))return incumbent(live)
    let main,forecast,reason,keep,sent=0,positioned=false,helped=false
    function nextStep(v){
      const b=situation(P,v)
      if(!b)return
      const {lord,s,friends}=b,view=picture(P,b)
      if(!forecast){
        forecast=order(P,b,player.risk)
        reason=alarm(forecast)
        const {x,hit,dead,risk}=forecast
        keep=reserve(view.funds)
        record({stage:'shieldwatch-alert',round:s.round,reason,hit,dead,risk,near:x.near,visible:x.visible,...view,keep})
      }
      if(!reason)return
      const issue=(a,why)=>{
        sent++
        ctx.notify({stage:'shieldwatch',round:s.round,action:a,why,reason,method,keep,...view})
        return a
      }
      if(!positioned&&view.adjacent<4&&view.guards<2){
        // Recruit at the fort without displacing the offensive force.
        if(method==='muster'&&view.funds>keep){
          const a=fill(P,v,b,keep)
          if(a){
            if(a.kind==='recruit')positioned=true
            return issue(a,'reinforce')
          }
        }
        // Existing soldiers first. Never divert a promoted shooter.
        const defenders=friends.filter(u=>guard(P,u)&&!P.promotable(u)&&P.stats(u).reach<=1)
        const slot=screenSlot(P,v,b,forecast,defenders)
        positioned=true
        if(slot){
          record({stage:'candidate-screen',...slot,round:s.round})
          return issue(slot.action,'close')
        }
      }
      if(!helped){
        const a=cast(P,b)
        if(a){helped=true;return issue(a,'cover')}
        if(method==='muster'){
          const a=inspire(P,b)
          if(a){helped=true;return issue(a,'anchor')}
        }else{
          const a=bolster(P,b,keep)
          if(a){if(a.kind==='use')helped=true;return issue(a,'protection')}
        }
        helped=true
      }
      const pool=s.commands[0]
      if(!pool.used&&pool.points>=P.commandTypes.ward.cost&&(b.direct||forecast.dead>=.18)&&
        P.recipients(s,lord.id,'ward').length)return issue({kind:'order',order:'ward',id:lord.id},'ward')
    }
    return {next(v=live){
      if(!main){
        const a=sent<18&&nextStep(v)
        if(a)return a
        const b=situation(P,v)
        if(sent&&b)record({stage:'shieldwatch-handoff',round:v.round,sent,...picture(P,b)})
        main=incumbent(v)
      }
      const a=main.next(v)
      if(sent&&a.kind==='end'){
        const b=situation(P,v)
        if(b)record({stage:'shieldwatch-end',round:v.round,...picture(P,b)})
      }
      return a
    }}
  }
}
// A known firing point must have a physical weapon, a clear line and a
// suitable protector on the exact ray. With unknown attackers in fog,
// evaluate a hypothetical range-two shot along each public approach.
export function possible(P,b,forecast){
  const {s,lord:l,foes}=b,d=P.distance
  const axes=[]
  for(const z of forecast.threats){
    const f=foes.find(t=>t.u.id===z.id),w=f?.r.attacks[z.attack]
    if(w&&!w.magic&&d(z,l)>=2&&P.inReach(s,z,l,w.reach))
      axes.push({...z,z:0,weight:25+30*z.kill,source:'forecast'})
  }
  const rivals=foes.filter(t=>t.r.attacks.some(w=>!w.magic&&w.reach>=2))
    .map(t=>({p:t.u,reach:Math.max(...t.r.attacks.filter(w=>!w.magic).map(w=>w.reach))}))
  if(!rivals.length&&s.fog){
    for(const p of P.mapOf(s).spawns.filter(t=>t.type==='leader'&&t.side))rivals.push({p,reach:2,guess:true})
  }
  const occupied=p=>s.units.some(u=>u.hp>0&&!d(p,u))
  for(const {p,reach,guess} of rivals){
    const candidates=[]
    for(let x=l.x-reach;x<=l.x+reach;x++)for(let y=l.y-reach;y<=l.y+reach;y++){
      const t={x,y,z:0}
      if(x<0||y<0||x>=P.mapOf(s).w||y>=P.mapOf(s).h||d(l,t)<2||d(l,t)>reach)continue
      if(s.fog&&!P.explored(s,t)||d(t,p)&&occupied(t)||!P.inReach(s,t,l,reach))continue
      candidates.push({...t,weight:(guess?1:5)/(1+d(p,t)),source:guess?'spawn':'bearing'})
    }
    axes.push(...candidates.sort((a,b)=>b.weight-a.weight).slice(0,3))
  }
  return axes
}
export function screenSlot(P,v,b,forecast,defenders){
  const {s,lord}=b,d=P.distance,axes=possible(P,b,forecast)
  let best
  for(const u of defenders){
    if(!u.mp||u.acted||!['armor','line'].includes(P.formation(u))||d(u,lord)>u.mp+1)continue
    if(axes.some(t=>P.canScreen(t,lord,u)))continue
    for(const p of P.moves(v,u.id,true)){
      if(p.z||!p.path?.length||d(p,lord)!==1||s.fog&&(!P.explored(s,p)||!p.path.every(h=>P.explored(s,h))))continue
      const g={...u,x:p.x,y:p.y}
      const hits=axes.filter(t=>P.canScreen(t,lord,g))
      if(!hits.length)continue
      const score=hits.reduce((n,t)=>n+t.weight,0)+.0001*P.evasion(s,g)
      if(!best||score>best.score)best={action:P.v11Orders.move(u,p),id:u.id,score,
        protected:hits.map(t=>({x:t.x,y:t.y,source:t.source}))}
    }
  }
  return best
}
export const methods=['strict']
export function assigned(v,id){
  if(id===undefined)return v
  const u=v.units.find(u=>u.id===id&&!u.side&&u.hp>0)
  if(!u||!u.mp)return v
  return {...v,units:v.units.map(t=>t===u?{...t,mp:0}:t)}
}
export function station(M,ctx,base,record,player){
  let onDuty,closed=false
  const commander=shieldwatch(M,{...ctx,notify:event=>{
    if(event.stage==='shieldwatch'&&event.why==='close'&&event.action.kind==='move')onDuty=event.action.id
    ctx.notify(event)
  }},base,t=>{
    if(t.stage==='decision'){closed=true;onDuty=undefined}
    record(t)
  },player,'escort')
  return live=>{
    onDuty=undefined
    const turn=commander(live)
    let first=true
    return {next(v=live){
      const id=onDuty
      if(id!==undefined&&first){
        first=false
        record({stage:'station-start',id,round:v.round,mp:v.units.find(u=>u.id===id)?.mp})
      }
      const a=turn.next(assigned(v,id))
      if(id!==undefined){
        if(a.kind==='move'&&a.id===id&&!closed)throw Error('Reserved defender moved off station')
        const refill=a.kind==='use'&&(a.item==='tailwind'||a.id===id&&['elixir','hourglass'].includes(a.item))
        if(a.kind==='end'||refill||closed){
          record({stage:'station-finish',id,round:v.round,reason:closed?'first-kill':refill?'refill':'end'})
          onDuty=undefined
        }
      }
      return a
    }}
  }
}
