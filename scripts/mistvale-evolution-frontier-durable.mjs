// Stress-test a planned screen against the best normal attack from
// each visible opponent. These are independent upper estimates. Several
// opponents might require the same square and cannot all occupy it.
import {landings,begin,place} from './mistvale-evolution-contact-field.mjs'
import {reserve,accepts} from './mistvale-evolution-pressure-hold.mjs'
import {support} from './mistvale-evolution-frontier-follow.mjs'
export function risk(hp,threats){
  const values=threats.map(t=>t.damage).toSorted((a,b)=>b-a)
  const incoming=values.reduce((v,x,i)=>v+x*(i===0?1:i<3?.65:.3),0)
  return {hp,incoming,unsafe:incoming>=.85*hp,threats}
}
export function survival(M,v,action){
  const s=M.v4Visible(v),known=p=>!s.fog||M.explored(s,p)
  const cell=landings(M,s,action.id,{root:true}).find(p=>!p.z&&!p.special&&p.x===action.x&&p.y===action.y)
  if(!cell)throw Error('Unavailable screen')
  const after=place(s,action.id,cell),guard=after.units.find(t=>t.id===action.id)
  const map=M.mapOf(s),tiles=(map.layers?.[0]??map).tiles
  const mask=!s.fog?tiles:tiles.map((row,y)=>Array.from(row,(tile,x)=>known({x,y,z:0})?tile:'m'))
  const threats=[],next=new Map()
  for(const f of after.units){
    if(f.hp<=0||!f.side||f.guard||f.z||f.transport||!known(f))continue
    const stats=M.stats(f)
    if(M.distance(f,guard)>stats.reach+stats.mp)continue
    if(!next.has(f.side))next.set(f.side,begin(M,after,f.side,s.round))
    const board=next.get(f.side)
    let damage=0
    for(const p of landings(M,board,f.id)){
      if(p.special||p.z||M.distance(p,guard)>stats.reach||!M.sight(board,p,guard,mask))continue
      const at=p.hold?board:place(board,f.id,p)
      for(let i=0;i<stats.attacks.length;i++){
        const odds=M.preview(at,f.id,guard.id,i)
        if(odds)damage=Math.max(damage,M.expected(odds.attacker))
      }
    }
    if(damage>0)threats.push({id:f.id,damage})
  }
  return risk(guard.hp,threats)
}
export function durable(M,ctx,log=[]){
  let since
  return initial=>{
    let driver=ctx.fallback(initial)
    if(initial.side||initial.round<4||initial.round>32||since!==undefined&&initial.round>=since+5)return driver
    const moved=new Set(),held=[]
    let pending=false
    const view=v=>held.reduce((s,order)=>reserve(s,order),v)
    return {next(v=initial){
      const state=view(v)
      driver??=ctx.fallback(state)
      let a=driver.next(state)
      if(held.some(t=>!accepts(M,v,a,t.id))){
        held.length=0
        driver=ctx.fallback(v)
        a=driver.next(v)
      }
      if(pending&&!held.length&&['move','end'].includes(a?.kind)){
        pending=false
        const pick=support(M,state,moved,a)
        const estimate=pick&&survival(M,state,pick.action)
        if(pick&&!estimate.unsafe){
          const {action,lines,value}=pick,opening=since===undefined
          since??=v.round
          const event={stage:'durable',estimate,round:v.round,original:a,action,lines,value,opening}
          log.push(event)
          ctx.notify?.(event)
          held.push({id:action.id,round:v.round},...Array.from(new Set(lines.map(t=>t.target)),id=>({id,round:v.round})))
          driver=null
          return action
        }
      }
      if(a?.kind==='move'){
        moved.add(a.id)
        pending=true
      }
      return a
    }}
  }
}
