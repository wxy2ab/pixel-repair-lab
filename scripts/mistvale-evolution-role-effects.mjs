// Current-turn marginal value of timed statuses, from the acting side.
// A hit forecast already includes live status modifiers. Never add these
// attributions back to a move score. They answer "what caused the change?".
import {matrix} from './mistvale-evolution-role-matrix.mjs'
import {evaluateMatrix} from './mistvale-evolution-role-moves.mjs'

function position(M,s){
  const board=matrix(M,s)
  return {matrix:board,...evaluateMatrix(board)}
}
function signed(a,b){
  const offense=b.features.offense-a.features.offense
  const prevented=a.features.danger-b.features.danger
  return {offense,prevented,net:b.score-a.score}
}
function visibleRay(M,s,u,v){
  if(!s.fog)return true
  if(!M.explored(s,u)||!M.explored(s,v))return false
  const z=u.z??0,mask=s.fog[z]
  if(!mask)return true
  const {w,h,tiles}=M.mapOf(s).layers[z]
  const closed=[]
  for(let y=0;y<h;y++){
    const row=closed[y]=[]
    for(let x=0;x<w;x++)row[x]=mask[y*w+x]==='0'?tiles[y][x]:'m'
  }
  return M.sight(s,u,v,closed)
}
function view(M,live){
  const s=M.v4Visible(live)
  return s.fog?{...s,units:s.units.filter(u=>M.explored(s,u))}:s
}

// Only deterministic status casts. A damaging dispel requires branches
// for miss, survival and death. It must never be treated as guaranteed.
export function roleEffect(M,live,action){
  if(action?.kind!=='skill'||live.phase!=='playing'||live.side!==0)return null
  const {id:caster,skill,target}=action,def=M.skills[skill]
  if(!def||!['buff','debuff'].includes(def.kind))return null
  const s=view(M,live)
  const u=s.units.find(t=>t.id===caster),v=s.units.find(t=>t.id===target)
  if(!u||!v||u.side||M.distance(u,v)>def.reach||!visibleRay(M,s,u,v))return null
  const preview=M.skillPreview(s,caster,skill,target)
  if(!preview?.until||preview.damage||preview.extra?.some(e=>e.damage))return null
  const power=M.skillInfo(u,skill,undefined,s).power
  const next={...s,units:structuredClone(s.units)},events=[]
  if(!M.skillCast(next,action,events))return null
  const paid=next.units.find(t=>t.id===caster)
  const spentView={...s,units:s.units.map(t=>t.id===caster?paid:t)}
  const before=position(M,s),spent=position(M,spentView),after=position(M,next)
  const cost=signed(before,spent),gain=signed(spent,after),total=signed(before,after)
  return {name:def.name.zh,skill,kind:def.kind,stat:def.stat,power,duration:def.duration,
    caster,target,spCost:preview.spCost,affected:events.map(e=>e.target),
    healed:events.reduce((a,e)=>a+(e.amount??0),0),cleansed:preview.cleanses??0,
    before,spent,after,cost,gain,total}
}

// Recalculate the whole formation with each active timed status taken
// out individually. Marginals can interact, so they are not additive.
export function activeEffects(M,live){
  const s=view(M,live),withAll=position(M,s),out=[]
  for(const u of s.units){
    if(!u.effects?.length||u.hp<=0)continue
    const enabled=M.skillEffects(s,u).list
    for(const e of u.effects){
      const status=enabled.find(t=>t.id===e.skill&&t.source===e.source&&t.until===e.until)
      if(!status)continue
      const stripped={...u,effects:u.effects.filter(other=>other!==e)}
      if(!stripped.effects.length)delete stripped.effects
      const without=position(M,{...s,units:s.units.map(t=>t===u?stripped:t)})
      out.push({target:u.id,source:e.source,skill:e.skill,kind:status.kind,stat:status.stat,
        power:status.power,until:e.until,...signed(without,withAll)})
    }
  }
  return out
}

// Keep effects separate from probabilities and from the existing 21 movement inputs.
export function effectVector(t){
  const clip=(x,k)=>x/(k+Math.abs(x))
  const parts=[Number(t.kind==='buff'),Number(t.kind==='debuff'),clip(t.power,15),clip(t.spCost,2),
    clip(t.duration,1),clip(t.affected.length,1),clip(t.healed,10),clip(t.cleansed,1)]
  for(const p of [t.cost,t.gain,t.total])parts.push(clip(p.offense,12),clip(p.prevented,12))
  if(!parts.every(Number.isFinite))throw Error('Invalid status features')
  return parts
}

// A move and one follow-up cast form one candidate. An attack displaced by
// that cast must only be charged once. Return the original option as well.
export function effectMenu(M,live,actor=null){
  const s=view(M,live),options=[]
  if(s.phase!=='playing'||s.side!==0)return options
  for(const u of s.units){
    if(u.side||u.acted||u.hp<=0||(actor!=null&&u.id!==actor))continue
    for(const skill of M.abilities(u)){
      const k=M.skills[skill]
      if(!k||!['buff','debuff'].includes(k.kind)||M.skillPoints(u)<k.spCost)continue
      for(const v of s.units){
        if(v.id===u.id||k.enemy!==(v.side!==u.side)||M.distance(u,v)>k.reach)continue
        const action={kind:'skill',id:u.id,skill,target:v.id}
        const t=roleEffect(M,s,action)
        if(t)options.push({action,delta:t.total.net,score:t.after.score,spCost:t.spCost,
          gain:t.gain,cost:t.cost,vector:effectVector(t)})
      }
    }
  }
  const current=position(M,s)
  options.push({action:null,score:current.score,delta:0,spCost:0,vector:null})
  return options.sort((a,b)=>b.score-a.score||a.spCost-b.spCost)
}
