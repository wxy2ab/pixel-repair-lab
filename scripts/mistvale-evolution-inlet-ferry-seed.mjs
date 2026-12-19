// A deliberately simple hypothesis learned from the four failure cases.
// Each choice is a reusable controller. No seed, map id, replay or terminal
// feature is supplied to propose(). Eligibility uses public rules only.
import {policy} from './mistvale-evolution-inlet-ferry-formation.mjs'
import {policy as probe} from './mistvale-evolution-inlet-ferry-fog-policy.mjs'
import {player,plans} from './mistvale-evolution-inlet-ferry-economy-sprint.mjs'
import {horse} from './mistvale-evolution-inlet-ferry-raid-horse.mjs'
export function propose(c){
  if(c.sides!==2||c.victory!=='leaders'||!c.townLimits)return 'base'
  if(c.mode==='city')return 'column'
  if(c.fog==='all')return 'fog-3'
  return c.size===4?'late8':'wing-4'
}
export function controller(name){
  if(name==='column')return player(plans.column)
  if(name==='fog-3')return probe({start:5,launch:9,ring:16,probe:8,wing:5,wind:3})
  if(name==='late8')return horse({start:5,min:3,go:8,width:0})
  if(name==='wing-4')return policy({arm:'wing',start:4})
  if(name==='base')return (M,ctx,base)=>base
  throw Error('Unknown controller')
}
export function seed(M,ctx,base,record){
  let driver
  return v=>{
    driver??=controller(propose(v.config))(M,ctx,base,record)
    return driver(v)
  }
}
// Reject gains that rely on a single noisy map. Pair both seats before
// updating the evidence; a successful seat cannot prime its opponent.
export function trust(rows,name,seat){
  const past=rows.filter(t=>t.name===name)
  const net=ts=>ts.reduce((v,t)=>v+Number(t.y.win)-Number(t.b.win),0)
  const same=past.filter(t=>t.seat===seat)
  return same.length>=3&&net(same)+.25*net(past)>=1.5
}
