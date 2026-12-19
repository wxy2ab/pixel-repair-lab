// Visible formation support. Stage date is selected offline. No previous
// commands, target IDs, hidden opponents or future states enter this module.
import {restore} from './mistvale-evolution-rally-field-origin.mjs'
const ready=u=>!u.acted&&!u.guard&&!u.transport&&!u.z&&u.hp>0
const power=r=>Math.max(0,...r.attacks.map(w=>w.damage*w.strikes))
export function front(M,s){
  const c=M.v7Context(s),d=M.distance,{line,range,chief}=c
  const foes=c.foes.filter(u=>u.side>0&&u.hp>0&&!u.guard&&(!s.fog||M.explored(s,u)))
  const units=[chief,...line].filter(u=>u&&u.hp>0&&!u.guard&&!u.transport&&!u.z)
  const meta=new Map()
  for(const u of units){
    const r=range.get(u)
    let danger=0,reach=0,here=0,close=0
    for(const t of foes){
      const x=d(u,t),e=range.get(t)
      if(x<=e.mp+e.reach)danger+=power(e)*(x<=e.reach?1:.55)
      if(x<=r.reach+u.mp)reach++
      if(x<=r.reach)here++
      if(x<=r.mp+r.reach)close++
    }
    const hurt=r.hp-u.hp
    const score=power(r)*(.7+1.05*!!reach+.65*!!here)+2*r.reach+Math.min(24,danger*.25)
    meta.set(u,{danger,reach,here,close,hurt,score})
  }
  return {...c,units,meta,foes,front:units.toSorted((a,b)=>meta.get(b).score-meta.get(a).score)}
}

export function order(M,s,c,spec,late=false){
  const pool=s.commands?.[0]
  if(!pool||pool.used)return
  let best
  const names=late?['march']:['heal','charge','ward']
  for(const name of names){
    if(pool.points<M.commandTypes[name].cost)continue
    for(const u of c.units){
      const group=M.recipients(s,u.id,name)
      let score=0
      for(const t of group){
        const q=c.meta.get(t)
        if(!q)continue
        if(name==='heal')score+=Math.min(q.hurt,12)*(q.danger?1.55:.7)*(t===c.chief?2.2:1)
        if(name==='charge'&&ready(t)&&q.reach)score+=Math.min(18,q.score*.22)
        if(name==='ward'&&q.danger)score+=Math.min(15,q.danger*.24)*(t===c.chief?1.8:1)
        if(name==='march'&&ready(t)&&q.close&&!q.reach)score+=10
      }
      if(spec===1)score*=name==='charge'?1.4:name==='heal'?.85:.8
      if(score<(name==='march'?10:14)||score<=(best?.score??0))continue
      best={action:{kind:'order',order:name,id:u.id},score,group:group.map(t=>t.id)}
    }
  }
  return best
}

export function support(M,s,c,served){
  let best
  for(const u of c.units.filter(ready)){
    const x=c.meta.get(u)
    if(x.here||x.reach&&u!==c.chief||served.has(u.id))continue
    for(const skill of M.abilities(u)){
      const r=M.skills[skill]
      if(!['buff','heal'].includes(r.kind)||r.enemy||M.skillPoints(u)<M.skillCost(skill))continue
      if(r.kind==='buff'&&!['damage','accuracy','guard','evade','crit'].includes(r.stat))continue
      const defensive=['guard','evade'].includes(r.stat)
      for(const t of c.front){
        if(u===t||M.distance(u,t)>r.reach)continue
        const q=c.meta.get(t)
        const worth=r.kind==='heal'?Math.min(q.hurt,r.power+c.range.get(u).heal)*(q.danger?2:1):
          defensive?Math.min(25,q.danger*.45):q.close&&ready(t)?q.score*.18:0
        if(worth<=Math.max(8,best?.worth??0))continue
        const p=M.skillPreview(s,u.id,skill,t.id)
        if(p&&!p.selfCost)best={action:{kind:'skill',skill,id:u.id,target:t.id},worth}
      }
    }
  }
  return best?.action
}
function prep(M,s,c,spec){
  const shop=M.v11Orders
  const wounded=c.front.find(u=>{
    const q=c.meta.get(u)
    return q.hurt>=14&&(u===c.chief||q.danger>=u.hp||q.reach&&c.range.get(u).reach>=2)
  })
  if(wounded){
    if(M.usable(s,wounded,'potion'))return shop.item(wounded,'potion')
    const a=!s.bag.potion&&shop.craft(s,'potion')
    if(a)return a
  }
  const team=c.front.filter(u=>ready(u)&&u!==c.chief)
  for(const u of team){
    if(!u.gear)for(const item of ['emberseal','prism','trueglass','keenlens','cloak']){
      if(M.usable(s,u,item))return shop.item(u,item,'equip')
    }
    if(!u.tonic&&c.meta.get(u).reach&&M.usable(s,u,'hawkbrew'))return shop.item(u,'hawkbrew')
  }
  const first=team[0]
  if(!first)return
  const train=()=>shop.lesson(s,first,'flurry')
  const gear=()=>!s.bag.prism&&!first.gear&&shop.craft(s,'prism')
  const boost=()=>!first.tonic&&!s.bag.hawkbrew&&c.meta.get(first).reach&&shop.craft(s,'hawkbrew')
  const pace=()=>spec===1&&!s.bag.tailwind&&shop.craft(s,'tailwind')
  return spec===1?pace()||train()||gear()||boost():gear()||train()||boost()
}

// Do not fire a global refill merely because a unit spent movement.
// A still-ready ally must now be plausibly able to engage but short of MP.
export function late(M,s,c,spec){
  const stalled=c.units.filter(u=>ready(u)&&c.meta.get(u).close&&!c.meta.get(u).reach&&u.mp<c.range.get(u).mp)
  if(!stalled.length)return
  const march=order(M,s,c,spec,true)
  if(march&&stalled.length<=2)return march.action
  if(stalled.length>=2&&M.usable(s,c.chief,'tailwind'))return M.v11Orders.item(c.chief,'tailwind')
  if(march)return march.action
  const u=stalled.find(t=>M.usable(s,t,'elixir'))
  if(u)return M.v11Orders.item(u,'elixir')
}

export function field(M,ctx,model,task,log){
  const {script,start,span,spec}=task
  const prior=restore(M,ctx,script,model)
  return live=>{
    const round=live.round
    if(round<start||round>=start+span)return prior(live)
    let driver,purchases=0,skills=0,checked=false,refilled=false
    const served=new Set()
    const commit=(action,stage,more={})=>{
      const entry={round,action,stage,...more}
      ctx.notify(entry)
      log.push(entry)
      return action
    }
    return {next(v=live){
      if(!driver&&refilled)driver=ctx.fallback(v)
      if(!driver){
        const s=M.v4Visible(v),c=front(M,s)
        if(!checked){
          checked=true
          const item=order(M,s,c,spec)
          if(item)return commit(item.action,'field-order',{group:item.group})
        }
        if(purchases<(spec===1?4:5)){
          const action=prep(M,s,c,spec)
          if(action){
            purchases++
            return commit(action,'field-store')
          }
        }
        if(skills<2){
          const action=support(M,s,c,served)
          if(action){
            served.add(action.id)
            skills++
            return commit(action,'field-skill')
          }
        }
        driver=prior(v)
      }
      const a=driver.next(v)
      if(!refilled&&a.kind==='end'){
        refilled=true
        const s=M.v4Visible(v),c=front(M,s)
        const action=late(M,s,c,spec)
        if(action){
          driver=null
          return commit(action,'field-refill')
        }
      }
      return a
    }}
  }
}
