// Break a predicted attack on the home fort by moving the commander to
// cover before interception. Three contingency plans, selected offline.
// Every destination is known terrain and a legal root move this turn.
import {visible} from './mistvale-evolution-harbor-clear.mjs'
import {masked} from './mistvale-evolution-relief-mask.mjs'
import {sector,escort} from './mistvale-evolution-harbor-shield.mjs'
import {landings} from './mistvale-evolution-contact-field.mjs'
import {situation} from './mistvale-evolution-toll-position.mjs'
export const lanes=['conceal','lateral','column']
const arms=['cross','solo','surge','grove','salvo','pickets','reserve','watch','widen','march','rampart','column']
export function programs(lane){
  const school=lanes.indexOf(lane),out=[]
  for(let k=0;k<6;k++)for(let j=0;j<12;j++){
    const start=[6,7,5,8,4,6][k]
    const role=(k+j)%2?'right':'left'
    const mode=['cover','march','wind'][(j+k+school)%3]
    out.push({start,lane,role,mode,arm:arms[(j+school*4)%12],span:k===5?7:3})
  }
  return out
}
export function moveAway(P,b,origin,q){
  const {lord,s,foes,friends}=b
  if(lord.acted||!lord.mp)return
  const d=P.distance,{axes,field}=sector(P,b)
  const goals=P.v7Context(s).ranked.map(t=>t.goal).filter(Boolean)
  const key=p=>p.x+'-'+p.y
  const step=(q.role==='right'?1:-1)
  const line=axes.length?axes:goals
  const active=line.slice().sort((a,z)=>d(a,lord)-d(z,lord))[0]
  const direction=active?Math.atan2(active.y-origin.y,active.x-origin.x):0
  const wanted=direction+step*(q.lane==='conceal'?2.4:q.lane==='lateral'?1.55:.75)
  const heading={x:Math.cos(wanted),y:Math.sin(wanted)}
  const near=friends.filter(t=>d(t,lord)<=lord.mp+2)
  const farthest=Math.min(22,...goals.map(t=>d(t,lord)))
  const occupied=new Set(friends.map(key))
  let best
  for(const p of landings(P,s,lord.id,{root:true})){
    if(p.z||!field.safe(p)||!p.hold&&(p.special&&!['k','v'].includes(field.tiles[p.y][p.x])||
      P.wildAt?.(s,p)||P.defensePreview?.(s,lord,p)||occupied.has(key(p))))continue
    const t={...lord,x:p.x,y:p.y}
    const guard=near.filter(u=>d(t,u)===1)
    const danger=foes.map(({u,r})=>{
      const turns=(d(u,p)-r.reach)/Math.max(1,r.mp)
      const block=guard.some(g=>P.canScreen(u,t,g))
      return (turns<=1?14:turns<=2?7:turns<=3?3:0)*(r.reach>=2?1:.45)*(block?.7:1)
    }).sort((a,b)=>b-a)
    const cover=Math.min(40,P.evasion(s,t))+.8*guard.length+3*guard.some(g=>P.stats(g).heal)
    const walk=(p.x-lord.x)*heading.x+(p.y-lord.y)*heading.y
    const gap=Math.min(22,...goals.map(u=>d(u,p)))-farthest
    const terrain=field.tiles[p.y][p.x]
    const secrecy=q.lane==='conceal'&&terrain==='f'?7:0
    const trail=q.lane==='column'?5*guard.length+2*near.filter(u=>d(u,t)<=2).length:0
    const risk=danger.reduce((v,n)=>v+n,0)+1.6*(danger[0]??0)
    const score=walk*1.7+(q.lane==='column'?-.5:1.2)*gap+.45*cover+secrecy+trail-risk+
      Math.min(d(p,origin),9)*1.5-(p.hold?3:0)
    if(!best||score>best.score)best={p,score}
  }
  if(best&&!best.p.hold)return P.v11Orders.move(lord,best.p)
}
export function budget(M,ctx,base,q){
  const P=masked(visible(M))
  let origin
  return live=>{
    const age=live.round-q.start
    if(age<0||age>=q.span)return base(live)
    let driver,steps=0,moves=0,supplied=false
    const sent=new Set()
    function act(v){
      const b=situation(P,v)
      if(!b)return
      const {s,lord}=b,{craft,item,lesson}=P.v11Orders
      origin??={x:lord.x,y:lord.y}
      if(age===0&&!moves){
        const a=lesson(s,lord,'vigor',22)
        if(a)return a
        const equip=q.mode==='march'?'boots':'cloak'
        if(lord.gear!==equip&&(!lord.gear||equip==='boots')){
          const t=P.usable(s,lord,equip)?item(lord,equip,'equip'):!s.bag[equip]&&craft(s,equip,24)
          if(t)return t
        }
      }
      if(moves<1+Number(supplied)){
        const a=moveAway(P,b,origin,q)
        if(a){moves++;return a}
      }
      if(q.mode==='wind'&&!supplied&&age===0&&moves&&lord.mp<P.stats(lord).mp){
        if(P.usable(s,lord,'elixir')){supplied=true;return item(lord,'elixir')}
        const t=!s.bag.elixir&&craft(s,'elixir',18)
        if(t)return t
      }
      if(q.lane==='column'&&sent.size<2){
        const a=escort(P,b,sector(P,b),sent)
        if(a){sent.add(a.id);return a}
      }
    }
    return {next(v=live){
      if(!driver&&steps++<18){
        const action=act(v)
        if(action){
          ctx.notify({stage:'mobile',round:v.round,action})
          return action
        }
      }
      driver??=base(v)
      return driver.next(v)
    }}
  }
}
