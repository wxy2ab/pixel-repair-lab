// A stage sees the current observer's view only. The offline search can
// extend a prior plan at a round boundary but cannot supply target IDs,
// coordinates, RNG, opponent inventory, or any earlier game's action.
import {stockpile} from './mistvale-evolution-outrider-column.mjs'
import {approach,enlist,shot} from './mistvale-evolution-outrider-wing.mjs'
import {back} from './mistvale-evolution-sanctuary-policy.mjs'

const point=u=>({x:u.x,y:u.y,z:u.z??0})
const active=u=>!u.guard&&!u.acted&&!u.z&&!u.transport&&u.hp>0
const distant=(M,c,f)=>c.line.filter(active).map(u=>M.distance(u,f)-c.range.get(u).reach)
export function objective(M,c,spec,focus){
  const d=M.distance
  const targets=c.ranked.filter(t=>t.goal&&(!t.lord||!c.s.fog||M.explored(c.s,t.lord)))
  const choices=targets.map(t=>{
    const gaps=distant(M,c,t.goal).sort((a,b)=>a-b)
    const nearest=gaps[Math.min(3,gaps.length-1)]??d(t.goal,c.chief)
    const easy=t.lord?t.lord.hp:56
    const urgent=t.units.filter(u=>!u.guard&&d(u,c.chief)<=c.range.get(u).reach+c.range.get(u).mp+3).length
    const anchor=d(c.chief,t.goal)
    const value=spec.mode==='danger'?6*urgent-.6*anchor-.6*nearest:
      spec.mode==='weak'?-2.5*t.guarded-.35*easy-.75*nearest:
      spec.mode==='flank'?.45*anchor-1.8*t.guarded-.18*nearest:
      -.6*nearest-.4*anchor
    const canFire=c.line.some(u=>active(u)&&d(u,t.goal)<=u.mp+c.range.get(u).reach)
    const score=value+8*(t.side===focus)+3*!!t.lord+18*(canFire&&!!t.lord)
    return {t,score}
  }).sort((a,b)=>b.score-a.score)
  return choices[0]?.t
}

// A spent unit cannot move with a skyhorn. Only refresh if its current
// hex can attack this leader. A hit must still pass the live preview.
export function repeatUnit(M,c,lord){
  const choices=[]
  if(!lord||c.s.fog&&!M.explored(c.s,lord))return
  for(const u of c.line){
    if(!u.acted||u.guard||!u.hp||u.z||u.transport)continue
    for(const [index,w] of c.range.get(u).attacks.entries()){
      if(!M.inReach(c.s,u,lord,w.reach))continue
      const f=M.forecast(c.s,u,lord,w)
      const value=M.expected(f.attacker)-.18*M.expected(f.defender)
      if(value>0)choices.push({u,index,value})
    }
  }
  return choices.sort((a,b)=>b.value-a.value)[0]
}
function reinforce(M,c,u,a,spec){
  if(!u||a.kind!=='attack')return
  const s=c.s,{lesson,item,craft}=M.v11Orders
  const strike=c.range.get(u).attacks[a.attack??0]
  if(!strike)return
  // Flurry only affects the first basic attack.
  const flurry=(a.attack??0)===0&&lesson(s,u,'flurry')
  if(flurry)return flurry
  if(!u.tonic&&M.usable(s,u,'hawkbrew'))return item(u,'hawkbrew')
  if(spec.boost&&!u.tonic&&!s.bag.hawkbrew&&s.bag.tailwind)return craft(s,'hawkbrew')
}

function commander(M,s,u){
  if(!u)return
  const {item,craft}=M.v11Orders
  if(u.hp+10<=M.stats(u).hp){
    if(M.usable(s,u,'potion'))return item(u,'potion')
    const a=!s.bag.potion&&craft(s,'potion')
    if(a)return a
  }
  if(!u.gear&&M.usable(s,u,'cloak'))return item(u,'cloak','equip')
  const pool=s.commands?.[0]
  if(pool&&!pool.used&&pool.points>=2)return {kind:'order',id:u.id,order:'ward'}
}
function self(M,s,c){
  return c.foes.some(t=>t.side>0&&!t.guard&&M.distance(c.chief,t)<=c.range.get(t).reach+c.range.get(t).mp+2)
}

export function campaign(M,ctx,spec,log){
  let focus,launched=false
  return initial=>{
    const round=initial.round
    if(round<spec.start||round>spec.stop)return ctx.fallback(initial)
    let n=0,driver,built=false,closed=false,ready=false,secure=false,supply=0,refresh=0,horns=0
    let fighting=false
    const moved=new Set(),spent=new Set()
    function choose(v){
      const s=M.v4Visible(v)
      if(!s.units.some(u=>!u.side&&u.hp>0&&u.type==='leader'))return
      const c=M.v7Context(s),{chief,line,range}=c,d=M.distance
      const t=objective(M,c,spec,focus)
      if(!t)return
      focus=t.side
      const {goal,lord}=t
      const send=(action,stage,extra={})=>({action,stage,round,focus,goal:point(goal),visible:!!lord,...extra})
      const army=line.filter(active),stock=s.bag.tailwind??0
      const threat=spec.protect&&self(M,s,c)
      if(!n){
        secure=!!threat
        log.push({round,focus,goal:point(goal),stock,visible:!!lord,n:army.length,secure,
          closest:Math.min(99,...line.map(u=>d(u,goal))),guarded:t.guarded})
      }
      if(lord){
        const q=shot(M,v,c,t,false)
        if(q){
          const u=line.find(a=>a.id===q.act.id)
          const a=reinforce(M,c,u,q.act,spec)
          if(a)return send(a,'upgrade')
          fighting=true
          return send(q.act,'chief',{target:lord.id,health:lord.hp})
        }
        if(fighting&&horns<3){
          const choice=repeatUnit(M,c,lord)
          if(choice){
            const u=choice.u,{item,craft}=M.v11Orders
            const a=M.usable(s,u,'hourglass')?item(u,'hourglass'):
              M.usable(s,u,'skyhorn')?item(u,'skyhorn'):!s.bag.skyhorn&&craft(s,'skyhorn')
            if(a){
              if(a.kind==='use')horns++
              return send(a,'repeat',{target:lord.id,expected:choice.value})
            }
          }
        }
      }
      if(secure&&!ready){
        const a=commander(M,s,chief)
        if(a)return send(a,'protect')
        ready=true
      }
      if(!built&&supply++<21&&!refresh){
        const option=stockpile(M,s,spec)
        if(option)return send(option,'stock')
        const recruit=line.length<spec.size&&enlist(M,v,c,goal,spec)
        if(recruit)return send(recruit,'reinforce')
        built=true
      }
      if(stock>=spec.stock||round>=spec.launch)launched=true
      const stage=!launched&&spec.rally&&stock>=spec.stock-2
      if(!launched&&!stage)return
      const gate=stage?spec.rally:0
      const reserved=spec.protect?army.filter(u=>range.get(u).heal||M.formation(u)==='armor'||M.formation(u)==='line')
        .sort((a,b)=>d(a,chief)-d(b,chief)).filter(t=>d(t,chief)<=6).slice(0,spec.protect):[]
      const score=u=>d(u,goal)-range.get(u).reach-2*(range.get(u).reach>=3)
      const group=army.filter(t=>!reserved.includes(t)).sort((a,b)=>score(a)-score(b)).slice(0,spec.group)
      for(const u of group){
        if(moved.has(u.id)||!u.mp)continue
        moved.add(u.id)
        const order=approach(M,v,c,u,goal,gate,spec.axis)
        if(order){
          spent.add(u.id)
          return send(order,stage?'stage':'advance',{from:point(u),unit:u.type})
        }
      }
      if(!launched)return
      const useful=group.filter(u=>spent.has(u.id)&&u.mp<range.get(u).mp)
      if(shouldRefill(useful.length,!!lord,refresh)&&M.usable(s,chief,'tailwind')){
        moved.clear();spent.clear();refresh++
        return send(M.v11Orders.item(chief,'tailwind'),'pace')
      }
      const u=useful.find(u=>range.get(u).reach>=2&&score(u)<=range.get(u).mp)
      if(u&&refresh<10&&M.usable(s,u,'elixir')){
        moved.delete(u.id);spent.delete(u.id);refresh++
        return send(M.v11Orders.item(u,'elixir'),'pace')
      }
    }
    return {next(v=initial){
      if(closed)return {kind:'end'}
      if(!driver&&n<205){
        const e=choose(v)
        if(e){
          if(e.action.kind==='economy'&&!M.economy.quote(M.v4Visible(v),e.action))throw Error('Unquoted operation')
          n++
          ctx.notify(e)
          return e.action
        }
      }
      driver??=ctx.fallback(v)
      const a=driver.next(v)
      const waiting=spec.wait&&!launched&&round<spec.launch
      if(waiting&&(a.item==='tailwind'||a.kind==='move'&&!secure)){
        closed=true
        const action={kind:'end'}
        ctx.notify({round,action,stage:'hold',original:a})
        return action
      }
      if(a.kind==='end'&&secure){
        closed=true
        const s=M.v4Visible(v),u=s.units.find(t=>!t.side&&t.type==='leader')
        const action=u&&back(M,v,s,u)
        if(action){
          ctx.notify({round,action,stage:'escape',from:point(u)})
          return action
        }
      }
      return a
    }}
  }
}
export function shouldRefill(count,visible,used){
  return used<10&&count>=(visible?1:3)
}
export function expedition(M,ctx,stages,log=[]){
  const menus=stages.map(s=>campaign(M,ctx,s,log))
  return live=>{
    let step=stages.length-1
    while(step>=0&&live.round<stages[step].start)step--
    return step<0?ctx.fallback(live):menus[step](live)
  }
}
