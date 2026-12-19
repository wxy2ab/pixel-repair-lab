// Score alternative attack positions, not a single guessed firing point.
// A possible movement refill or follow-up is a scenario, never knowledge
// of another seat's purchases. No private map, RNG or trace is an input.
import {begin,landings,place} from './mistvale-evolution-contact-field.mjs'
import {visible} from './mistvale-evolution-harbor-clear.mjs'
import {masked} from './mistvale-evolution-relief-mask.mjs'
import {situation} from './mistvale-evolution-toll-position.mjs'
import {publicField} from './mistvale-evolution-detach-lanes.mjs'
import {order} from './mistvale-evolution-cairn-shelter.mjs'
import {alarm,enabled} from './mistvale-evolution-inlet-shieldwatch-policy.mjs'
import {control} from './mistvale-evolution-inlet-field.mjs'

export const methods=['pivot','pair']
const square=p=>p.x+'/'+p.y
const ground=t=>t.hp>0&&!t.guard&&!t.transport&&!t.z
const front=(P,u)=>['armor','line'].includes(P.formation(u))
const xy=p=>({x:p.x,y:p.y,z:0})
const rounded=x=>Math.round(x*1000)/1000
export function typeOf(w,d){
  return w.magic?'magic':d===1?'close':'physical'
}
// Retain low-cost advances with different directions and permit a second
// wave of firing cells one refill after first reaching combat range.
function beam(P,advances){
  const result=[]
  for(const edge of advances.sort((a,b)=>a.gap-b.gap||a.p.cost-b.p.cost)){
    if(result.some(e=>P.distance(edge.p,e.p)<2))continue
    result.push(edge)
    if(result.length>=3)break
  }
  return result.map(({board,id,p})=>{
    const moved=place(board,id,p),u=moved.units.find(t=>t.id===id)
    u.mp=P.stats(u).mp
    return moved
  })
}
function enumerate(P,b,board,foe,field){
  const {lord:l}=b,d=P.distance,id=foe.u.id,sites=new Map()
  const {mp,reach}=foe.r
  let layer=[board],found=Infinity
  const seen=new Set()
  for(let refills=0;layer.length&&refills<=8&&refills<=found+1;refills++){
    const advances=[]
    for(const node of layer){
      const attacker=node.units.find(t=>t.id===id)
      for(const p of landings(P,node,id)){
        if(p.z||!field.safe(p))continue
        const gap=d(p,l),key=square(p)
        if(!gap||seen.has(key))continue
        seen.add(key)
        if(gap<=reach&&P.sight(node,p,l,field.tiles)){
          const moved=place(node,id,p)
          const a=moved.units.find(t=>t.id===id),def=moved.units.find(t=>t.id===l.id)
          for(const w of P.stats(a).attacks){
            if(w.reach<gap)continue
            const {attacker:hit,defender:back}=P.forecast(moved,a,def,w)
            const single=P.expected(hit)
            if(!Number.isFinite(single)||single<=0)continue
            const follow=P.expected(back)>=a.hp?0:.7
            const value=single*(1+follow)/(1+.055*refills)
            const type=typeOf(w,gap),k=key+'/'+type
            if(value>(sites.get(k)?.value??0)){
              const screened=type==='physical'?Math.max(.42,(hit.multiplier-25)/hit.multiplier):1
              sites.set(k,{...xy(p),id,side:a.side,refills,value:rounded(value),type,
                screened:rounded(screened),source:'path'})
              found=Math.min(found,refills)
            }
          }
        }
        if(!p.hold&&!p.special&&refills<8&&gap<d(l,attacker)&&gap<=reach+(8-refills)*mp)
          advances.push({board:node,id,p,gap})
      }
    }
    layer=beam(P,advances)
  }
  return [...sites.values()]
}
export function alternatives(P,b){
  const {s,lord:l,foes}=b,d=P.distance,field=publicField(P,s)
  const potential=foes.filter(({u,r})=>u.type!=='leader'&&d(l,u)<=9*r.mp+r.reach)
    .map(f=>({...f,rank:Math.max(...f.r.attacks.map(w=>w.damage*w.strikes))+f.r.reach*3-1.5*d(l,f.u)/f.r.mp}))
    .sort((a,b)=>b.rank-a.rank)
  const leaders=[...Map.groupBy(potential,f=>f.u.side).values()].map(xs=>xs[0])
  const selected=[...new Set([...leaders,...potential])].slice(0,5)
  // Ignore our movable defenders in the unguarded forecast. Their choices
  // are evaluated explicitly below, including hold and transfer.
  const board={}
  for(const k of Object.keys(s))if(!['seed','rng','bag'].includes(k))board[k]=s[k]
  board.units=s.units.filter(t=>t.side||t.id===l.id||!ground(t)||t.acted||!t.mp||d(t,l)>3)
  const sites=[],begun=new Map()
  for(const enemy of selected){
    const side=enemy.u.side
    if(!begun.has(side))begun.set(side,begin(P,board,side,s.round+Number((s.seat??0)+side>=s.gold.length)))
    sites.push(...enumerate(P,b,begun.get(side),enemy,field))
  }
  // In fog, don't assume the best visible shooter is the only approach.
  // Include close physical, range-three physical and magical alternatives
  // on known ground, biased weakly toward the public initial castles.
  if(s.fog){
    const homes=P.mapOf(s).spawns.filter(t=>t.side&&t.type==='leader')
    const scale=sites.length?.3:1
    for(let x=l.x-3;x<=l.x+3;x++)for(let y=l.y-3;y<=l.y+3;y++){
      const t={x,y,z:0},gap=d(t,l)
      if(!gap||gap>3||!field.safe(t)||!P.sight(s,t,l,field.tiles))continue
      const bias=1+Math.max(0,...homes.map(p=>d(l,p)-d(t,p)))*.07
      for(const type of gap===1?['close']:['physical','magic']){
        const value=(type==='close'?32:type==='magic'?21:30)*(gap===3?.86:1)*bias*scale
        sites.push({...t,id:0,side:null,refills:null,value:rounded(value),type,
          screened:type==='physical'?.75:1,source:'fog'})
      }
    }
  }
  return sites
}
// Worst attack plus a smaller contribution from alternates and other
// attackers. A defender may deny a position outright. Only a true physical
// ranged line can receive the engine's screen modifier.
export function pressure(P,lord,sites,guard){
  let peak=0,sum=0,best
  const actors=new Map()
  for(const t of sites){
    const blocked=guard.some(g=>P.distance(g,t)===0)
    const covered=t.type==='physical'&&guard.some(g=>P.canScreen(t,lord,g))
    const impact=blocked?0:t.value*(covered?t.screened:1)
    if(impact>peak){peak=impact;best=t}
    sum+=impact*impact
    actors.set(t.id,Math.max(actors.get(t.id)??0,impact))
  }
  const next=[...actors.values()].sort((a,b)=>b-a)[1]??0
  const cost=peak+.25*next+.6*Math.sqrt(sum/Math.max(1,sites.length))
  return {cost:rounded(cost),peak:rounded(peak),best}
}
function choices(P,v,b,pair){
  const {s,lord,friends,foes}=b,goal=foes.filter(t=>t.u.type==='leader')
  const field=publicField(P,s),list=[]
  for(const u of friends){
    if(!ground(u)||u.acted||!u.mp||P.promotable(u)||P.distance(u,lord)>u.mp+(pair?2:1))continue
    const r=P.stats(u),wall=front(P,u)
    if(!wall&&(!pair||r.reach>1||u.branch||u.gear==='prism'))continue
    if(goal.some(t=>P.distance(u,t.u)<=r.reach+u.mp))continue
    for(const p of landings(P,v,u.id,{root:true})){
      const gap=P.distance(lord,p)
      if(p.z||!field.safe(p)||!gap||gap>(pair?2:1)||!p.hold&&p.special&&!['k','c'].includes(field.tiles[p.y][p.x]))continue
      const guard={...u,...xy(p)}
      list.push({guard,id:u.id,cell:square(p),action:p.hold?null:P.v11Orders.move(u,p),
        penalty:(p.hold?0:.08+.02*p.cost)+(wall?0:.3)})
    }
  }
  return list
}
export function optimum(P,lord,sites,slots,pair){
  const before=pressure(P,lord,sites,[])
  let best={cost:before.cost,after:before,slots:[]}
  const consider=options=>{
    const after=pressure(P,lord,sites,options.map(o=>o.guard))
    const cost=after.cost+options.reduce((n,o)=>n+o.penalty,0)
    if(cost<best.cost-.001)best={cost,slots:options,after}
  }
  for(const [i,a] of slots.entries()){
    consider([a])
    if(pair)for(const b of slots.slice(i+1)){
      if(a.id===b.id||a.cell===b.cell)continue
      consider([a,b])
    }
  }
  return {...best,before}
}
export function project(v,locks){
  return !locks.size?v:{...v,units:v.units.map(u=>!u.side&&locks.has(u.id)&&u.mp?{...u,mp:0}:u)}
}
export function shieldnet(M,ctx,base,record,player,arm){
  if(!methods.includes(arm))throw Error('Unknown defense')
  const P=masked(visible(M)),pair=arm==='pair'
  let done=false
  const locks=new Set()
  const incumbent=control(M,ctx,base,e=>{
    if(e.stage==='decision'){done=true;locks.clear()}
    record(e)
  },player,()=> 'prior')
  return live=>{
    locks.clear()
    if(done||!enabled(P,live))return incumbent(live)
    let turn,planned=false
    const pending=[]
    return {next(v=live){
      if(!planned){
        planned=true
        const b=situation(P,v)
        if(b){
          const f=order(P,b,player.risk),reason=alarm(f)||(v.round>=6?'patrol':null)
          if(reason){
            const sites=alternatives(P,b),slots=choices(P,v,b,pair)
            const {before,after,slots:winning}=optimum(P,b.lord,sites,slots,pair)
            const assigned=winning.map(o=>({id:o.id,...xy(o.guard),hold:!o.action}))
            for(const o of winning){
              if(o.action)pending.push(o.action)
              else locks.add(o.id)
            }
            record({stage:'shieldnet',round:v.round,reason,origin:xy(b.lord),before,after,sites,assigned,
              available:slots.length,hit:f.hit,dead:f.dead})
          }
        }
      }
      while(pending.length){
        const a=pending.shift()
        const legal=P.moves(v,a.id,true).some(p=>!p.z&&p.x===a.x&&p.y===a.y&&(!v.fog||p.path.every(t=>P.explored(v,t))))
        if(legal){
          locks.add(a.id)
          ctx.notify({stage:'shieldnet',action:a,round:v.round,arm})
          return a
        }
        record({stage:'unreachable',round:v.round,action:a})
      }
      const active=project(v,locks)
      turn??=incumbent(active)
      const a=turn.next(active)
      if(a.kind==='move'&&locks.has(a.id))throw Error('Reserved guard lost')
      if(a.kind==='use'&&a.item==='tailwind')locks.clear()
      if(a.kind==='use'&&['elixir','hourglass'].includes(a.item))locks.delete(a.id)
      if(a.kind==='end'&&locks.size)record({stage:'shieldnet-held',round:v.round,locks:[...locks]})
      return a
    }}
  }
}
