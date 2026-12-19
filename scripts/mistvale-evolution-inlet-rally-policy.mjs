// Browser-safe. Only the proposed order and the protected current view
// enter the search. Never use a map key, recorded turn, RNG or future move.
import {masked} from './mistvale-evolution-relief-mask.mjs'
import {visible} from './mistvale-evolution-harbor-clear.mjs'
import {assign,lanes,publicField,reachable} from './mistvale-evolution-detach-lanes.mjs'
import {place} from './mistvale-evolution-contact-field.mjs'

const ground=u=>u.hp>0&&!u.z&&!u.guard&&!u.transport
const lord=u=>u.side&&ground(u)&&u.type==='leader'
const unit=(s,id)=>s.units.find(u=>u.id===id)
const canCharge=(P,s)=>!s.commands?.[0]?.used&&s.commands?.[0]?.points>=P.commandTypes.charge.cost
const occupied=(P,s,p)=>s.units.some(v=>ground(v)&&!P.distance(v,p))
const sum=(list,f)=>list.reduce((n,e)=>n+f(e),0)
const move=e=>({kind:'move',id:e.id,x:e.p.x,y:e.p.y,z:0})
export const variants={
  straight:{depth:0,near:false},
  pair:{depth:1,near:false},
  wing:{depth:2,near:false},
  point:{depth:2,near:true},
  spread:{depth:2,near:false,width:512},
  press:{depth:2,near:true,width:512}
}
// Use the real projected positions for the order radius. Reprice every
// lane after a move, including lanes of units not receiving the order.
function evaluate(P,s,target,edges,actions){
  const available=new Set(edges.map(e=>e.id)),patterns=new Set()
  let peak
  const priced=edges.map(e=>{
    const u=unit(s,e.id)
    const score=boost=>{
      const at={...u,x:e.p.x,y:e.p.y,mp:u.mp-e.p.cost}
      if(boost)at.order='charge'
      const board=Object.create(s,{units:{value:s.units.map(v=>v===u?at:v)}})
      let best
      for(const [attack,w] of P.stats(at).attacks.entries()){
        if(P.distance(at,target)>w.reach)continue
        const f=P.exchangeOdds(at,target,P.forecast(board,at,target,w))
        if(f.loss>.12)continue
        const value=f.dealt-.04*f.taken-4*f.loss
        if(!best||value>best.value)best={...e,...f,value,attack}
      }
      return best
    }
    return {id:e.id,normal:score(false),boosted:score(true)}
  })
  for(const captain of s.units){
    if(captain.side||!ground(captain))continue
    const active=P.recipients(s,captain.id,'charge').filter(t=>available.has(t.id)).map(t=>t.id)
    const key=active.slice().sort((a,b)=>a-b).join(',')
    if(!key||patterns.has(key))continue
    patterns.add(key)
    const shots=assign(priced.map(e=>active.includes(e.id)?e.boosted:e.normal).filter(Boolean))
    if(shots.length<2||actions.some(a=>!shots.some(e=>e.id===a.id)))continue
    const affected=active.filter(id=>shots.some(t=>t.id===id))
    if(!affected.length)continue
    const expected=sum(shots,t=>t.dealt),score=sum(shots,t=>t.value)-.18*actions.length
    if(peak&&score<=peak.score)continue
    peak={score,expected,actions,affected,shots,order:{kind:'order',order:'charge',id:captain.id}}
  }
  return peak
}
export function formation(P,s,target,depth,width=96){
  if(!canCharge(P,s)||!lord(target)||reachable(P,s,target).length<2)return
  const field=publicField(P,s)
  if(!field.safe(target))return
  const candidates=b=>lanes(P,b,target,field,b===s).filter(e=>e.loss<=.12&&
    (e.p.hold||!occupied(P,b,e.p)&&e.p.path.every(field.safe)))
  const initial=candidates(s)
  if(new Set(initial.map(t=>t.id)).size<2)return
  const need=target.hp+(target.gear==='phoenix'?Math.ceil(P.stats({...target,gear:undefined}).hp/2):0)
  const seen=new Set()
  const nodes=[{s,actions:[],edges:initial}]
  let best,standing=0
  // Bounded breadth first. Deduplicate equivalent board placements after
  // validating both paths; moving one unit can open a second unit's path.
  for(let j=0;j<nodes.length;j++){
    const {s:b,actions,edges}=nodes[j]
    const fixed=new Set(actions.map(t=>t.id))
    const pool=edges.filter(e=>!fixed.has(e.id)||e.p.hold)
    const plan=evaluate(P,b,target,pool,actions)
    if(!j)standing=plan?.expected??0
    if(plan&&plan.expected>=need&&(!best||plan.score>best.score))best=plan
    if(actions.length>=depth||nodes.length>=width)continue
    const list=pool.filter(e=>!e.p.hold&&e.p.cost&&!fixed.has(e.id)).sort((a,b)=>b.value-a.value)
    const leads=assign(list)
    const top=[...new Set([...leads,...list])].slice(0,width>96?32:12)
    for(const e of top){
      const moves=[...actions,move(e)]
      const key=moves.map(a=>a.id+'/'+a.x+'/'+a.y).sort().join('|')
      if(seen.has(key))continue
      seen.add(key)
      const next=place(b,e.id,e.p)
      nodes.push({s:next,actions:moves,edges:candidates(next)})
      if(nodes.length>=width)break
    }
  }
  if(!best)return
  const fixed=new Set(best.actions.map(a=>a.id))
  const after=best.shots.filter(e=>!fixed.has(e.id)&&!e.p.hold).map(move)
  return {target:target.id,hp:target.hp,need,standing,expected:best.expected,
    score:best.score,examined:nodes.length,affected:best.affected,
    actions:[...best.actions,best.order,...after],shooters:best.shots.map(e=>e.id)}
}
export function propose(P,s,a,depth,width=96){
  if(!canCharge(P,s)||a.kind!=='order'&&a.kind!=='attack')return
  const targets=s.units.filter(t=>lord(t)&&(!s.fog||P.explored(s,t))&&
    (a.kind==='order'||a.target===t.id))
  const plans=targets.map(t=>formation(P,s,t,depth,width)).filter(Boolean)
  return plans.sort((a,b)=>b.score-a.score)[0]
}
// Recheck each action against the actual board. A stale route, lost
// target or changed order radius always returns control to the incumbent.
export function execute(P,s,plan,near){
  const target=unit(s,plan.target)
  if(!target||!lord(target)||s.fog&&!P.explored(s,target))return
  const a=plan.actions[0]
  if(a){
    const u=unit(s,a.id)
    if(!u||u.side||!ground(u))return
    if(a.kind==='move'){
      if(u.acted||!u.mp||occupied(P,s,a))return
      const field=publicField(P,s)
      if(!P.moves(s,a.id,false).some(p=>p.x===a.x&&p.y===a.y&&!p.z&&p.path.every(field.safe)))return
    }else{
      if(!canCharge(P,s))return
      const recipients=new Set(P.recipients(s,a.id,'charge').map(t=>t.id))
      if(plan.affected.some(id=>!recipients.has(id)))return
    }
    plan.actions.shift()
    return a
  }
  const options=[]
  for(const id of plan.shooters){
    const u=unit(s,id)
    if(!u||u.side||u.acted||!ground(u))continue
    for(const [attack] of P.stats(u).attacks.entries()){
      const forecast=P.preview(s,id,target.id,attack)
      if(!forecast)continue
      const f=P.exchangeOdds(u,target,forecast)
      const score=75*f.kill+f.dealt-.1*f.taken-16*f.loss+12*Number((P.distance(u,target)===1)===near)
      options.push({score,action:{kind:'attack',id,target:target.id,attack}})
    }
  }
  return options.sort((a,b)=>b.score-a.score)[0]?.action
}
export function rally(M,ctx,base,record,method){
  const P=masked(visible(M)),v=variants[method]
  if(!v)throw Error('Unknown formation')
  return live=>{
    let driver=base(live),plan,done=false
    return {next(state=live){
      let proposed
      if(!plan){
        proposed=driver.next(state)
        if(done||proposed.kind!=='order'&&proposed.kind!=='attack'||!canCharge(P,state))return proposed
        plan=propose(P,P.v4Visible(state),proposed,v.depth,v.width)
        if(!plan)return proposed
        record({stage:'formation',round:state.round,proposed,plan:structuredClone(plan)})
      }
      const action=execute(P,P.v4Visible(state),plan,v.near)
      if(!action){
        plan=null
        done=true
        if(proposed)return proposed
        driver=base(state)
        return driver.next(state)
      }
      ctx.notify({stage:'formation',why:method,round:state.round,action})
      return action
    }}
  }
}
