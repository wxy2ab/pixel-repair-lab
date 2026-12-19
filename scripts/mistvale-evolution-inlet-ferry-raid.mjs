// One protected public observer per seat, using only visible commanders.
// Retain normal construction, recruitment and command memory until deployment.
import {scan} from './mistvale-evolution-inlet-crown-threat.mjs'

export const variants=[
  {name:'column',start:5,min:3},
  {name:'wing',start:5,min:2,split:true},
  {name:'early',start:3,min:3},
  {name:'wait',start:6,min:2},
  {name:'scout',start:4,min:2,scout:true},
  {name:'march',start:4,min:4},
  {name:'rush',start:5,min:1},
  {name:'reserve',start:6,min:4,split:true}
]
const units=(s,M)=>s.units.filter(u=>!u.z&&u.hp>0&&!u.transport&&!u.guard&&(!s.fog||M.explored(s,u)))
const movement=(u,p)=>({kind:'move',id:u.id,x:p.x,y:p.y,z:0})
const use=(u,item)=>({kind:'use',id:u.id,item})
const inRange=(M,u,target)=>M.distance(u,target)<=M.stats(u).reach+(u.acted?0:u.mp)

export function release(M,s,team,target,min){
  const stock=s.bag.tailwind??0
  const near=team.filter(u=>{
    const r=M.stats(u)
    return !u.acted&&M.distance(u,target)<=u.mp+stock*r.mp+r.reach-1
  })
  const ready=near.filter(u=>M.stats(u).reach>1)
  return {activate:!!stock&&near.length>=min&&ready.length>=Math.min(2,min),near:near.length,ranged:ready.length}
}
function focus(M,v,s,target){
  const shot=scan(M,v).find(t=>t.target===target.id)?.shots[0]
  if(!shot)return
  const u=s.units.find(a=>a.id===shot.id)
  if(!u||u.type==='leader')return
  if(shot.refresh)return M.usable(s,u,shot.refresh)?use(u,shot.refresh):null
  const pool=s.commands[0]
  if(!pool.used&&pool.points>=M.commandTypes.charge.cost&&M.recipients(s,u.id,'charge').length)
    return {kind:'order',order:'charge',id:u.id}
  if(shot.move)return movement(u,shot)
  if(M.preview(v,u.id,target.id,shot.attack))return {kind:'attack',id:u.id,target:target.id,attack:shot.attack}
}
function step(M,v,s,u,target,cache){
  const stats=M.stats(u),key=JSON.stringify([stats.mp,stats.mobility,target.x,target.y])
  // The public overlay replaces unknown terrain by flat ground. Only the
  // current actor's legal menu may authorize the actual step into fog.
  if(!cache.has(key))cache.set(key,M.distanceTo(s,u,[target]))
  const travel=cache.get(key)
  const score=p=>travel(p)+.08*M.distance(p,target)
  let best=score(u),chosen
  for(const p of M.moves(v,u.id,true)){
    if(!p.cost||p.z)continue
    const q=score(p)
    if(q<best){best=q;chosen=p}
  }
  if(chosen)return movement(u,chosen)
}
export function raid(options){
  const {start,split,scout,min}=options
  return (M,ctx,base,record)=>{
    let objective
    return initial=>{
      const old=base(initial)
      if(initial.config.victory!=='leaders'||initial.round<start)return old
      let deployed=false,retire=false,commit=false,done,orders=0
      const seen=new Set(),cache=new Map()
      return {next(v=initial){
        if(done)return done.next(v)
        if(retire)return old.next(v)
        const s=M.v4Visible(v),army=units(s,M)
        const own=army.filter(u=>!u.side),chief=own.find(u=>u.type==='leader')
        function fallback(){
          if(deployed){done=base(v);return done.next(v)}
          retire=true
          return old.next(v)
        }
        if(!chief||orders>=130)return fallback()
        const visible=army.filter(u=>u.side&&u.type==='leader').sort((a,b)=>M.distance(chief,a)-M.distance(chief,b))
        const same=visible.find(u=>u.id===objective?.id),enemy=same??visible[0]
        if(enemy)objective={id:enemy.id,x:enemy.x,y:enemy.y,z:0}
        else if(objective&&(!s.fog||M.explored(s,objective)))objective=null
        if(!objective)return fallback()
        const troop=own.filter(u=>u!==chief)
        if(!deployed){
          if(troop.length<3)return fallback()
          const a=old.next(v)
          if(['economy','bond','recruit','promote','equip'].includes(a.kind))return a
          deployed=true
        }
        const target=objective
        const odds=release(M,s,troop,target,min)
        if(odds.activate)commit=true
        const work=troop.filter(u=>{
          if(commit)return true
          const r=M.stats(u)
          if(scout&&s.round<start+2)return r.mp>=7
          return !split||r.reach>=2||r.mp>=7
        })
        function emit(action,role){
          orders++
          record({stage:'raid',role,round:v.round,action,stock:s.bag.tailwind??0,goal:target,commit,...odds})
          ctx.notify({stage:'raid',round:v.round,action})
          return action
        }
        if(enemy&&troop.some(u=>inRange(M,u,enemy))){
          const action=focus(M,v,s,enemy)
          if(action)return emit(action,'focus')
        }
        const squad=work.filter(u=>!u.acted&&u.mp&&!seen.has(u.id))
        squad.sort((a,b)=>M.stats(b).reach-M.stats(a).reach||M.distance(a,target)-M.distance(b,target))
        for(const u of squad){
          seen.add(u.id)
          const move=step(M,v,s,u,target,cache)
          if(move)return emit(move,work.length===troop.length?'column':'wing')
        }
        if(commit&&M.usable(s,chief,'tailwind')&&troop.some(u=>!u.acted&&u.mp<M.stats(u).mp)){
          cache.clear();seen.clear()
          return emit(use(chief,'tailwind'),'accelerate')
        }
        if(!work.length||commit||troop.some(u=>inRange(M,u,target)))return fallback()
        return emit({kind:'end'},'regroup')
      }}
    }
  }
}
