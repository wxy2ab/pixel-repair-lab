// Retain a successful assault until the last safe mobilization turn.
// Pivot timing is selected offline. All destinations use the live view.
import {search} from './mistvale-evolution-estuary-hard.mjs'
import {driver} from './mistvale-evolution-cairn-deepen.mjs'
import {budget} from './mistvale-evolution-delta-mobile.mjs'
import {execute as flank} from './mistvale-evolution-delta-hard-policy.mjs'
import {execute as harbor} from './mistvale-evolution-harbor-family.mjs'
import {rebuild,repairs} from './mistvale-evolution-cairn-rebuild.mjs'

export function leaders(prior){
  const value=({report:r,result:g})=>28*r.kills+Math.min(24,r.alive)+
    8*Math.max(0,...r.own.map(e=>(e.hp-e.left)/e.hp))+.55*r.own.length-.35*g.losses
  return [...Map.groupBy(prior.filter(t=>t.proposal),t=>t.result.hash).values()]
    .map(g=>g[0]).sort((a,b)=>value(b)-value(a))
}
export function menu(prior){
  const top=leaders(prior)
  const best=top[0],other=top.find(t=>t.proposal.q.arm!==best.proposal.q.arm)??best
  const retreat=(t,lane,mode,role,lead,span)=>{
    const start=Math.max(4,Math.min(10,(t.report.early??t.report.alive)-lead))
    return {kind:'pivot',ancestor:t.proposal,move:{start,lane,mode,role,span}}
  }
  return [
    retreat(best,'conceal','wind','left',1,3),
    retreat(best,'lateral','march','right',2,4),
    retreat(other,'column','cover','right',1,4),
    retreat(other,'conceal','cover','right',2,5),
    {kind:'decoy'},{kind:'citadel'},
    {kind:'salvo',move:{start:6,lane:'lateral',mode:'wind',role:'left',span:5}},
    {kind:'cross',move:{start:5,lane:'column',mode:'march',role:'right',span:4}}
  ]
}
export function drive(M,ctx,spec,record,risk,q){
  const base=q.ancestor?driver(M,ctx,spec,record,risk,q.ancestor):
    (q.move?harbor:flank)(q.kind)(M,ctx,spec,record)
  const turn=q.move?budget(M,ctx,base,q.move):base
  return rebuild(M,ctx,turn,record,repairs.split)
}
await search({url:new URL(import.meta.url),main:import.meta.main,round:'withdraw',menu,drive})
