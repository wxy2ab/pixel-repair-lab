// Public round-five state only. The two interventions are entire draft
// routes; a guild opening may build a hall or first free a recruit cell.
import {ridge} from './mistvale-evolution-inlet-pivot-train.mjs'

export const arms=['guild','line']
export const groups=['supply','growth','formation','visibility','offer']
export const methods=['rules','budget','opening',...groups,'combined']
const flag=Number
const clip=x=>Math.min(2,Math.max(-2,x))
const oneOf=(x,n)=>Array.from({length:n},(_,k)=>flag(k===x))
const targets=['win','timeout']

export function features({rule,race,invest:a,enlist:{x:b,stats:s}},method){
  if(a.round!==1||b.round!==5||a.players!==b.players||a.actions!==b.actions||
    !['leaders','eliminate'].includes(rule)||!methods.includes(method))throw Error('Invalid draft snapshot')
  const leader=flag(rule==='leaders'),tight=flag(a.actions===1)
  const x=[1,leader,...oneOf(a.actions-1,4),...oneOf(a.players-2,3),leader*tight]
  if(method!=='rules')x.push((b.gold-23)/13,(b.cash-84)/34,(b.income-12)/5,flag(b.free===0),b.capital-2)
  if(!['rules','budget'].includes(method))x.push(...oneOf(race,6),a.city,a.fog,a.full,a.rich-2,
    a.first,(a.gap-28)/10,(a.size-38)/5,a.obstacles/5,(a.cash-85)/20,a.sheltered/3)
  const use=k=>method===k||method==='combined'
  // The feature families below each augment the same opening and budget.
  if(use('supply'))x.push((b.stock_wood-10)/4,(b.stock_stone-15)/6,(b.stock_gem-4)/2,
    (b.stock_metal-5)/3,(b.stock_crystal-3)/2,b.flow_gem/2,b.flow_metal/2,b.flow_crystal,
    s.market,s.academy,s.hall,s.shortfall/5,flag(b.gold<s.cheapest+9))
  if(use('growth'))x.push((b.team-a.team-3)/2,(b.ranged-a.ranged-3)/2,(b.cash-a.cash)/25,
    (b.gold-a.gold)/15,(b.income-a.income-10)/5,b.capital-a.capital,b.free-a.free,
    (b.stock_crystal-a.stock_crystal)/3,(b.stock_gem-a.stock_gem)/3,(b.known-a.known)/15)
  if(use('formation'))x.push((s.powerNow-200)/36,s.walls/3,(s.far-5)/3,s.medics-1,
    s.shelteredBack/3,s.restoredWall,s.quick/4,flag(!s.walls&&b.ranged>4),
    flag(!s.restoredWall&&s.walls>0),s.injured,b.guard/3)
  if(use('visibility'))x.push((b.enemies-a.enemies)/6,(b.visible-a.visible),
    (b.bows-a.bows)/5,(b.near-a.near)/3,b.visible/3,flag(b.near<=2),
    (b.third-a.third)/5,flag(b.approach<=3),flag(b.backup<=3),s.enemyPower/350)
  if(use('offer'))x.push(s.guild_build,s.guild_move,s.guild_idle,s.line_unit,s.line_move,
    s.line_sell,s.line_front,s.line_heal/6,s.line_advantage/12,s.line_speed/6,
    s.line_strike/24,s.line_reach/3,(s.line_cashAfter-10)/12,flag(s.line_cashAfter<9),
    flag(s.line_front&&!s.shelteredBack),flag(s.guild_build&&tight))
  if(!x.every(Number.isFinite))throw Error('Non-finite draft feature')
  return x.map(clip)
}
export function label(results){
  return arms.flatMap(k=>targets.map(y=>Number(results[k][y])-Number(results.base[y])))
}
export function fit(rows,method){
  const samples=rows.map(t=>{
    if(!Number.isInteger(t.index)||t.index<184||t.index>200)throw Error('Fit outside probe range')
    return {v:features(t,method),w:3/t.invest.players,y:label(t.results)}
  })
  return {method,weights:ridge(samples,100,t=>t.y)}
}
export function predict({method,weights},publicRow){
  const x=features(publicRow,method)
  return weights.map(w=>{
    if(w.length!==x.length)throw Error('Changed feature schema')
    return Math.max(-1,Math.min(1,w.reduce((n,v,j)=>n+v*x[j],0)))
  })
}
// Same treatment threshold for all policies. Keep a second conservative
// control that vetoes a predicted timeout increase above 1 percentage point.
export function choose(prediction,safe=false){
  let best='base',margin=.025
  for(const [j,arm] of arms.entries()){
    const gain=prediction[j*2],delay=prediction[j*2+1]
    if(safe&&delay>.01)continue
    if(gain-.15*delay>margin){margin=gain-.15*delay;best=arm}
  }
  return best
}
