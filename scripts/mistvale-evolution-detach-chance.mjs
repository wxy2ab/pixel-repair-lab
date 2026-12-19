// Holding the preview fixed, ask the exact strike/retaliation model for
// P(damage >= k) rather than applying expected attack damage as a kill.
export function distribution(M,u,t,odds){
  if(t.gear==='phoenix')return null
  const hp=t.hp
  const result=[]
  let survival=1
  for(let k=1;k<=hp;k++){
    const tail=M.exchangeOdds(u,{...t,hp:k},odds).kill
    if(!(tail>=-1e-8&&tail<=survival+1e-8))throw Error('Invalid damage CDF')
    if(survival>tail)result.push([k-1,survival-tail])
    survival=tail
  }
  if(survival>0)result.push([hp,survival])
  return result
}
// Independent exchanges with the original geometry. Re-evaluate after
// real orders. Enemy levelling, refills and uncommitted attacks are absent.
export function chance(hp,salvo){
  if(salvo.some(t=>!t))return null
  let mass=new Map([[hp,1]])
  for(const shots of salvo){
    const next=new Map()
    for(const [left,p] of mass)for(const [d,q] of shots){
      const h=Math.max(0,left-d)
      next.set(h,(next.get(h)??0)+p*q)
    }
    mass=next
  }
  const entries=[...mass]
  const mean=entries.reduce((n,[h,p])=>n+h*p,0)
  return {kill:Math.min(1,mass.get(0)??0),red:entries.reduce((n,[h,p])=>n+Number(h>0&&h<=10)*p,0),mean}
}
