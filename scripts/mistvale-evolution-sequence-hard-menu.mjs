// The ordinary commander chooses every action. Limit risky destinations
// inside its call only. Leave enemy, projected and other-board menus alone.
import {version} from './mistvale-evolution-jobs.mjs'
import {parent,send} from './mistvale-evolution-crossfire-hard-policy.mjs'
import {trials,contact,options} from './mistvale-evolution-sequence-hard-games.mjs'
const revision=version([import.meta.url,...['sequence-hard-games','crossfire-hard-policy','maneuver-policy',
 'rendezvous-play','adaptive-driver'].map(t=>'mistvale-evolution-'+t+'.mjs')])
const fit=u=>u.hp>0&&!u.transport&&!u.guard&&!u.z
const guard=(M,u)=>['line','armor'].includes(M.formation(u))
export function bound(M,v,spec,metric,invoke){
  const s=M.v4Visible(v),d=M.distance
  const line=s.units.filter(u=>!u.side&&fit(u)),lord=line.find(u=>u.type==='leader')
  if(!lord)return invoke()
  const foes=s.units.filter(u=>u.side>0&&fit(u)&&(!s.fog||M.explored(s,u)))
  const points=new Map(line.map(u=>[u.id,{u,r:M.stats(u),wall:guard(M,u)}]))
  const moves=M.moves
  M.moves=function(board,id,...args){
    const cells=moves.call(this,board,id,...args)
    if(board.side||board.config!==v.config||!points.has(id))return cells
    const {u,r,wall}=points.get(id)
    if(u===lord||u.acted||!u.mp||spec.back&&r.reach<3)return cells
    const current=d(lord,u),limit=spec.radius+wall
    const allowed=cells.filter(p=>{
      if(p.z||d(lord,p)<=limit||d(lord,p)<current)return true
      if(foes.some(t=>d(t,p)<=r.reach))return true
      if(spec.cover){
        const body={...u,x:p.x,y:p.y}
        const screen=line.filter(t=>t!==u&&d(t,p)<=1&&guard(M,t))
        if(screen.length&&foes.some(t=>screen.some(z=>M.canScreen(t,body,z))))return true
      }
      return false
    })
    if(allowed.length!==cells.length){
      metric.removed+=cells.length-allowed.length
      metric.actors.add(id)
    }
    return allowed
  }
  try{return invoke()}finally{M.moves=moves}
}
export function restricted(M,ctx,model,{controller,start,spec},log){
  let events=[]
  const previous=parent(M,{...ctx,notify:t=>events.push(t)},model,controller)
  return live=>{
    const enabled=live.round>=start&&live.round<start+spec.span
    const count=()=>({removed:0,actors:new Set()})
    let metric=count()
    const apply=(v,fn)=>enabled?bound(M,v,spec,metric,fn):fn()
    const driver=apply(live,()=>previous(live))
    return {next(v=live){
      const a=apply(v,()=>driver.next(v))
      const records=events
      events=[]
      if(metric.removed){
        const info={actors:[...metric.actors],removed:metric.removed,stages:records.map(t=>t.stage)}
        metric=count()
        return send(ctx,log,v.round,a,'menu',info)
      }
      records.forEach(ctx.notify)
      return a
    }}
  }
}
export function run({group='menu',...opts}={}){
  const presets={menu:{radius:5,span:2},screen:{radius:5,span:2,back:true,cover:true},stay:{radius:4,span:4},
    pause:{radius:6,span:1,back:true},open:{radius:7,span:3}}
  const spec=presets[group]
  if(!spec)throw Error('Unknown position plan')
  return trials(restricted,contact.map(id=>({id,arm:group,spec})),revision,opts)
}
if(import.meta.main)run(options())
