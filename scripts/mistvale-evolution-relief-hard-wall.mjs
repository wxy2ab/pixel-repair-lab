// A bodyguard only has value for a legal enemy firing line. Test projected
// enemy landing cells, then rerun the real forecast with the guard in place.
// These estimates never choose a command on behalf of another side.
import {landings,begin,place} from './mistvale-evolution-contact-field.mjs'
import {front} from './mistvale-evolution-rally-field-policy.mjs'
import {squad} from './mistvale-evolution-circuit-relief-initiative.mjs'
import {reserve,accepts} from './mistvale-evolution-pressure-hold.mjs'
const shield=(M,t)=>['armor','line'].includes(M.formation(t))
const move=(id,{x,y})=>({kind:'move',id,x,y,z:0})
const key=t=>t.x+'/'+t.y
export function protectedBy(M,field,ray,post){
  const {from,enemy,victim,index,base}=ray
  const u=field.units.find(t=>t.id===victim)
  if(!M.canScreen(from,u,post))return 0
  if(field.units.some(t=>t.id!==post.id&&t.id!==enemy&&M.canScreen(from,u,t)))return 0
  const shifted={...field,units:field.units.map(t=>t.id===post.id?post:t)}
  const shot=M.preview(shifted,enemy,victim,index)
  if(!shot||shot.distance<2||shot.attacker.magic||!shot.attacker.tactics.some(t=>t.label.en==='Screen'))return 0
  return Math.max(0,base-M.expected(shot.attacker))
}
export function rays(M,s,target){
  const out=[],states=new Map(),d=M.distance
  const foes=s.units.filter(t=>t.side>0&&t.hp>0&&!t.z&&!t.guard&&(!s.fog||M.explored(s,t)))
  for(const t of foes.sort((a,b)=>d(a,target)-d(b,target))){
    const r=M.stats(t)
    if(!r.attacks.some(a=>!a.magic&&a.reach>=2)||d(t,target)>r.reach+r.mp)continue
    if(!states.has(t.side))states.set(t.side,begin(M,s,t.side,s.round))
    const field=states.get(t.side),marks=[]
    const cells=landings(M,field,t.id).filter(p=>!p.z&&!p.special&&d(p,target)>=2&&d(p,target)<=r.reach)
      .sort((a,b)=>a.cost-b.cost||d(a,target)-d(b,target)).slice(0,9)
    for(const p of cells){
      const board=p.hold?field:place(field,t.id,p)
      const from=board.units.find(u=>u.id===t.id)
      let best
      for(const index of r.attacks.keys()){
        const f=M.preview(board,t.id,target.id,index)
        if(!f||f.attacker.magic||f.distance<2||f.attacker.tactics.some(a=>a.label.en==='Screen'))continue
        const base=M.expected(f.attacker)
        if(base>(best?.base??0))best={board,from,enemy:t.id,victim:target.id,index,base,weight:1/(1+.28*p.cost),path:p.path}
      }
      if(best)marks.push(best)
    }
    if(marks.length){
      const weight=marks.reduce((n,v)=>n+v.weight,0)
      for(const m of marks)out.push({...m,weight:m.weight/weight})
    }
    if(out.length>=42)break
  }
  return out
}
export function shelter(M,s,id,held){
  const target=s.units.find(t=>t.id===id&&!t.side&&t.hp>0&&!t.guard)
  if(!target||target.z||target.type==='leader'||M.stats(target).reach<2)return
  const d=M.distance
  const guards=s.units.filter(t=>!t.side&&t.type!=='leader'&&!t.guard&&!t.z&&!t.acted&&t.mp>0&&!t.transport&&
    t.hp>0&&t.id!==id&&shield(M,t)&&!held.has(t.id)&&d(t,target)<=t.mp+1)
  if(!guards.length)return
  const incoming=rays(M,s,target)
  if(!incoming.length)return
  let best
  for(const g of guards)for(const p of landings(M,s,g.id,{root:true})){
    if(p.hold||p.special||p.z||d(p,target)!==1)continue
    const post={...g,x:p.x,y:p.y,z:0,mp:g.mp-p.cost}
    let gain=0
    const lanes=new Set()
    for(const t of incoming){
      if(t.path.some(q=>key(q)===key(p)))continue
      const value=protectedBy(M,t.board,t,post)
      if(!value)continue
      gain+=t.weight*value
      lanes.add(t.enemy)
    }
    const score=gain-.055*p.cost
    if(score>Math.max(.28,best?.score??0)){
      best={action:move(g.id,p),protect:id,gain,score,lanes:[...lanes]}
    }
  }
  return best
}
export function coordinate(M,ctx,prior,{start,spec},log){
  return v=>{
    if(v.round<start||v.round>=start+spec.span)return prior(v)
    const done=new Set(),held=new Set()
    let driver,pending,protect,focus
    const send=(action,reason,props)=>{
      const e={stage:'sentry',round:v.round,reason,action,...props}
      ctx.notify(e);log.push(e)
      return action
    }
    return {next(live=v){
      if(!driver){
        const s=M.v4Visible(live)
        if(pending){
          const a=pending
          pending=null
          if(M.preview(s,a.id,a.target,a.attack)){
            protect=a.id
            return send(a,'finish')
          }
        }
        if(protect!=null&&held.size<spec.cover){
          const q=shelter(M,s,protect,held)
          protect=null
          if(q){
            const {action,...props}=q
            held.add(action.id)
            return send(action,'shield',props)
          }
        }
        if(done.size<spec.volley){
          const c=front(M,s)
          if(spec.bows)c.units=c.units.filter(t=>c.range.get(t).reach>=2&&!shield(M,t))
          const plan=squad(M,s,c,new Set([...done,...held]),focus)
          if(plan){
            const {first,team,expected,score}=plan
            done.add(first.id)
            focus=first.hit.target
            if(first.move)pending=first.hit
            else protect=first.id
            return send(first.move??first.hit,'volley',{team,expected,score,focus})
          }
        }
      }
      const view=[...held].reduce((q,id)=>reserve(q,{id,round:v.round}),live)
      driver??=prior(view)
      const action=driver.next(view)
      if([...held].every(id=>accepts(M,live,action,id)))return action
      // Never enact an artificial refill after masking leftover MP.
      held.clear()
      driver=ctx.fallback(live)
      return driver.next(live)
    }}
  }
}
