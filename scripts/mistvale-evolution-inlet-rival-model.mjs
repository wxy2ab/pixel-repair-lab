// One logit per possible rival with shared coefficients. A zero logit
// represents no such rival. Inputs stay in local public perspective.
export function predict(w,choices){
  const z=choices.map(({x})=>{
    if(x.length!==w.length)throw Error('Incorrect rival input width')
    const score=x.reduce((a,b,i)=>a+b*w[i],0)
    if(!Number.isFinite(score))throw Error('Non-finite rival forecast')
    return score
  })
  const top=Math.max(0,...z),mass=z.map(q=>Math.exp(q-top))
  const none=Math.exp(-top),sum=mass.reduce((s,t)=>s+t,none)
  return {none:none/sum,p:mass.map(q=>q/sum)}
}
export function best(p){
  return p.length?p.indexOf(Math.max(...p)):-1
}
export function scores(model,choices){
  const risk=predict(model.threat,choices),win=predict(model.winner,choices)
  return {risk,win}
}
