// SEARCH only. The two starting keeps are public under the FFA observer.
// Direction is relative to our keep. Neither seed nor fixture ids are inputs.
import {continuation} from './mistvale-evolution-inlet-crown-command.mjs'

const alive=u=>!u.z&&!u.guard&&!u.transport&&u.hp>0
const tactical=a=>['attack','move','end','skill','order'].includes(a.kind)||a.item==='tailwind'&&a.kind==='use'
const position=p=>({x:p.x,y:p.y,z:0})
function landing(M,v,s,map,u,goal,home,own,foes,q,scout,assault){
  const d=M.distance,stats=M.stats(u)
  const length=Math.max(1,Math.hypot(home.x-goal.x,home.y-goal.y))
  const width=p=>((p.x-goal.x)*(home.y-goal.y)-(p.y-goal.y)*(home.x-goal.x))/length
  const screen=stats.reach<2
  const radius=assault?stats.reach:scout?(foes.length?q.ring-2:q.probe):q.ring-Number(screen)*2
  const slope=assault?.035:scout?.39:.26
  const zone=scout?-q.wing:q.wing
  const threat=foes.map(t=>({t,reach:M.stats(t).mp+M.stats(t).reach}))
  const score=p=>{
    const gap=d(goal,p)-radius
    const head=Math.max(0,gap)+Math.max(0,-gap)*(assault?.04:1.65)
    const danger=threat.filter(a=>d(p,a.t)<=a.reach).length
    const risk=assault?.08:scout?1.4:screen?1.7:2.4
    const tile=!s.fog||M.explored(s,p)?M.groundPower(u,map.tiles[p.y][p.x]):0
    const line=own.filter(t=>t!==u&&d(t,p)<=2).length
    return -head-slope*Math.abs(width(p)-zone)-risk*Math.min(5,danger)+
      (assault?.009:.027)*tile+Math.min(3,line)*(assault?.02:scout?0:.105)
  }
  let best=score(u)+.01,step
  for(const p of M.moves(v,u.id,true)){
    if(p.z||!p.cost)continue
    const value=score(p)-.005*p.cost
    if(value>best){best=value;step={kind:'move',id:u.id,...position(p)}}
  }
  return step
}

export function policy(q){
  return (M,ctx,base,record)=>{
    let last,scoutId
    return initial=>{
      const r=initial.round
      if(r<q.start||r>q.launch+1||initial.config.victory!=='leaders'||M.mapOf(initial).spawns.filter(t=>t.type==='leader').length!==2)return base(initial)
      const assault=r>=q.launch,seen=new Set()
      let original,back,captured=false,cycles=0,n=0,first=true,seenLord=false
      return {next(v=initial){
        if(back)return back.next(v)
        const resume=()=>{back=base(v);return back.next(v)}
        if(++n>105)return resume()
        const s=M.v4Visible(v),map=M.mapOf(s)
        const own=s.units.filter(u=>!u.side&&alive(u)),chief=own.find(u=>u.type==='leader')
        const foes=s.units.filter(t=>t.side&&alive(t)&&(!s.fog||M.explored(s,t))),lord=foes.find(t=>t.type==='leader')
        const home=map.spawns.find(t=>t.type==='leader'&&!t.side)
        if(lord)last=position(lord)
        const goal=last??map.spawns.find(t=>t.type==='leader'&&t.side)
        if(!goal||!home||!chief)return resume()
        const issue=(action,role)=>{
          ctx.notify({stage:'fog',role,round:r,action})
          return action
        }
        if(first||lord&&!seenLord){
          record({stage:'fog',round:r,assault,visible:foes.length,lord:lord?.hp??null,goal:position(goal),
            own:own.length,wind:s.bag.tailwind??0,gap:Math.min(...own.map(u=>M.distance(u,goal)))})
          first=false
          seenLord=!!lord
        }
        if(!captured){
          if(!original&&q.wind&&r<=q.launch&&(s.bag.tailwind??0)<q.wind&&
            !M.townBlocked(s,'actions')&&M.economy.has(s,0,'sanctum',1,3)){
            const a=M.v11Orders.craft(s,'tailwind')
            if(a&&M.economy.quote(s,a))return issue(a,'stock')
          }
          original??=base(v)
          const a=original.next(v)
          if(!a||!tactical(a))return a
          if(a.kind==='attack'&&(!assault||a.target===lord?.id))return a
          captured=true
        }
        if(lord){
          const a=continuation(M,v,'supply',lord.id,false)
          if(a)return issue(a,'focus')
        }
        if(foes.some(t=>M.distance(t,chief)<=M.stats(t).mp+M.stats(t).reach))return resume()
        const army=own.filter(u=>u!==chief&&!u.acted&&u.mp>0)
        if(!scoutId&&q.probe){
          const speed=u=>M.stats(u).mp-1.4*M.stats(u).reach
          scoutId=army.slice().sort((a,b)=>speed(b)-speed(a)||a.id-b.id)[0]?.id
        }
        const rate=u=>!assault&&u.id===scoutId?100:
          M.stats(u).reach*4+M.stats(u).mp-M.distance(u,goal)*.3
        for(const u of army.sort((a,b)=>rate(b)-rate(a)||a.id-b.id)){
          if(seen.has(u.id))continue
          seen.add(u.id)
          const scout=!assault&&u.id===scoutId
          const step=landing(M,v,s,map,u,goal,home,own,foes,q,scout,assault)
          if(step)return issue(step,assault?'push':scout?'probe':'wait')
        }
        if(assault){
          if(cycles<5&&own.some(u=>!u.acted&&u!==chief&&u.mp<M.stats(u).mp)&&M.usable(s,chief,'tailwind')){
            cycles++
            seen.clear()
            return issue({kind:'use',id:chief.id,item:'tailwind'},'refill')
          }
          return resume()
        }
        return issue({kind:'end'},'hold')
      }}
    }
  }
}
