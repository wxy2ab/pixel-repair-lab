// Public one-move proposal at the first end with an ordinary incoming
// attack forecast. The controller never sees the archived or actual reply.
import {landings,begin,place} from './mistvale-evolution-contact-field.mjs'
import {opportunities} from './mistvale-evolution-beacon-reply.mjs'
import {shortlist} from './mistvale-evolution-beacon-prune.mjs'
import {staged} from './mistvale-evolution-maneuver-stage.mjs'
const active=t=>t.hp>0&&!t.guard&&!t.transport&&!t.z
const at=(unit,p)=>({...unit,x:p.x,y:p.y,z:p.z??0})
const point=p=>({x:p.x,y:p.y,z:p.z??0})
export function history(M,list){
  const fired=new Set(),moved=new Set(),spent=new Set()
  for(const a of list){
    if(a.kind==='move')moved.add(a.id)
    if(a.kind==='attack'||a.kind==='skill'&&M.skills[a.skill]?.kind==='attack')fired.add(a.id)
    if(a.kind==='attack'||a.kind==='skill')spent.add(a.id)
  }
  return {fired,moved,spent}
}
export function status(M,own,used){
  const all=own.filter(t=>active(t)&&t.type!=='leader'&&['line','armor'].includes(M.formation(t)))
  const free=all.filter(t=>!t.acted&&!used.spent.has(t.id))
  const ready=free.filter(t=>t.mp>0)
  return {all,free,ready}
}
export function rays(M,s,pairs,used){
  const units=new Map(s.units.map(t=>[t.id,t]))
  return shortlist(pairs,5,1).map((p,i)=>{
    const attacker=units.get(p.id),target=units.get(p.target),origin=at(attacker,p)
    const ranged=M.distance(origin,target)>=2,magic=!!M.stats(attacker).attacks[p.attack]?.magic
    const physical=ranged&&!magic
    const prior=physical?s.units.filter(t=>M.canScreen(origin,target,t)).map(t=>t.id):[]
    return {p,i,target,attacker,origin,physical,magic,prior,shot:used.fired.has(target.id),
      advanced:used.moved.has(target.id)}
  })
}
function projected(M,s,r,guard,cell,seat){
  const moved=place(s,guard.id,cell)
  const board=begin(M,moved,r.attacker.side,s.round+Number(r.p.actor<seat))
  const units=board.units.map(t=>t.id===r.p.id?at(t,r.p):t)
  const actor=units.find(t=>t.id===r.p.id),victim=units.find(t=>t.id===r.target.id)
  const f=M.preview({...board,units},actor.id,victim.id,r.p.attack)
  if(f&&!f.attacker.magic&&f.distance>=2&&f.attacker.tactics.some(t=>t.label.en==='Screen'))return true
  return false
}
export function inspect(M,live,pairs,list){
  const s=M.v4Visible(live),used=history(M,list)
  const own=s.units.filter(t=>!t.side&&active(t)),{all,free,ready}=status(M,own,used)
  const threats=rays(M,s,pairs,used),d=M.distance,tiles=M.mapOf(s).tiles
  const counts={troops:own.length,front:all.length,acted:all.length-free.length,
    empty:free.length-ready.length,ready:ready.length,legal:0,near:0,
    physical:threats.filter(t=>t.physical).length,open:threats.filter(t=>t.physical&&!t.prior.length).length,
    targets:new Set(threats.map(t=>t.target.id)).size,attacked:new Set(threats.filter(t=>t.shot).map(t=>t.target.id)).size,
    adjacent:0,screen:0,block:0,approach:0,unsafe:0}
  const candidates=[]
  for(const u of ready){
    const cells=landings(M,s,u.id,{root:true}).filter(p=>!p.hold&&p.cost>0&&p.cost<=u.mp&&!p.z)
    counts.legal+=cells.length
    if(cells.length)counts.near+=Number(cells.some(p=>threats.some(r=>r.target.id!==u.id&&d(p,r.target)===1)))
    for(const cell of cells){
      if(M.wildAt?.(s,cell)||M.defensePreview?.(s,u,cell)){counts.unsafe++;continue}
      const next=at(u,cell)
      if(threats.some(r=>r.prior.length===1&&r.prior[0]===u.id&&!M.canScreen(r.origin,r.target,next)))continue
      for(const r of threats){
        if(r.target.id===u.id||d(cell,r.target)!==1)continue
        counts.adjacent++
        const block=d(cell,r.origin)===0
        const screen=r.physical&&!r.prior.length&&M.canScreen(r.origin,r.target,next)&&
          projected(M,s,r,u,cell,live.seat)
        const approach=d(u,r.target)>1&&d(cell,r.attacker)<d(r.target,r.attacker)
        if(!screen&&!block&&!approach)continue
        const type=screen?'screen':block?'block':'approach'
        counts[type]++
        const terrain=tiles[cell.y][cell.x]
        const value=1000*screen+420*block+130*r.shot+40*r.advanced+35*(r.target.type==='leader')+
          12*(M.stats(r.target).reach>=3)+.2*M.groundPower(next,terrain)+.1*M.evasion(s,next)+
          4*u.hp/M.stats(u).hp-3*r.i-.5*cell.cost
        candidates.push({type,action:{kind:'move',id:u.id,...point(cell)},terrain,value,
          shield:u.type,formation:M.formation(u),mp:u.mp,cost:cell.cost,from:point(u),
          target:r.target.id,targetType:r.target.type,shot:r.shot,advanced:r.advanced,
          actor:r.attacker.id,ray:point(r.p),index:r.i,magic:r.magic,physical:r.physical})
      }
    }
  }
  candidates.sort((a,b)=>b.value-a.value)
  const offer=candidates[0]??null
  const reason=offer?.type??(!all.length?'no-front':!free.length?'spent':!ready.length?'no-mp':
    !counts.legal?'no-move':!counts.near?'too-far':!counts.adjacent?'unsafe':'wrong-side')
  return {counts,reason,offer}
}
export function controller(M,ctx,model,observed){
  const parent=staged(M,ctx,model,'both',[])
  let evaluated=false
  return v=>{
    const driver=parent(v),list=[]
    let done
    return {next(live=v){
      if(done)return done
      const command=driver.next(live)
      if(evaluated||live.round>30)return command
      if(command.kind!=='end'){list.push(command);return command}
      if(!live.units.some(t=>!t.side&&t.type==='leader'&&t.hp>0))return command
      const pairs=opportunities(M,live,live.seat)
      if(!pairs.length)return command
      evaluated=true
      const result=inspect(M,live,pairs,list)
      observed.push({round:live.round,...result})
      if(!result.offer)return command
      done=command
      const action=result.offer.action
      ctx.notify({stage:'cover',round:live.round,action})
      return action
    }}
  }
}
