// Dynamic departure gates. Only current public observations are read.
// Per-turn notes are exported for replay, never used as policy input.
import {layout,revisit} from './mistvale-evolution-harbor-revisit-policy.mjs'
import {visible} from './mistvale-evolution-harbor-clear.mjs'
import {masked} from './mistvale-evolution-relief-mask.mjs'
import {situation} from './mistvale-evolution-toll-position.mjs'
import {duty,restrict} from './mistvale-evolution-harbor-retain.mjs'
import {shots} from './mistvale-evolution-sequence-volley.mjs'
import {target} from './mistvale-evolution-truce-hard-wing.mjs'

export const names=['tempo','reserve','counter']
export function layoutFor(town,players,mode){
  if(!names.includes(mode))throw Error('Unknown launch policy')
  const quick=mode==='tempo',slow=mode==='reserve'
  const q=layout(town,players,quick?'keep':slow?'grove':'patrol')
  const latest=q.launch+(quick?1:slow?5:3)
  return {...q,policy:mode,latest,span:latest-q.start+(players===4?9:7),
    need:quick?1:slow?(players===2?3:4):2,market:slow&&players>2?1:0,
    style:mode==='counter'?'visible':'near',standoff:quick?7:slow?14:9,
    wall:quick?6:slow?11:8,stage:slow?1:q.stage}
}

// The one-turn volley is evaluated on legal visible firing lanes.
// Longer approaches are estimates, without assuming an enemy trajectory.
export function outlook(P,v,b,q){
  const {lord,s,foes,friends}=b,d=P.distance
  const c=P.v7Context(s),r=target(P,c,q.style)
  const threats=foes.filter(({u,r})=>d(lord,u)<=r.reach+r.mp)
  const nearby=foes.filter(({u,r})=>d(lord,u)<=r.reach+2*r.mp)
  const wind=Number(s.bag?.tailwind||0)
  const possible=!!P.v11Orders.craft(s,'tailwind')
  const waves=Math.min(5,wind+Number(possible))
  const line=friends.filter(u=>!u.acted&&u.mp>0&&u.hp>.25*P.stats(u).hp)
  const near=(g,n)=>line.filter(u=>{
    const a=P.stats(u)
    return d(g,u)<=a.reach+u.mp+n*a.mp
  }).length
  const goals=c.ranked.filter(g=>g.goal)
  const reach=r?near(r.goal,waves):0
  let hit=0,damage=0,finish=false
  for(const {lord:t} of goals){
    if(!t||s.fog&&!P.explored(s,t)||(!near(t,0)&&d(lord,t)>lord.mp+P.stats(lord).reach))continue
    const shot=shots(P,v,t.id)
    if(!shot?.best.length)continue
    // Ignore repeated destinations when estimating a finishing volley.
    const slots=new Set()
    let n=0,out=0
    for(const a of shot.best){
      const p=a.here?a.u:a.from,k=p.x+'/'+p.y
      if(slots.has(k))continue
      slots.add(k);n++;out+=a.out
    }
    hit=Math.max(hit,n)
    damage=Math.max(damage,Math.round(out))
    if(out>=1.1*t.hp)finish=true
  }
  const wounded=lord.hp<.68*P.stats(lord).hp
  return {round:v.round,wind,possible,waves,hit,damage,finish,wounded,
    threats:threats.length,nearby:nearby.length,reach,
    active:line.length,close:r?near(r.goal,0):0,visible:goals.filter(t=>t.lord).length}
}

export function departure(q,x){
  const {round,waves,hit,threats,reach,finish,nearby,wounded}=x
  if(finish)return 'volley'
  if(round>=q.latest)return 'deadline'
  if(round<4)return null
  const pressure=threats>=2||threats&&(wounded||nearby>=3)
  if(q.policy==='tempo'){
    if(hit>=2||hit&&waves)return 'opening'
    if(waves&&reach>=2)return 'first-stock'
    if(pressure||nearby>=3&&reach)return 'race'
    if(round>=q.launch-2&&reach>=2)return 'contact'
  }else if(q.policy==='reserve'){
    if(pressure&&(hit||reach>=3&&waves>=2))return 'forced'
    if(waves>=q.need&&reach>=3)return 'mass'
    if(round>=q.launch+2&&(hit>=2||waves>=2&&reach>=2))return 'ready'
  }else{
    if(threats&&(hit||waves&&reach>=2))return 'counter'
    if(hit>=2&&waves||waves>=q.need&&nearby>=2&&reach>=3)return 'ambush'
    if(pressure&&wounded)return 'relief'
    if(round>=q.launch&&waves>=q.need&&reach>=3)return 'breakout'
  }
  return null
}

// Limit the stock visible to this turn's planning without changing the
// real inventory. Crafting, moves and consumption use the live engine.
export function withhold(v,ids,save){
  const s=restrict(v,ids)
  if(!save||!v.bag?.tailwind)return s
  const bag={...v.bag}
  if(bag.tailwind>save)bag.tailwind-=save
  else delete bag.tailwind
  return {...s,bag}
}
export function assign(P,b,q,x,launched){
  if(!launched||x.finish)return {ids:[],save:0}
  const danger=x.threats>0||x.nearby>=2||x.wounded
  const hold=danger||q.policy!=='tempo'&&x.round<launched+2
  const ids=hold?duty(P,b,danger||q.policy==='reserve'):[]
  const save=q.policy!=='tempo'&&!x.hit&&!danger&&x.wind>1&&x.reach<3?1:0
  return {ids,save}
}
export function timing(M,ctx,intent,q,record,note){
  const P=masked(visible(M)),spec={...q},base=revisit(M,ctx,intent,spec,record)
  let launched=null
  return v=>{
    if(v.round<q.start||v.round>=q.start+q.span)return base(v)
    const b=situation(P,v)
    if(!b)return base(v)
    const x=outlook(P,v,b,q)
    const reason=launched?null:departure(q,x)
    if(reason)launched=v.round
    const {ids,save}=assign(P,b,q,x,launched)
    spec.launch=launched??Math.max(v.round+2,q.launch)
    spec.hold=spec.launch-q.start
    spec.buy=!launched&&x.wind>=q.need+1?0:q.buy
    spec.keep=launched?0:q.keep
    spec.quorum=x.finish||x.hit?1:q.policy==='reserve'?3:q.policy==='counter'?2:1
    // Keep launch protection responsive even after tailwind renews MP.
    note({x,reason,launched,ids,save,quorum:spec.quorum})
    const view=s=>withhold(s,ids,save)
    const driver=base(view(v))
    return {next(live=v){return driver.next(view(live))}}
  }
}
