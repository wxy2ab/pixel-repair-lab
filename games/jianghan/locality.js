import {D,level,tr} from './core.js'
const traits=Object.fromEntries(D.localities.map(p=>[p.city,p]))
export const locality=c=>traits[c.id]
export const artisanDiscount=c=>({S:25,M:20,L:15})[locality(c).size]
export const specialty=(c,id)=>locality(c).unit===id
export const capacityBonus=(c,kind)=>locality(c).industry===kind?({S:20,M:30,L:40})[locality(c).size]:0
export const merchantCap=c=>[0,120,200,280][level(c,'market')]+(level(c,'market')?capacityBonus(c,'trade'):0)

// All three production tracks retain a return on investment even outside
// the leading industry. The bonuses are additive percentage points.
export function localProduction(c){
  const p=locality(c),b=c.blessings||{}
  return {
    cropPct:(level(c,'farm')>=2?p.crop:0)+(b.cropPct||0),
    taxPct:(level(c,'market')>=2?p.commerce:0)+(b.taxPct||0),
    craftPct:(level(c,'works')>=2?p.craft:0)+(b.craftPct||0),
    researchPerCity:b.research||0,
  }
}
export function studyCost(c,tech){
  if(!tech||!c||!level(c,'academy')||locality(c).study!==tech.id)return tech
  return {...tech,points:Math.ceil(tech.points*3/4),cash:Math.ceil(tech.cash*4/5),local:true}
}
const words={
 S:['小城','Small'],M:['中城','Medium'],L:['大城','Large'],
 north:['北境','North'],south:['江南','South'],west:['西陲','West'],central:['中原','Heartland'],
 trade:['商埠','Trading'],farm:['农都','Farming'],craft:['工城','Crafts'],
}
export const term=(s,id)=>tr(s,...words[id])
export function cityType(s,c){
 const p=locality(c)
 return [p.zone,p.size,p.industry].map(k=>term(s,k)).join(' · ')
}
export const unitTitle=(s,c)=>tr(s,locality(c).guard,locality(c).guardEn)
export const landmark=(s,c)=>tr(s,locality(c).zh,locality(c).en)
