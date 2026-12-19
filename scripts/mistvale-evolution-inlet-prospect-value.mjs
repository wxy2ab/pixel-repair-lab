// All probabilities are for continuing with the original V13.12 policy.
// This file has no training, filesystem, replay or game-state dependencies.
const clip=(x,m=2)=>Math.max(-m,Math.min(m,x))
const bit=x=>Number(!!x)
export const prior=players=>-Math.log(players-1)
export const sigmoid=z=>1/(1+Math.exp(-clip(z,24)))
export function columns(x){
  const seen=bit(x.enemies),late=clip((x.round-12)/16,1),contact=bit(x.friendsAtRisk)
  const balance=seen?x.lead:0,edge=seen?x.crowd:0
  const capital=(x.capital-2)/2,quality=x.strength/x.own/50
  const v=[
    1,(x.players-3),x.fog,x.full,(x.limited-2)/2,(x.rich-2),
    late,Math.max(0,late),seen,contact,bit(x.visible),x.fronts/(x.players-1),
    (x.hp-50)/30,2*(x.health-1),bit(x.health<.5),x.ward,(x.cover-22)/15,
    x.guards/2,x.heal,x.adjacent/3,x.ground/25-1,
    x.own/14,x.enemies/30,x.strength/500,x.theirs/500,quality,
    2*balance,2*edge,seen*x.mass,2*balance*(1-x.fog),2*edge*(1-x.fog),
    2*balance*late,2*edge*late,x.own/14*late,x.strength/500*late,
    x.ranged/x.own,x.healers/3,x.armor/6,x.heroes/6,x.injured/4,
    x.supported/x.own,x.clustered/x.own,x.distance/30,x.approach/4,
    x.income/25,x.gold/80,capital,x.supplies,x.horns,x.points/4,
    bit(x.exposure),x.exposure/3,Math.log1p(x.danger),Math.log1p(x.oneRefill),
    Math.log1p(x.surge),bit(x.danger>=1),Math.log1p(x.push),Math.log1p(x.burst),
    bit(x.push>=1),x.attackers/3,x.friendsAtRisk/8,x.reachableFoes/8,
    x.isolated/3,x.contact,x.contested,x.pressure/2,x.exchange/2,
    x.change_lead,x.change_strength/200,x.change_own/6,x.change_enemies/12,
    x.change_contact,x.change_danger/2,x.change_hp/30,x.change_income/12,
    x.change_supplies,x.change_push/2,x.change_distance/30,x.change_guards/2,x.change_surge/4
  ]
  if(!v.every(Number.isFinite))throw Error('Invalid position')
  return v.map(t=>clip(t))
}
export function dot(a,b){
  let z=0
  for(let i=0;i<a.length;i++)z+=a[i]*b[i]
  return z
}
export function predict(model,x){
  const v=columns(x)
  if(model.weights.length!==v.length)throw Error('Invalid value model')
  return sigmoid(prior(x.players)+dot(v,model.weights))
}
