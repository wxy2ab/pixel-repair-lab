// Portable, one intervention per game. No branch length, game outcome,
// future line, map index or unit ID is accepted as a model feature.
import {adaptiveDriver} from './mistvale-evolution-adaptive-driver.mjs'
import {offer,tracker} from './mistvale-evolution-duel-offer.mjs'

export function duelVector({gap,board:b,features:f,before:p,count,scores,prior}){
  const clip=(n,d=1)=>n/(d+Math.abs(n))
  const x=[1,b.players-3,+(b.players===3),b.city,b.eliminate,b.fog,
    clip(b.round-12,9),clip(b.remaining,14),clip(b.own,10),clip(b.foes,10),
    clip(b.visibleSides-1),clip(b.powerLead,.22),clip(b.score,.2),
    b.lordHealth,clip(b.lordDamage,20),clip(b.lordReachRisk),b.lordLethal,
    clip(b.lordKill),clip(b.lordGuards,2),clip(b.lordExits,3),
    clip(b.front,4),clip(b.bow,4),clip(b.magic,4),clip(b.atRisk,3),
    clip(b.screenLines,3),clip(b.readyDamage-b.hostileDamage,35),
    clip(b.ownGround-b.foeGround,10),clip(b.passLead,.25),clip(b.bridgeLead,.25),
    clip(b.ridgeLead,.25),clip(b.income,15),clip(b.gold,25),
    clip(b.potion,2),clip(b.elixir,2),clip(b.tailwind,2),clip(count,4),
    clip(gap,12),clip(scores.net-prior.net,12),clip(scores.kill-prior.kill,18),
    clip(scores.support-prior.support,12),clip(f.offense,25),clip(f.danger,25),
    f.selfLord,f.selfHero,clip(f.selfHp,25),clip(f.selfSP,3)]
  for(const t of [p,f]){
    x.push(t.attack,t.buff,t.debuff,t.targetLord,t.targetHero,t.targetGear,
      clip(t.targetHp,25),t.targetHp/t.targetMax,clip(t.distance,2),
      clip(t.dealt,15),clip(t.taken,15),t.kill,t.loss,t.enemyRevive,t.revive,
      clip(t.support,2),clip(t.follow,10),clip(t.prevented,10),clip(t.gain,15),
      clip(t.cost,15),t.killGain,t.saved,t.lordGain,clip(t.power,15),clip(t.spCost,2))
  }
  x.push((f.kill-p.kill)*(1-b.eliminate),f.kill*f.targetLord-p.kill*p.targetLord,
    (p.loss-f.loss)*f.selfLord,(f.saved-p.saved)*b.lordLethal,
    clip(gap,12)*clip(b.powerLead,.22),clip(gap,12)*+(f.buff||f.debuff))
  if(!x.every(Number.isFinite))throw Error('Invalid tactical observation')
  return x
}
export function estimate(w,x){
  if(!w||w.length!==x.length)throw Error('Tactical model dimension mismatch')
  const value=w.reduce((s,k,j)=>s+k*x[j],0)
  if(!Number.isFinite(value))throw Error('Nonfinite prediction')
  return value
}
export function chooseDuel(gate,event){
  if(!event)return {arm:'keep'}
  const x=duelVector(event)
  const reset=estimate(gate.reset,x)
  const score=estimate(gate.matrix,x)+gate.prior*event.gap/(12+Math.abs(event.gap))
  const arm=score>Math.max(gate.threshold,reset+gate.margin)?'matrix':
    gate.replan&&reset>gate.threshold?'reset':'keep'
  return {arm,score,reset}
}

export function duelTurn(M,previous,live,model,gate,notify){
  if(gate.version!==6)throw Error('Wrong tactical model')
  const {memory}=model,{chapter,seat,round}=live
  let h=memory.duel
  if(!h||h.chapter!==chapter||h.seat!==seat||h.round>round)
    h=memory.duel={chapter,seat,state:tracker(),decided:false}
  h.round=round
  const start=v=>adaptiveDriver(M,previous,v,model,()=>0)
  let driver=start(live)
  return {next(v=live){
    if(v.side||v.phase!=='playing'||v.round!==round||v.chapter!==chapter||v.seat!==seat)return null
    driver??=start(v)
    const action=driver.next(v)
    if(h.decided||!action||h.state.checked>=16)return action
    const t=offer(M,v,action,h.state)
    if(!t)return action
    h.decided=true
    const {context:board,...rest}=t
    const event={...rest,board}
    const choice=chooseDuel(gate,event)
    const issued=choice.arm==='matrix'?t.action:action
    notify?.({round,choice,issued,event})
    if(choice.arm!=='keep')driver=null
    return issued
  }}
}
