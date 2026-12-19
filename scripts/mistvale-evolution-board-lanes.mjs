// Offline edits of a completed game. Keep the committed attack, not every
// other hypothetical target. Only the original order pair comes from the log.
// Candidate ranking uses the public view immediately before the move.
import {scan} from './mistvale-evolution-fork-source.mjs'

const capped=n=>Math.round(n*1e6)/1e6
const same=(a,b)=>a.x===b.x&&a.y===b.y&&(a.z??0)===(b.z??0)
const move=(id,p)=>({kind:'move',id,x:p.x,y:p.y,z:p.z??0})
export function lanes(M,live,original,attack){
  if(original?.kind!=='move'||attack?.kind!=='attack'||original.id!==attack.id)return []
  const s=M.v4Visible(live),{distance:d}=M
  // Once the commander falls, play() hands remaining orders to remnant().
  // The normal policy cannot intervene there, including mid-turn.
  if(!s.units.some(t=>!t.side&&t.type==='leader'&&t.hp>0))return []
  const u=s.units.find(t=>t.id===original.id)
  const target=s.units.find(t=>t.id===attack.target&&t.side)
  if(!target||!u||u.side||u.type==='leader'||!u.mp||u.acted||u.guard)return []
  const map=M.mapOf(s),terrain=p=>(map.layers?.[p.z??0]??map).tiles[p.y][p.x]
  const safe=p=>(!s.fog||M.explored(s,p))&&!M.wildAt?.(s,p)&&!M.defensePreview?.(s,u,p)
  const cells=M.moves(live,u.id,false)
  const old=cells.find(p=>same(p,original))
  if(!old||!safe(old)||!old.path.every(safe))return []
  const enemies=s.units.filter(t=>t.side&&t.hp>0)
  const frontline=['armor','line'].includes(M.formation(u))
  const reach=M.stats(u).attacks[attack.attack]?.reach
  if(!reach)return []
  const gap=d(old,target)
  const choices=cells.filter(p=>!same(p,old)&&p.cost<=old.cost&&d(p,target)===gap&&
    safe(p)&&p.path.every(safe))
  if(!choices.length)return []
  // Estimate likely passing points once, without moving our own goalposts
  // or using observed future enemy orders. Do not reward a lone backliner
  // for standing on a choke.
  const routes=frontline?M.v132Routes(s,{maxFoes:3,maxSteps:4}).routes:[]
  function evaluate(p){
    const placed={...u,x:p.x,y:p.y,z:p.z??0,mp:u.mp-p.cost}
    const after={...s,units:s.units.map(t=>t.id===u.id?placed:t)}
    const odds=M.v1311Exchange(after,attack)
    if(!odds)return
    const {dealt,taken,loss,kill,score}=odds
    const power=M.groundPower(u,terrain(p))
    const pressure=enemies.filter(t=>d(t,p)<=M.stats(t).mp+M.stats(t).reach).length
    const alternatives=enemies.filter(t=>t!==target&&M.inReach(after,placed,t,reach)).length
    const choke=Math.max(0,...routes.flatMap(r=>r.steps.filter(h=>same(h,p)).map(h=>h.choke)))
    const evade=M.evasion(after,placed)
    return {move:move(u.id,p),terrain:terrain(p),power,evade,pressure,alternatives,choke,cost:p.cost,
      dealt,taken,kill,loss,score}
  }
  const before=evaluate(old),out=[]
  if(!before)return []
  for(const p of choices){
    const after=evaluate(p)
    if(!after||after.loss>before.loss||after.taken>before.taken+.01)continue
    // Attack modifiers and cover against the counterattack are already in
    // exchange odds. Evasion and pressure here concern later enemy turns.
    const delta=k=>after[k]-before[k]
    const gain=capped(delta('score')+.07*delta('evade')-1.25*delta('pressure')+
      4*delta('choke')+.4*delta('alternatives'))
    if(gain<1||delta('power')<=0&&delta('choke')<=0&&delta('evade')<=0)continue
    out.push({gain,before,after,unit:u.type,target:target.type,gap,frontline})
  }
  return out.sort((a,b)=>b.gain-a.gain)
}

export function candidates(M,record){
  const points=[]
  scan(record,({offset,round,action:original,view})=>{
    const [seat,r,attack]=record.base.trace[offset+1]??[]
    if(round<5||seat!==record.proof.row.seat||r!==round)return
    const [best]=lanes(M,view,original,attack)
    if(!best)return
    points.push({offset,round,original,context:{gold:view.gold[0]},...best,
      options:{control:[original,attack],position:[best.after.move,attack]}})
  },['move'])
  return points.sort((a,b)=>b.gain-a.gain)
}
