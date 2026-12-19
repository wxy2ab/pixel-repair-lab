// Far from the opponent the route and muster helpers use distance, public
// terrain and movement budgets. Only units within one move of contact
// request per-hex battle forecasts. Each issued attack is previewed again.
import {approach,enlist} from './mistvale-evolution-outrider-wing.mjs'
import {stockpile} from './mistvale-evolution-outrider-column.mjs'
import {expedition,repeatUnit} from './mistvale-evolution-expedition-policy.mjs'
import {back} from './mistvale-evolution-sanctuary-policy.mjs'
const xy=u=>({x:u.x,y:u.y,z:u.z??0})
const ready=u=>!u.acted&&!u.guard&&!u.transport&&u.hp>0&&!u.z
const known=(M,s,p)=>!s.fog||M.explored(s,p)
const order=(u,p)=>({kind:'move',id:u.id,...xy(p)})
const legal=(M,s,u,p)=>!p.z&&p.cost<=u.mp&&known(M,s,p)&&!M.defensePreview?.(s,u,p)?.failed
export function closing(M,c,t){
  if(!t||!known(M,c.s,t))return []
  return c.line.filter(u=>ready(u)&&M.distance(u,t)<=u.mp+c.range.get(u).reach)
}
export function threat(M,c){
  const {s,chief,foes,range}=c
  return foes.filter(u=>u.side>0&&!u.guard&&known(M,s,u)&&
    M.distance(u,chief)<=range.get(u).mp+range.get(u).reach)
}
export function options(M,v,c,t,spec){
  const {range,s}=c,d=M.distance,rows=[]
  for(const u of closing(M,c,t)){
    const r=range.get(u)
    if(!ready(u))continue
    const cells=[u]
    if(u.mp)for(const p of M.moves(v,u.id,true)){
      if(d(p,t)<=r.reach&&legal(M,s,u,p))cells.push(p)
    }
    for(const p of cells){
      const here=u===p,from=here?u:{...u,...xy(p)}
      if(!M.inReach(s,from,t,r.reach))continue
      for(const [attack,w] of r.attacks.entries()){
        if(d(from,t)>w.reach)continue
        const odds=here?M.preview(s,u.id,t.id,attack):M.forecast(s,from,t,w)
        if(!odds)continue
        const out=M.expected(odds.attacker),counter=M.expected(odds.defender)
        const close=out*1.6>=t.hp||counter*1.6>=u.hp
        const fatal=close?M.exchangeOdds(from,t,odds):null
        const value=Math.min(t.hp,out)+18*(fatal?.kill??0)-spec.risk*(counter+14*(fatal?.loss??0))+
          (here?1.1:0)+spec.position*d(from,t)
        if(out>0)rows.push({u,from,attack,here,out,counter,value})
      }
    }
  }
  return rows.sort((a,b)=>b.value-a.value||a.u.id-b.u.id)
}

// Save a weak shooter for marking if several allies can exploit the
// debuff in this turn. Recheck the skill after physically walking into range.
export function mark(M,v,c,lord,group){
  if(!lord||!known(M,c.s,lord))return
  const focus=new Map()
  for(const t of group)if(!focus.has(t.u.id))focus.set(t.u.id,t)
  if(focus.size<3)return
  for(const {u} of [...focus.values()].reverse()){
    for(const skill of M.abilities(u)){
      if(!['fracture','mark','wake'].includes(skill)||M.skillPoints(u)<M.skillCost(skill))continue
      const spec=M.skills[skill]
      const act={kind:'skill',id:u.id,skill,target:lord.id}
      if(M.skillPreview(c.s,u.id,skill,lord.id))return act
      if(!u.mp||M.distance(u,lord)<=spec.reach)continue
      const p=M.moves(v,u.id,true).find(p=>M.distance(p,lord)<=spec.reach&&
        legal(M,c.s,u,p)&&M.inReach(c.s,{...u,...xy(p)},lord,spec.reach))
      if(p)return order(u,p)
    }
  }
}
export function returnToKeep(M,v,c){
  const {s,map,chief}=c
  if(!ready(chief)||!chief.mp||map.tiles[chief.y][chief.x]==='k')return
  const home=map.spawns.find(t=>!t.side&&t.type==='leader')
  if(!home)return
  const p=M.moves(v,chief.id,false).find(t=>!M.distance(t,home)&&legal(M,s,chief,t))
  if(p)return order(chief,p)
}

export function endgame(M,ctx,plan,log){
  const {first,spec}=plan,original=expedition(M,ctx,first,log)
  let launched=false
  return live=>{
    const round=live.round
    if(round<spec.start)return original(live)
    if(round>spec.stop)return ctx.fallback(live)
    const moved=new Set(),spent=new Set(),ordered=new Set(),tagged=new Set()
    let n=0,tries=0,shopping=true,returned=false,escaped=false,driver,closed=false,horns=0
    function choose(v){
      const s=M.v4Visible(v)
      if(!s.units.some(u=>!u.side&&u.hp>0&&u.type==='leader'))return
      const c=M.v7Context(s),{line,chief,range,ranked}=c,d=M.distance
      const foe=ranked.find(t=>t.lord&&known(M,s,t.lord))||
        ranked.find(t=>t.goal&&t.units.length)||ranked.find(t=>t.goal)
      const goal=foe?.goal,lord=foe?.lord
      const danger=threat(M,c)
      const event=(action,stage,extra={})=>({round,action,stage,focus:foe?.side??null,...extra})
      if(!n)log.push({round,danger:danger.length,n:line.length,hp:chief.hp,wind:s.bag.tailwind??0,
        goal:goal?xy(goal):null,enemyHP:lord?.hp??null,visible:!!lord,
        near:lord?closing(M,c,lord).length:0,stock:s.gold[0]})
      const shop=M.v11Orders,pool=s.commands?.[0]
      if(!returned){
        returned=true
        const a=spec.home&&!danger.length&&returnToKeep(M,v,c)
        if(a)return event(a,'home')
      }
      const fire=(t,items,lethal)=>{
        const best=items[0]
        if(!best)return
        const {u,from,out,counter,attack,here}=best
        if(lethal&&spec.mark&&!tagged.has(t.id)&&t.hp>out*1.5){
          const debuff=mark(M,v,c,t,items)
          if(debuff){
            if(debuff.kind==='skill')tagged.add(t.id)
            return event(debuff,'support',{target:t.id})
          }
        }
        if(lethal&&pool&&!pool.used&&pool.points>=3)return event({kind:'order',id:u.id,order:'charge'},'charge')
        if(here&&lethal&&!ordered.has(u.id)){
          const a=(!u.gear&&M.usable(s,u,'prism')&&shop.item(u,'prism','equip'))||
            (!u.tonic&&M.usable(s,u,'hawkbrew')&&shop.item(u,'hawkbrew'))||
            (attack===0&&shop.lesson(s,u,'flurry'))||
            (spec.tonic&&!u.tonic&&!s.bag.hawkbrew&&shop.craft(s,'hawkbrew'))
          if(a)return event(a,'enhance')
          ordered.add(u.id)
        }
        const a=here?{kind:'attack',id:u.id,target:t.id,attack}:order(u,from)
        return event(a,lethal?'duel':'defend',{target:t.id,hp:t.hp,out,counter,pairs:items.length})
      }
      if(lord){
        const direct=options(M,v,c,lord,spec)
        if(direct.length)return fire(lord,direct,true)
        if(horns<3&&(s.bag.skyhorn||s.bag.hourglass)){
          const q=repeatUnit(M,c,lord)
          if(q){
            const item=M.usable(s,q.u,'hourglass')?'hourglass':'skyhorn'
            if(M.usable(s,q.u,item)){horns++;return event(shop.item(q.u,item),'refresh')}
          }
        }
      }
      if(danger.length&&spec.safety){
        if(chief.hp+9<=M.stats(chief).hp){
          const heal=M.usable(s,chief,'potion')?shop.item(chief,'potion'):!s.bag.potion&&shop.craft(s,'potion')
          if(heal)return event(heal,'heal')
        }
        if(pool&&!pool.used&&pool.points>=2)return event({kind:'order',id:chief.id,order:'ward'},'ward')
        if(spec.safety>=2&&!escaped){
          escaped=true
          const escape=back(M,v,s,chief)
          if(escape)return event(escape,'escape')
        }
        if(!launched||spec.safety===3){
          const nearby=danger.sort((a,b)=>d(a,chief)-range.get(a).reach-d(b,chief)+range.get(b).reach)
          for(const t of nearby.slice(0,3)){
            const o=options(M,v,c,t,spec)
            if(o.length)return fire(t,o,false)
          }
        }
      }
      if(!goal)return
      if(shopping&&tries++<18){
        const extra=()=>line.length<spec.size&&enlist(M,v,c,goal,spec)
        const supply=()=>stockpile(M,s,spec)
        const a=spec.bowFirst?extra()||supply():supply()||extra()
        if(a)return event(a,'prepare')
        shopping=false
      }
      if((s.bag.tailwind??0)>=spec.stock||round>=spec.launch)launched=true
      const gate=launched?0:spec.gate
      if(gate||launched){
        const rank=u=>d(u,goal)-2*range.get(u).reach
        const group=line.filter(ready).sort((a,b)=>rank(a)-rank(b))
        for(const u of group){
          if(!u.mp||moved.has(u.id))continue
          moved.add(u.id)
          const a=approach(M,v,c,u,goal,gate,spec.axis)
          if(a){spent.add(u.id);return event(a,launched?'march':'rally')}
        }
        const useful=group.filter(t=>spent.has(t.id)&&t.mp<range.get(t).mp)
        if(launched&&useful.length>=(lord?1:3)&&M.usable(s,chief,'tailwind')){
          moved.clear();spent.clear()
          return event(shop.item(chief,'tailwind'),'wind')
        }
      }
    }
    return {next(v=live){
      if(closed)return {kind:'end'}
      if(!driver&&n<190){
        const e=choose(v)
        if(e){
          if(e.action.kind==='economy'&&!M.economy.quote(M.v4Visible(v),e.action))throw Error('Missing quote')
          n++
          ctx.notify(e)
          return e.action
        }
      }
      driver??=ctx.fallback(v)
      const a=driver.next(v)
      if(!launched&&(a.item==='tailwind'||a.kind==='move'&&spec.wait)){
        closed=true
        const action={kind:'end'}
        ctx.notify({round,action,stage:'stay',original:a})
        return action
      }
      return a
    }}
  }
}
