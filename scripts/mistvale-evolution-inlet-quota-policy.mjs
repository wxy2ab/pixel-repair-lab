// Browser-safe. The only inputs are scene()'s public fields and Shoal's
// proposed arm. No transcript, final cost, seat ID, or training table.
export function eligible(c){
  return c.goal==='eliminate'&&Number.isInteger(c.slots)&&c.slots>=2&&c.slots<=4&&
    (c.first===0||c.first===1)
}
export function fixed(c,prior){
  return eligible(c)?c.first?'base':'caravan':prior
}
export function choose(model,c,prior){
  const arm=fixed(c,prior)
  if(arm===prior)return prior
  const gain=model?.margin?.[c.first]
  return Number.isFinite(gain)&&gain>0?arm:prior
}
