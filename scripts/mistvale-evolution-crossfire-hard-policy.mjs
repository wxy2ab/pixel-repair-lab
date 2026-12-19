// A public firing assignment. Allocate scarce shooters across enemies,
// avoiding duplicate destinations or spending a finisher on a partial hit.
import {landings,place} from './mistvale-evolution-contact-field.mjs'
import {previousDriver} from './mistvale-evolution-bastion-hard-source.mjs'
const active=u=>u.hp>0&&!u.guard&&!u.transport&&!u.z
const slot=p=>p.x+'/'+p.y
const move=(id,p)=>({kind:'move',id,x:p.x,y:p.y,z:0})
// A candidate group must predict enough total damage for the target. The
// approximation is deliberately conservative about incompatible positions.
// Re-evaluate after each real attack instead of executing planned outcomes.
export function allocate(rows,targets,spec){
  const alt=new Map(),occupied=new Map()
  for(const q of rows){
    if(!alt.has(q.id))alt.set(q.id,new Set())
    alt.get(q.id).add(q.target)
    if(!occupied.has(q.cell))occupied.set(q.cell,new Set())
    occupied.get(q.cell).add(q.id)
  }
  const plans=[]
  for(const t of targets){
    const group=rows.filter(q=>q.target===t.id)
    if(!group.length)continue
    const options=new Map()
    for(const q of group)options.set(q.id,(options.get(q.id)??0)+1)
    const score=q=>Math.min(t.hp,q.out)+16*q.kill-spec.cost*q.loss+1.25*q.here-
      2*Math.log(alt.get(q.id).size)-.7*(occupied.get(q.cell).size-1)-.6*Math.log(options.get(q.id))
    group.sort((a,b)=>score(b)-score(a)||a.id-b.id)
    const users=new Set(),cells=new Set(),crew=[]
    let harm=0,price=0,stock=0
    for(const q of group){
      if(users.has(q.id)||cells.has(q.cell))continue
      if(harm>=t.hp||crew.length>=5)break
      users.add(q.id);cells.add(q.cell);crew.push(q)
      harm+=q.out;price+=q.loss;stock+=Math.log(alt.get(q.id).size)
    }
    const margin=Math.min(1,harm/Math.max(t.hp,1))
    const priority=t.threat*margin*(.47+.53*margin)-spec.cost*price-
      stock*1.4-4*(crew.length-1)+7*(harm>=t.hp)+12*crew[0].kill
    if(priority>1)plans.push({first:crew[0],target:t.id,crew:crew.map(q=>q.id),priority,harm,hp:t.hp})
  }
  return plans.sort((a,b)=>b.priority-a.priority||a.target-b.target)[0]
}
export function choose(M,v,spec){
  const s=M.v4Visible(v),d=M.distance,visible=t=>!s.fog||M.explored(s,t)
  const army=s.units.filter(u=>active(u)&&!u.side),lord=army.find(u=>u.type==='leader')
  if(!lord)return
  const enemy=s.units.filter(u=>u.side>0&&active(u)&&visible(u))
  const actors=army.filter(u=>u!==lord&&!u.acted&&enemy.some(t=>d(u,t)<=u.mp+M.stats(u).reach))
  if(!actors.length)return
  const stats=new Map([...army,...enemy].map(t=>[t,M.stats(t)]))
  const tiles=M.mapOf(s).tiles,rows=[],goals=[]
  const mask=s.fog?tiles.map((row,y)=>Array.from(row,(t,x)=>visible({x,y,z:0})?t:'m')):tiles
  for(const u of enemy){
    const r=stats.get(u),threatens=t=>d(u,t)<=r.mp+r.reach
    const near=army.filter(threatens),attack=Math.max(0,...r.attacks.map(w=>w.damage*w.strikes))
    const threat=attack*.7+10+7*(r.reach>=3)+spec.lord*threatens(lord)+
      3*Math.min(4,near.filter(t=>t.hp<attack).length)+46*(u.type==='leader')
    goals.push({id:u.id,hp:u.hp,threat,u})
  }
  const risk=new Map()
  function danger(p){
    const k=slot(p)
    if(!risk.has(k))risk.set(k,enemy.reduce((n,t)=>{
      const q=stats.get(t),gap=d(p,t)-q.reach
      return n+(gap<=0?3:gap<=q.mp?1:0)
    },0))
    return risk.get(k)
  }
  for(const u of actors.slice(0,24)){
    const r=stats.get(u)
    const cells=landings(M,s,u.id,{root:true}).filter(p=>!p.z&&!p.special)
    for(const t of goals){
      if(d(u,t.u)>u.mp+r.reach)continue
      const score=p=>2*p.hold+.04*M.groundPower(u,tiles[p.y][p.x])+.5*d(p,t.u)-.05*p.cost-.42*danger(p)
      const feasible=cells.filter(p=>d(p,t.u)<=r.reach&&M.sight(s,p,t.u,mask))
      for(const p of feasible.sort((a,b)=>score(b)-score(a)).slice(0,2)){
        const at=p.hold?s:place(s,u.id,p),from=at.units.find(w=>w.id===u.id)
        let best
        for(const attack of r.attacks.keys()){
          const desc=M.preview(at,u.id,t.id,attack)
          if(!desc)continue
          const q=M.exchangeOdds(from,t.u,desc)
          const loss=q.taken+15*q.loss+Math.max(0,danger(p)-danger(u))*.85
          const out=M.expected(desc.attacker),net=q.dealt+12*q.kill-spec.cost*loss
          if(net<=1||best&&net<=best.net)continue
          best={id:u.id,target:t.id,cell:slot(p),here:p.hold,loss,out,net,kill:q.kill,
            action:{kind:'attack',id:u.id,target:t.id,attack},position:p.hold?null:move(u.id,p)}
        }
        if(best)rows.push(best)
      }
    }
  }
  return allocate(rows,goals,spec)
}
export function parent(M,ctx,model,controller){
  const start=previousDriver(M,ctx,model,controller)
  const plan=controller.task.controller
  if(plan.kind!=='shift')return start
  return live=>{
    let q=start(live),resumed=false
    if(live.round!==plan.start)return q
    return {next(v=live){
      try{return q.next(v)}catch(e){
        if(resumed||e.message!=='Lost public opportunity')throw e
        resumed=true
        q=ctx.fallback(v)
        const action=q.next(v)
        ctx.notify({round:v.round,stage:'shift-unavailable',action})
        return action
      }
    }}
  }
}
export function send(ctx,log,round,action,reason,info={}){
  const t={stage:'sentry',round,action,reason,...info}
  ctx.notify(t);log.push(t)
  return action
}
export function covering(M,ctx,prior,start,spec,log){
  return live=>{
    if(live.round<start||live.round>=start+spec.span)return prior(live)
    let base,order,n=0
    return {next(v=live){
      if(!base){
        if(order){
          const hit=order
          order=null
          if(M.preview(M.v4Visible(v),hit.id,hit.target,hit.attack))
            return send(ctx,log,v.round,hit,'fire')
        }
        if(n++<spec.max){
          const plan=choose(M,v,spec)
          if(plan){
            const {first,crew,harm,hp,target}=plan
            if(first.position)order=first.action
            return send(ctx,log,v.round,first.position??first.action,first.position?'enter':'fire',
              {crew,harm,hp,target})
          }
        }
        base=prior(v)
      }
      return base.next(v)
    }}
  }
}
export function crossfire(M,ctx,model,{controller,start,spec},log){
  return covering(M,ctx,parent(M,ctx,model,controller),start,spec,log)
}
