// Late decisions depend on public arrivals and force concentration.
// Only an actual current firing opportunity goes to the exchange policy.
import {staged} from './mistvale-evolution-maneuver-stage.mjs'
import {sighting} from './mistvale-evolution-rendezvous-sight.mjs'
import {fronts,pursue} from './mistvale-evolution-circuit-pursue.mjs'
import {vulnerable} from './mistvale-evolution-circuit-detachment.mjs'
import {wave,flank} from './mistvale-evolution-circuit-wave.mjs'

export function overview(M,frame,left){
  const d=M.distance,own=frame.units.filter(t=>!t.side),chief=own.find(t=>t.type==='leader')
  const army=own.filter(t=>t!==chief),foes=frame.units.filter(t=>t.side>0)
  if(!chief||!foes.length||army.length<4)return
  const sides=fronts(M,frame),enemy=vulnerable(M,frame)
  const gaps=army.map(u=>Math.min(...foes.map(t=>d(u,t))))
  const turns=army.map((u,i)=>Math.max(0,gaps[i]-u.reach)/Math.max(1,u.mp)).sort((a,b)=>a-b)
  const near=gaps.filter(t=>t<=8).length
  const ranged=army.filter(u=>u.reach>=3).length
  const support=army.filter(u=>u.role==='armor'||u.role==='line').length
  const rear=army.filter((u,i)=>gaps[i]>u.remaining+u.reach)
  const movers=rear.filter(u=>u.remaining>0).length
  const close=foes.filter(t=>d(t,chief)<=t.reach+t.mp).length
  const hp=us=>us.reduce((n,t)=>n+t.hp,0)
  const x={left,n:army.length,near,movers,foes:foes.length,groups:sides.length,
    sides:new Set(foes.map(t=>t.side)).size,players:frame.players,city:+!!frame.city,fog:+!!frame.fog,
    eliminate:+!frame.leaders,close,chief:chief.hp/chief.maxHp,gold:frame.gold,
    balance:hp(army)/(1+hp(foes)),hp:hp(army),delay:turns[Math.floor(turns.length/2)],
    lag:turns.at(-1),load:near/army.length,support,ranged,quick:rear.filter(t=>t.mp>=6).length,
    leaders:foes.filter(u=>u.type==='leader').length,away:enemy?.far??0,guard:enemy?.guard??0,
    toLord:enemy?d(chief,enemy.u):0,weak:enemy?enemy.u.hp/enemy.u.maxHp:1,
    uncovered:sides.filter(t=>!t.present).length}
  return {x,enemy}
}
export function deployment(M,view){
  const left=M.mapOf(view).limit-view.round
  if(view.round<14||!(left<=14&&left>=3))return
  const frame=sighting(M,view),state=overview(M,frame,left)
  if(!state)return
  const {x,enemy}=state
  if(x.movers<2||x.close>=3||x.close&&x.chief<.5)return
  // A dispersed force needs more time than a concentrated force.
  const horizon=Math.min(14,7+Math.ceil(x.delay*1.6)+Number(x.uncovered>0)+2*Number(x.away>=3))
  if(left>horizon)return
  let route
  if(left>=8&&enemy&&x.toLord>=10&&x.n>=7&&x.away>0){
    for(const side of [-1,1]){
      const p=flank(M,frame,enemy.u,side)
      if(p&&(!route||p.cost<route.cost))route={cost:p.cost,side}
    }
  }
  x.flank=+!!route
  x.cost=route?.cost??0
  if(!Object.values(x).every(Number.isFinite))throw Error('Invalid deployment observation')
  const march={from:view.round,cap:8,spread:false,attack:false}
  const group=route?{from:view.round,side:route.side,size:x.n>=12?8:4}:
    {from:view.round,cap:12,spread:true,attack:false}
  return {round:view.round,x,march,group}
}
export function score(rule,x){
  if(Number.isFinite(rule))return rule
  if(!rule?.trees?.length)throw Error('Invalid selector')
  let sum=0
  for(let node of rule.trees){
    while(Array.isArray(node)){
      const v=x[node[0]]
      if(!Number.isFinite(v))throw Error('Unknown decision variable')
      node=v<=node[1]?node[2]:node[3]
    }
    if(!Number.isFinite(node))throw Error('Invalid decision value')
    sum+=node
  }
  return sum/rule.trees.length
}
export function decide(rule,x){
  if(typeof rule==='string'){
    if(!['keep','march','group'].includes(rule))throw Error('Invalid decision')
    return rule
  }
  const a=score(rule.march,x),b=score(rule.group,x)
  if(!Number.isFinite(rule.threshold))throw Error('Invalid threshold')
  if(Math.max(a,b)<=rule.threshold)return 'keep'
  return a>=b?'march':'group'
}
export function compass(M,ctx,model,observe=()=>{}){
  let next
  const base=staged(M,ctx,model.intent,'both')
  return view=>{
    if(next)return next(view)
    const offer=deployment(M,view)
    if(!offer)return base(view)
    const arm=decide(model.rule,offer.x)
    observe({...offer,arm})
    next=arm==='keep'?base:arm==='group'&&offer.x.flank?
      wave(M,ctx,base,offer.group,[]):pursue(M,ctx,base,offer[arm],[])
    return next(view)
  }
}
