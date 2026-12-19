// All movement roots come from the acting player's public menu. Predictions
// beyond a root use known tiles only and cannot issue orders on their own.
import {visible} from './mistvale-evolution-harbor-clear.mjs'
import {masked} from './mistvale-evolution-relief-mask.mjs'
import {situation} from './mistvale-evolution-toll-position.mjs'
import {publicField,lanes} from './mistvale-evolution-detach-lanes.mjs'
import {hold} from './mistvale-evolution-inlet-ground-hold.mjs'

const key=p=>p.x+'/'+p.y
const unit=(s,id)=>s.units.find(u=>u.id===id)
const active=u=>u&&!u.acted&&u.hp>0&&!u.guard&&!u.transport&&!u.z
const points=s=>s.commands?.[0]?.used?0:s.commands?.[0]?.points??0
const weight=e=>e.dealt+30*e.kill-.12*e.taken-2*e.loss-.015*e.p.cost

// Check both execution orders, since an occupied final square can block
// the second path. Never count two firing cells of a single unit twice.
export function pair(edges){
  let best
  for(const a of edges)for(const b of edges){
    if(a.id===b.id||a.cell===b.cell||b.p.path.some(p=>key(p)===a.cell))continue
    const score=weight(a)+weight(b)+.02*weight(a)
    if(!best||score>best.score)best={a,b,score}
  }
  return best
}
export function provision(P,s,item){
  if(s.bag[item])return []
  const copy={...s,eco:structuredClone(s.eco),gold:[...s.gold],bag:{...s.bag}}
  const steps=[]
  for(let n=0;n<4;n++){
    const a=P.v11Orders.craft(copy,item)
    if(!a||!['craft','buy','sell'].includes(a.op)||!P.ecoAct(copy,a,[]))return
    steps.push(a)
    if(copy.bag[item])return steps
  }
}
function plan(P,b,t,mode){
  const {s}=b
  const march=mode==='relay'&&points(s)>=P.commandTypes.march.cost?3:0
  const actors=b.friends.filter(active).map(u=>{
    const r=P.stats(u),need=P.distance(u,t)-u.mp-r.reach
    return {id:u.id,need,mp:r.mp}
  }).sort((a,b)=>a.need-a.mp-(b.need-b.mp))
  if(actors.filter(a=>a.need<=a.mp+march).length<2)return
  const direct=actors.filter(a=>a.need<=0)
  if(direct.length>=2&&pair(lanes(P,s,t,publicField(P,s),true)))return {ids:direct.map(a=>a.id)}
  for(const item of ['tailwind','elixir']){
    if(item==='elixir'&&direct.length===0)continue
    const group=actors.filter(a=>a.need<=a.mp+march).slice(0,4)
    const dew=group.find(a=>a.need>0)??group[0]
    const picked=item==='tailwind'?group:group.filter(a=>a.need<=0||a===dew)
    if(picked.length<2||!provision(P,s,item))continue
    return {ids:picked.map(a=>a.id),item,owner:item==='tailwind'?b.lord.id:dew.id}
  }
}

function stage(P,v,b,u,t){
  if(!active(u)||!u.mp)return
  const {s}=b,r=P.stats(u),d=P.distance,before=d(u,t)
  if(before<=r.reach)return
  let best
  for(const p of P.moves(v,u.id,false)){
    if(p.z||!p.path?.length||p.cost>u.mp||d(p,t)>=before)continue
    if(!s.fog||P.explored(s,p)){
      if(P.wildAt?.(s,p)||P.defensePreview?.(s,u,p))continue
    }
    const cost=d(p,t)+.02*p.cost
    if(!best||cost<best.cost)best={cost,p}
  }
  if(best)return P.v11Orders.move(u,best.p)
}
// Only project the deterministic effect of a refill. Use the exact item
// implementation on private copies of the public unit list and bag.
export function projected(P,b,t,p){
  const {s}=b
  const copy={...s,units:s.units.map(u=>({...u})),bag:{...s.bag,[p.item]:1}}
  const u=unit(copy,p.owner)
  if(!u||!P.itemAction(copy,u,{kind:'use',item:p.item},[]))return
  const options=lanes(P,copy,t,publicField(P,copy),false)
  return pair(options)
}
// Live edges are rebuilt after every command. Unknown rays and risky
// landings are excluded even if the ordinary menu offers a move.
export function liveEdges(P,v,b,t){
  const {s}=b,field=publicField(P,s),out=[]
  if(!field.safe(t))return out
  for(const u of b.friends.filter(active)){
    const r=P.stats(u)
    if(P.distance(u,t)>u.mp+r.reach)continue
    const stay={x:u.x,y:u.y,z:0,hold:true,cost:0,path:[]}
    for(const p of [stay,...(u.mp?P.moves(v,u.id,false):[])]){
      if(p.z||!p.hold&&(!p.path?.length||p.cost>u.mp)||!field.safe(p))continue
      const d=P.distance(p,t)
      if(d>r.reach||!P.sight(s,p,t,field.tiles))continue
      if(!p.hold&&(P.wildAt?.(s,p)||P.defensePreview?.(s,u,p)))continue
      const at={...u,x:p.x,y:p.y,mp:u.mp-p.cost}
      for(const [attack,w] of r.attacks.entries()){
        if(d>w.reach)continue
        const f=p.hold?P.preview(s,u.id,t.id,attack):P.forecast(s,at,t,w)
        if(!f)continue
        const {dealt,kill,loss,taken}=P.exchangeOdds(at,t,f)
        out.push({id:u.id,cell:key(p),p,attack,dealt,kill,loss,taken})
      }
    }
  }
  return out
}
const describe=e=>({id:e.id,cell:e.cell,damage:e.dealt,kill:e.kill})
export function relay(q,mode){
  return (M,ctx,base,record)=>{
    const P=masked(visible(M)),defend=hold(q)(M,ctx,base,record)
    return view=>{
      if(view.round<=q.until)return defend(view)
      const b=situation(P,view),target=b?.foes.find(t=>t.u.type==='leader')?.u
      if(!target)return base(view)
      const p=plan(P,b,target,mode)
      if(!p)return base(view)
      let queue=p.item?p.ids.slice():[],march=false,phase=p.item?'stage':'fire'
      let count=0,shots=0,driver,committed=false
      function decide(v){
        const b=situation(P,v),t=b?.foes.find(a=>a.u.id===target.id)?.u
        if(!t)return
        const {s}=b
        if(phase==='stage'){
          while(queue.length){
            const u=unit(s,queue.shift())
            if(p.item==='elixir'&&u?.id!==p.owner)continue
            const a=stage(P,v,b,u,t)
            if(a)return {action:a,phase:march?'extend':'stage'}
          }
          const proof=projected(P,b,t,p)
          if(!proof&&mode==='relay'&&!march&&points(s)>=P.commandTypes.march.cost){
            const candidates=p.ids.flatMap(id=>{
              const group=P.recipients(s,id,'march').filter(u=>p.ids.includes(u.id))
              const value=group.reduce((a,u)=>a+Math.min(3,Math.max(0,P.distance(u,t)-P.stats(u).reach-P.stats(u).mp))+1,0)
              return group.length?[{id,group,value}]:[]
            }).sort((a,b)=>b.value-a.value)
            if(candidates.length){
              const {id,group}=candidates[0]
              march=true
              queue=group.map(u=>u.id)
              return {phase:'march',action:{kind:'order',order:'march',id}}
            }
          }
          if(proof){
            record({stage:'route-proof',round:v.round,slots:[describe(proof.a),describe(proof.b)]})
          }else if(mode==='strict')return
          else{
            const near=b.friends.filter(u=>active(u)&&p.ids.includes(u.id)&&
              P.distance(u,t)<=P.stats(u).reach+(p.item==='tailwind'||p.owner===u.id?P.stats(u).mp:u.mp))
            if(near.length<2)return
          }
          phase='supply'
        }
        if(phase==='supply'){
          const next=provision(P,s,p.item)
          if(!next)return
          if(next.length)return {phase,action:next[0]}
          const u=unit(s,p.owner)
          if(!u||!P.usable(s,u,p.item))return
          phase='fire'
          return {phase:'refill',action:P.v11Orders.item(u,p.item)}
        }
        const edges=liveEdges(P,v,b,t),proof=shots?null:pair(edges)
        if(!shots&&!proof)return
        const a=proof?.a??edges.sort((a,b)=>weight(b)-weight(a))[0]
        if(!a)return
        if(!committed){
          const slots=[describe(proof.a),describe(proof.b)]
          committed=true
          record({stage:'confirmed',round:v.round,slots})
          if(points(s)>=P.commandTypes.charge.cost&&P.recipients(s,a.id,'charge').length)
            return {phase:'charge',slots,action:{kind:'order',order:'charge',id:a.id}}
        }
        const u=unit(s,a.id)
        if(!a.p.hold)return {phase:'land',slot:describe(a),action:P.v11Orders.move(u,a.p)}
        if(!P.preview(s,a.id,t.id,a.attack))return
        const lesson=P.v11Orders.lesson(s,u,'flurry')
        if(lesson?.op==='train')return {phase:'improve',action:lesson}
        shots++
        return {phase:'fire',slot:describe(a),action:{kind:'attack',id:a.id,target:t.id,attack:a.attack}}
      }
      return {next(v=view){
        if(!driver&&count++<32){
          const a=decide(v)
          if(a){
            ctx.notify({stage:'relay',round:v.round,target:target.id,actors:p.ids,...a})
            return a.action
          }
          record({stage:'relay-stop',round:v.round,phase,shots,committed})
        }
        driver??=base(v)
        return driver.next(v)
      }}
    }
  }
}
