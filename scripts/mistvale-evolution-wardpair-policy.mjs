// A mobile reserve guards one or two avenues. Only the first step of a
// joint plan is issued. We never move an opponent to its hypothesized aim.
import {landings,place,begin} from './mistvale-evolution-contact-field.mjs'
import {group,plans} from './mistvale-evolution-maneuver-policy.mjs'
import {staged,approach,routes,local} from './mistvale-evolution-maneuver-stage.mjs'
import {sighting} from './mistvale-evolution-rendezvous-sight.mjs'
import {masked} from './mistvale-evolution-relief-mask.mjs'
import {reserve,accepts} from './mistvale-evolution-pressure-hold.mjs'
import {finish} from './mistvale-evolution-detach-policy.mjs'

export const variants=['pair','short','release']
const loc=p=>({x:p.x,y:p.y,z:0})
const tileKey=p=>p.x+'/'+p.y
const at=(s,id)=>s.units.find(u=>u.id===id)
const point=(lane,n)=>lane.path[Math.min(n,lane.path.length-1)]
export function partners(M,team,prior){
  const {roles,anchor}=team,d=M.distance
  let best
  for(const f of roles){
    if(f.role!=='screen'||f.u.acted||f.u.hp<f.r.hp*.48||d(f.u,anchor)>9)continue
    for(const b of roles){
      if(!['archer','medic','striker'].includes(b.role)||b.u.acted||d(b.u,anchor)>9)continue
      if(b.role==='striker'&&b.r.reach<2)continue
      const bonus=prior?.front===f.u.id&&prior?.back===b.u.id?10:0
      const score=bonus+.09*f.u.hp+.05*f.r.physicalDefense+2*(b.role==='medic')+b.r.reach-
        .62*d(b.u,f.u)-.27*(d(f.u,anchor)+d(b.u,anchor))
      if(Number.isFinite(score)&&(!best||best.score<score))
        best={front:f.u.id,back:b.u.id,role:b.role,score}
    }
  }
  return best
}
export function lanesOf(M,frame,teams){
  const lanes=routes(frame,approach(teams)).filter(t=>t.path.length>=6)
  const sum=lanes.reduce((v,t)=>v+t.press,0)
  return lanes.map(t=>({side:t.side,press:t.press,w:t.press/sum,post:point(t,4),
    rear:point(t,3),axis:point(t,8),gate:point(t,5)}))
}
// Score a formation against the distribution of likely approaches, with
// partial weight on its worst flank. A single peak is not a commitment.
export function formationValue(M,lanes,f,b){
  const d=M.distance,gap=d(f,b)
  let expected=0,worst=Infinity,cover=0
  for(const lane of lanes){
    const guards=M.canScreen(lane.axis,b,f)
    const delta=d(b,lane.axis)-d(f,lane.axis)
    const value=5.6*guards+1.3*delta-1.2*d(f,lane.post)-.82*d(b,lane.rear)
    if(guards)cover+=lane.w
    expected+=lane.w*value
    worst=Math.min(worst,value)
  }
  return {cover,value:.78*expected+.22*worst-1.35*Math.abs(gap-1)}
}
function options(M,s,frame,u,lanes,front,root,partner,swapped){
  const d=M.distance,out=[]
  for(const p of landings(M,s,u.id,{root})){
    const tile=frame.tiles[p.y]?.[p.x]
    if(p.z||p.special||!tile||tile==='?'||tile==='w'||tile==='m')continue
    const home=frame.homes.find(t=>!t.side)
    const depth=d(home,p)
    if(!p.hold&&(depth>7||depth<2))continue
    const a={...u,...loc(p)}
    const ground=.09*M.groundPower(a,tile)+.047*M.evasion(s,a)
    // An actual shield must stand on a shortest ray toward the attacker.
    const merit=lanes.reduce((v,t)=>v+t.w*(-d(p,front?t.post:t.rear)+
      (swapped&&M.canScreen(t.axis,front?partner:a,front?a:partner)?4:0)),0)
    const rating=merit+ground-.12*p.cost-.45*Math.abs(depth-(front?4:3))
    out.push({p,ground,rating})
  }
  const top=out.sort((a,b)=>b.rating-a.rating).slice(0,4)
  const stand=out.find(t=>t.p.hold)
  if(stand&&!top.includes(stand))top.push(stand)
  return top
}
function extend(M,state,frame,lanes,pair,j){
  const s=j?begin(M,state.s,0,state.s.round+1):state.s
  const out=[]
  // Backline first lets a guard occupy the vacated tile. Also explore
  // the reverse order, since the guard can instead free an archer's lane.
  for(const id of [pair.back,pair.front]){
    const second=id===pair.back?pair.front:pair.back
    const a=at(s,id),b=at(s,second)
    for(const x of options(M,s,frame,a,lanes,id===pair.front,!j,b,false)){
      const v=place(s,id,x.p)
      for(const y of options(M,v,frame,b,lanes,second===pair.front,false,at(v,id),true)){
        const u=place(v,second,y.p),f=at(u,pair.front),r=at(u,pair.back)
        const {cover,value}=formationValue(M,lanes,f,r)
        const commands=[[id,x.p],[second,y.p]].flatMap(([who,p])=>p.hold?[]:[{kind:'move',id:who,...loc(p)}])
        const gain=value+x.ground+y.ground-.22*(x.p.cost+y.p.cost)-.55*commands.length
        if(!Number.isFinite(gain))throw Error('Invalid reserve value')
        const step={front:loc(f),back:loc(r),commands,cover,gain}
        out.push({s:u,value:state.value+gain*(.81**j),path:[...state.path,step]})
      }
    }
  }
  return out
}
export function beam(M,s,frame,lanes,pair,horizon=3){
  if(!lanes.length||!pair)return null
  if(![1,3].includes(horizon))throw Error('Bad reserve horizon')
  let pool=[{s,path:[],value:0}]
  for(let j=0;j<horizon;j++){
    const candidates=pool.flatMap(t=>extend(M,t,frame,lanes,pair,j))
    const unique=new Set()
    pool=[]
    for(const node of candidates.sort((a,b)=>b.value-a.value)){
      const step=node.path[j],key=tileKey(step.front)+':'+tileKey(step.back)
      if(unique.has(key))continue
      unique.add(key)
      pool.push(node)
      if(pool.length===4)break
    }
    if(!pool.length)return null
  }
  const {path,value}=pool[0]
  return {path,value}
}

// Call staged exactly once per turn, even during a reserve window, so
// the old movement history and contact clock keep following reality.
export function bastion(M,ctx,intent,arm,log){
  if(!variants.includes(arm))throw Error('Unknown reserve plan')
  const P=masked(M),stages=[],base=staged(P,ctx,intent,'both',stages)
  let stop=false,first,prior
  const action=v=>{
    const round=v.round,count=stages.length,original=base(v)
    if(stop||first&&round>=first+3||round<4||round>30)return original
    if(stages.length===count)return original
    const info=stages.at(-1)
    if(info.contact){stop=true;return original}
    const team=group(P,v,plans.volley)
    const pair=team&&partners(P,team,prior)
    if(!pair)return original
    const frame=sighting(P,v),lanes=lanesOf(P,frame,info.teams)
    const plan=beam(P,team.s,frame,lanes,pair,arm==='short'?1:3)
    if(!plan)return original
    prior=pair
    first??=round
    const report={round,pair,lanes,plan,sent:[],held:[],break:null}
    log.push(report)
    if(arm==='release')return ctx.fallback(v)
    let driver,i=0,free=false
    const targets=plan.path[0].commands
    const hold=[pair.front,pair.back].map(id=>({round,id}))
    return {next(live=v){
      if(!driver){
        if(i&&local(P,live)){
          free=stop=true
          report.break='contact'
        }
        if(!free&&i<targets.length){
          const a=targets[i++],s=P.v4Visible(live)
          const legal=landings(P,s,a.id,{root:true}).some(p=>!p.special&&!p.hold&&!p.z&&p.x===a.x&&p.y===a.y)
          if(legal){
            report.sent.push(a)
            ctx.notify({action:a,round,stage:'bastion',role:a.id===pair.front?'screen':pair.role})
            return a
          }
          report.break='blocked'
          free=true
        }
        if(!free)report.held=hold.map(t=>t.id)
      }
      const view=free?live:hold.reduce((s,t)=>reserve(s,t),live)
      driver??=ctx.fallback(view)
      const a=driver.next(view)
      if(free||hold.every(t=>accepts(P,live,a,t.id)))return a
      free=true
      report.break='release'
      driver=ctx.fallback(live)
      return driver.next(live)
    }}
  }
  const fire=finish(M,ctx,action,()=>{})
  return v=>M.mapOf(v).rules.victory==='leaders'?fire(v):action(v)
}
