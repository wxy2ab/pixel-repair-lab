// Portable decision at a confirmed kill. The model contains only
// post-split leaf estimates, thresholds, and the names of visible features.
export function scores(model,x){
  const totals=model.arms.map(()=>0)
  for(let node of model.trees){
    while(Array.isArray(node)){
      const value=x[node[0]]
      if(!Number.isFinite(value))throw Error('Missing public feature '+node[0])
      node=node[value<=node[1]?2:3]
    }
    for(let j=0;j<totals.length;j++)totals[j]+=node.means[j]
  }
  return Object.fromEntries(model.arms.map((a,j)=>[a,totals[j]/model.trees.length]))
}
export function choose(model,x){
  const values=scores(model,x)
  let selected='prior',top=model.margin
  for(const arm of model.arms)if(values[arm]>top){
    selected=arm
    top=values[arm]
  }
  return selected
}
