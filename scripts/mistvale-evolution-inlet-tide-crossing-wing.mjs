// An escort takes a wide approach to bypass the predicted opposing front.
// Recheck actual sight and firing lanes before every volley.
import {masked} from './mistvale-evolution-relief-mask.mjs'
import {visible} from './mistvale-evolution-harbor-clear.mjs'
import {situation} from './mistvale-evolution-toll-position.mjs'
import {inspect} from './mistvale-evolution-inlet-tide-board.mjs'
import {zones} from './mistvale-evolution-inlet-tide-zone.mjs'
import {waypoint} from './mistvale-evolution-inlet-tide-crossing-policy.mjs'
import {distance,point} from './mistvale-evolution-inlet-tide-field.mjs'
import {liveEdges} from './mistvale-evolution-inlet-ground-relay-policy.mjs'
import {footprint} from './mistvale-evolution-inlet-tide-march.mjs'

const ready=u=>!u.acted&&u.hp>0&&!u.z&&!u.guard&&!u.transport
const pos=(i,w)=>({x:i%w,y:Math.floor(i/w),z:0})
const make=(step,action,details={})=>({step,action,...details})

function supply(P,v,b,q){
  const {s,lord}=b
  const {craft,build}=P.v11Orders
  if(v.round===1&&!lord.acted&&lord.hero?.bondRound!==s.round){
    const bond=P.heroBonds(s,lord).find(t=>!t.reason&&!t.active&&t.type==='skybow')
    if(bond)return make('bond',{kind:'bond',type:bond.type,branch:bond.branch,id:lord.id})
  }
  if(q.stock){
    const action=build(s,'sanctum',3,1)||build(s,'capital',2)||craft(s,'tailwind')
    if(action)return make('supply',action)
    if((s.bag.elixir??0)<q.dew){
      const a=craft(s,'elixir')
      if(a)return make('dew',a)
    }
  }
  if(v.round>q.recruit)return
  const c=P.recruitCells(v)
  if(!c.length)return
  const target=P.mapOf(s).spawns.find(p=>p.side&&p.type==='leader')
  const opts=P.recruitTypes(s).map(type=>({type,r:P.stats(P.twilightUnit(s,{type,side:0}))}))
    .filter(t=>t.r.cost<=s.gold[0]-(s.round===1?0:q.keep)&&t.r.reach>=3)
  if(!opts.length&&v.round>=4&&!P.townBlocked(s,'trade')){
    const extra=P.ecoStock(s,0)
    for(const type of ['stone','metal']){
      const a={kind:'economy',op:'sell',type,amount:5}
      if(extra[type]>=5&&P.economy.quote(s,a))return make('reserve',a)
    }
  }
  if(opts.length){
    const p=c.sort((a,b)=>P.distance(a,target)-P.distance(b,target))[0]
    return make('hire',{kind:'recruit',type:opts[0].type,...p})
  }
}

function order(P,b,type,ids,limit){
  const {s,friends}=b,pool=s.commands[0]
  if(pool.used||pool.points<P.commandTypes[type].cost)return
  const options=friends.map(u=>{
    const crew=P.recipients(s,u.id,type).filter(t=>ids.has(t.id))
    return {u,n:crew.length,power:crew.reduce((a,t)=>a+P.stats(t).reach,0)}
  }).filter(t=>t.n>=limit)
  const best=options.sort((a,b)=>b.n-a.n||b.power-a.power)[0]
  if(best)return make(type,{kind:'order',id:best.u.id,order:type},{group:best.n})
}

// Partial fog can reveal a distant castle on turn one. Seeing it cannot skip staging.
export function shouldTurn(gateDistance,goalDistance,q){
  return gateDistance<=q.turn||goalDistance<=q.finish
}
function move(P,v,b,u,route,state){
  const {board,zone,gate,goal,q}=route
  const {s,foes,friends}=b,d=P.distance,r=P.stats(u)
  if(shouldTurn(d(u,gate),d(u,goal),q))state.past.add(u.id)
  const final=state.past.has(u.id)
  const aim=final?goal:gate
  function score(p){
    const k=p.y*board.w+p.x,tile=board.ground[k]
    if(!state.hazards.has(k))state.hazards.set(k,footprint(board,zone,p).mass)
    const risk=state.hazards.get(k)*(.4+zone.inbound)
    const danger=foes.reduce((n,t)=>n+ +(d(p,t.u)<=t.r.mp+t.r.reach),0)
    const shelter=+('fhck'.includes(tile))
    const escorts=friends.filter(t=>t.id!==u.id&&d(t,p)<=2&&P.stats(t).reach>1).length
    const approach=final?0:d(p,goal)*.06
    const path=final?0:Math.abs((p.y-aim.y)*(aim.x-u.x)-(p.x-aim.x)*(aim.y-u.y))/Math.max(1,d(u,aim))
    const distanceToZone=distance(zone.at,point(k,board.w))
    return -d(p,aim)-approach-.18*path+Math.min(3,escorts)*q.cluster+.15*shelter-
      (final?.15:1)*q.avoid*(risk*5+Math.min(4,danger)*.75+.2*Math.max(0,6-distanceToZone))
  }
  let best
  const hold=score(u)
  for(const p of P.moves(v,u.id,false)){
    if(p.z||!p.path?.length||p.cost>u.mp||d(p,aim)>=d(u,aim))continue
    if(board.ground[p.y*board.w+p.x]!=='?'&&(P.wildAt?.(s,p)||P.defensePreview?.(s,u,p)))continue
    const gain=score(p)-hold-.025*p.cost
    if(!best||gain>best.gain)best={gain,p}
  }
  if(best&&best.gain>-.1)return make(final?'approach':'cross',P.v11Orders.move(u,best.p),
    {mass:state.hazards.get(best.p.y*board.w+best.p.x),area:zone.index,aim:[aim.x,aim.y]})
}

function step(P,v,b,route,state){
  const {q,board}=route,{s,foes,friends,lord}=b
  const seen=foes.find(t=>t.u.type==='leader')?.u
  const goal=seen??pos(board.groups[1].home,board.w),d=P.distance
  const line=friends.filter(ready).sort((a,b)=>d(a,goal)-d(b,goal)||P.stats(b).reach-P.stats(a).reach)
  if(!line.length)return
  const hits=seen&&liveEdges(P,v,b,seen)
  if(hits?.length){
    const score=t=>t.dealt+30*t.kill-.08*t.taken+(t.p.hold?q.hold:0)
    const best=hits.sort((a,b)=>score(b)-score(a))[0]
    const u=line.find(t=>t.id===best.id)
    const buff=order(P,b,'charge',new Set(hits.map(t=>t.id)),1)
    if(buff)return buff
    if(!best.p.hold)return make('aim',P.v11Orders.move(u,best.p))
    return make('hit',{kind:'attack',id:u.id,target:seen.id,attack:best.attack})
  }
  for(const u of line){
    if(!u.mp||state.moved.has(u.id))continue
    state.moved.add(u.id)
    const e=move(P,v,b,u,{...route,goal},state)
    if(e)return e
  }
  const spent=line.filter(t=>t.mp<P.stats(t).mp)
  if(!spent.length)return
  const pressing=spent.some(t=>d(t,goal)<=P.stats(t).mp+P.stats(t).reach)
  const close=spent.filter(t=>d(t,goal)<=q.burst+P.stats(t).reach)
  if(v.round<=q.march||close.length>=2||pressing){
    const boost=order(P,b,'march',new Set((close.length>=2?close:spent).map(t=>t.id)),pressing?1:2)
    if(boost){state.moved.clear();return boost}
  }
  if(state.refills>=4)return
  if((close.length>=q.crew||v.round>=q.last||pressing&&q.urgent)&&P.usable(s,lord,'tailwind')){
    state.refills++;state.moved.clear()
    return make('tailwind',P.v11Orders.item(lord,'tailwind'))
  }
  const dew=spent.find(t=>d(t,goal)<=P.stats(t).mp+P.stats(t).reach&&P.usable(s,t,'elixir'))
  if(dew){
    state.refills++;state.moved.delete(dew.id)
    return make('elixir',P.v11Orders.item(dew,'elixir'))
  }
}

export function driver(model,q){
  return (M,ctx,base,record)=>{
    const P=masked(visible(M)),past=new Set()
    let memory
    return view=>{
      if(view.round>q.until)return base(view)
      const board=inspect(M,view)
      if(!board||board.groups.length!==2)return base(view)
      const z=zones(model,board,memory),zone=z.sides[0],gate=waypoint(board,q)
      memory=z.memory
      const state={moved:new Set(),past,hazards:new Map(),refills:0}
      const route={board,zone,gate,q}
      record({stage:'crossing',round:view.round,gate,at:zone.at,inbound:zone.inbound,mass:zone.mass,
        crew:board.groups[0].units.map(u=>u[0]),targets:board.groups[1].units.length})
      let n=0,turn
      return {next(v=view){
        if(!turn&&n++<85){
          const b=situation(P,v)
          if(b){
            const e=supply(P,v,b,q)??step(P,v,b,route,state)
            if(e){ctx.notify({stage:'crossing',round:v.round,...e});return e.action}
            if(b.direct&&v.round>=6){
              const pool=b.s.commands[0]
              if(!pool.used&&pool.points>=P.commandTypes.ward.cost){
                const action={kind:'order',order:'ward',id:b.lord.id}
                ctx.notify({stage:'crossing',round:v.round,step:'fortify',action})
                return action
              }
            }
            if(v.round<q.until)return {kind:'end'}
          }
        }
        turn??=base(v)
        return turn.next(v)
      }}
    }
  }
}


