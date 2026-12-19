// A small feature set can miss *all* usable splits in a randomly sampled
// boosting round. Keep full fits bit-identical. For a truncated model,
// refit the remaining residuals with a new deterministic feature stream.
// Never use a held-out result to decide whether to continue.
import {boost as initial} from './mistvale-evolution-inlet-harbor-pair-forest.mjs'

export function boost(rows,options={}){
  const model=initial(rows,options),{rounds=42,seed=73}=options
  if(model.trees.length===rounds)return model
  const residual=rows.map(({x,y,w})=>({x,w,y:y.map((v,j)=>v-model.bias[j])}))
  const k=model.bias.length
  function subtract(trees){
    for(const {x,y} of residual)for(const {splits,values} of trees){
      let p=0
      for(const [j,cut] of splits)p=2*p+Number(x[j]>cut)
      for(let j=0;j<k;j++)y[j]-=values[k*p+j]
    }
  }
  subtract(model.trees)
  let misses=0
  for(let j=1;misses<6&&model.trees.length<rounds;j++){
    const part=initial(residual,{...options,seed:(seed+Math.imul(j,0x9e3779b9))>>>0,
      rounds:rounds-model.trees.length})
    if(!part.trees.length){misses++;continue}
    misses=0
    for(let a=0;a<k;a++)model.bias[a]+=part.bias[a]
    for(const {y} of residual)for(let a=0;a<k;a++)y[a]-=part.bias[a]
    subtract(part.trees)
    model.trees.push(...part.trees)
  }
  return model
}
