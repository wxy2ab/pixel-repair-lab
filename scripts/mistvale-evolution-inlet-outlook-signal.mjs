import {estimate} from './mistvale-evolution-inlet-early-threat-score.mjs'
const clip=x=>Math.min(2,Math.max(-2,x))
export const methods=['range','legacy','schedule','raid','balanced']
export function features(x,mode){
  // Seat 1 must survive an enemy action on the NEXT calendar round.
  // Use broad windows around common economic development times; no
  // opponent move queue, faction policy, purchasing history or bag.
  const single=+(x.limited===1),rich=x.rich-2,both=x.war*single
  const phase=x.nextRound-x.large
  const context=[1,x.war,single,both,rich,x.large,x.secondSeat,x.full,
    (x.nextRound-8)/4,+(phase<7),+(phase>=10),+(phase===7),+(phase===8),
    +(phase===9),both*+(phase===8),both*+(phase===9),
    both*x.secondSeat*+(phase>=7&&phase<=9),x.distance/24]
  if(mode==='schedule')return context
  const delta=x.themAdvance-x.usAdvance
  const a=[...context,(x.own-8)/5,(x.hp-45)/15,(x.evade-35)/15,x.health,
    x.adjacent/3,x.front,x.garrison/5,x.distant/6,x.shelter/3,x.unattended,
    x.holes/5,x.visible/10,x.enemyLeader,x.away/10,x.unseen,
    x.now/3,x.risk,x.burst/2,x.ward,x.exposed,
    x.usAdvance/6,x.themAdvance/6,x.themSpread/10,x.usSpread/10,delta/6,
    x.them1/3,x.them2/4,x.them3/5,x.them4/6,x.themStep/3,x.themSprint/2,
    x.themRaw/140,x.themRange/4,x.us1/3,x.us2/4,x.us3/5,x.us4/6,x.usStep/3,
    x.usRaw/140,x.wind/2,x.dew,x.gem/4,x.income/10,x.points/4,
    +(x.wind>0&&x.usStep<=x.wind+1),+(x.them3>=2&&x.unattended),
    +(x.them4>=3&&x.garrison<=2),+(x.nextRound>=7&&x.unattended),
    +(x.own<=4&&x.now>0),+(x.us1>=2&&x.enemyLeader)]
  if(!a.every(Number.isFinite))throw Error('Incomplete public hazard features')
  return a.map(clip)
}
function probability(w,row){
  if(w.length!==row.length)throw Error('Unknown hazard schema')
  return 1/(1+Math.exp(-w.reduce((s,v,j)=>s+v*row[j],0)))
}
export function scores(model,x){
  const v=features(x,'raid')
  const raid=probability(model.lost,v),strike=probability(model.win,v)
  const wave=probability(model.wave,v),schedule=probability(model.schedule,features(x,'schedule'))
  return {range:Number(x.now>0),legacy:estimate(model.old,x),schedule,raid,strike,wave,
    balanced:raid*(1-strike)+.15*wave*(1-strike)}
}
export function advice(model,x){
  const y=scores(model,x)
  return {scores:y,alert:y[model.method]>=model.cuts[model.method]}
}
