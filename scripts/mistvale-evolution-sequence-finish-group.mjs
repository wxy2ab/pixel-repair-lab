import {digest} from './mistvale-v13-auto-jobs.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {trials,options} from './mistvale-evolution-sequence-hard-games.mjs'
import {close} from './mistvale-evolution-sequence-close.mjs'
import {conserve} from './mistvale-evolution-relief-hard-aim.mjs'
import {shots,actions,preset} from './mistvale-evolution-sequence-volley.mjs'
import {send} from './mistvale-evolution-crossfire-hard-policy.mjs'
const revision=version([import.meta.url,...['sequence-hard-games','sequence-volley','sequence-close',
 'sequence-boost','sequence-hard-press','crossfire-hard-policy','relief-hard-aim'].map(k=>'mistvale-evolution-'+k+'.mjs')])

// Delay charge until one shooter has moved to join a nearby squad.
// Score real, legal rally cells by the number of likely recipients who
// can threaten the commander, with a preference for unspent movement.
export function choices(M,v,goal){
  const s=M.v4Visible(v),pool=s.commands?.[0],q=shots(M,v,goal)
  if(!q||!pool||pool.used||pool.points<M.commandTypes.charge.cost)return []
  const lord=s.units.find(u=>u.id===goal)
  const eligible=q.best.map(t=>t.u)
  const all=[]
  for(const u of eligible){
    const stat=M.stats(u)
    for(const p of M.moves(v,u.id,true)){
      if(p.cost>u.mp||!p.cost||p.z||s.fog&&!M.explored(s,p)||M.wildAt?.(s,p)||M.defensePreview?.(s,u,p)?.failed)continue
      if(M.distance(p,lord)>u.mp-p.cost+stat.reach)continue
      const group=eligible.filter(t=>t.id!==u.id&&M.distance(p,t)<=1)
      if(!group.length)continue
      const hits=t=>Math.max(...M.stats(t).attacks.map(w=>w.strikes))
      const value=hits(u)+group.reduce((n,t)=>n+hits(t),0)
      all.push({move:{kind:'move',id:u.id,x:p.x,y:p.y,z:0},ids:[u.id,...group.map(t=>t.id)].sort((a,b)=>a-b),
        value,cost:p.cost,here:M.distance(p,lord)<=stat.reach})
    }
  }
  all.sort((a,b)=>b.value-a.value||+b.here-+a.here||a.cost-b.cost)
  return all.filter((t,i)=>all.findIndex(q=>q.ids.join('/')===t.ids.join('/'))===i)
}
export function surge(M,v,u){
  const s=M.v4Visible(v),pool=s.commands?.[0]
  if(pool&&!pool.used&&pool.points>=M.commandTypes.charge.cost&&M.recipients(s,u,'charge').length)
    return {kind:'order',order:'charge',id:u}
}
export function finish(M,ctx,model,task,log){
  const {start,spec}=task,prior=close(M,ctx,model,task,log)
  return live=>{
    if(live.round!==start+spec.delay+1+spec.volley)return prior(live)
    let driver=prior(conserve(live)),index=0,done=false,goal,pending,center
    return {next(v=live){
      if(done)return driver.next(v)
      const emit=(a,k,attrs)=>send(ctx,log,v.round,a,k,attrs)
      if(!goal){
        const a=driver.next(conserve(v)),s=M.v4Visible(v)
        if(a.kind!=='attack'||!s.units.some(t=>t.side&&t.id===a.target&&t.type==='leader'&&
          (!s.fog||M.explored(s,t))))return a
        goal=a.target
        const first=choices(M,v,goal)[spec.pick]
        if(first){center=first.move.id;return emit(first.move,'regroup',{goal,pick:spec.pick,ids:first.ids})}
      }
      if(center){
        const a=surge(M,v,center)
        center=null
        if(a)return emit(a,'surge',{goal})
      }
      if(pending){
        const a=pending
        pending=null
        if(M.preview(M.v4Visible(v),a.id,a.target,a.attack))return emit(a,'confirm')
      }
      const q=shots(M,v,goal)
      if(q?.best.length&&index<12){
        const rank=spec.ranks[index++]??0
        const [a,b]=actions(q.best[rank]??q.best[0],goal)
        pending=b
        return emit(a,'finish',{goal,hp:q.hp,rank,options:q.best.length})
      }
      done=true
      driver=ctx.fallback(v)
      return driver.next(v)
    }}
  }
}
export function contest(specs,name,source,opts){
  return trials(finish,specs.map(([pick,ranks],i)=>({id:'6-39',arm:name+'-'+i,
    spec:{...preset,bank:true,pick,ranks}})),digest([revision,version([source])]),opts)
}
export {options}
