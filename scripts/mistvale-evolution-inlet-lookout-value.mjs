// Runtime uses numeric public features only. No training tables in the build.
export function vector(model,x){
  const v=model.keys.map(k=>x[k])
  if(v.length!==model.forest.nx||!v.every(Number.isFinite))throw Error('Invalid public observation')
  return v
}
export function estimate(model,v){
  const f=model.forest
  let score=f.bias[0]
  for(const {splits,values} of f.trees){
    let i=0
    for(const [j,cut] of splits)i=2*i+Number(v[j]>cut)
    score+=values[i]
  }
  return Math.min(.997,Math.max(.003,score))
}
export function predict(model,x){
  return estimate(model,vector(model,x))
}
