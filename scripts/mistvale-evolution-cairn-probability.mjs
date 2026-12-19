// End-of-turn Bernoulli model. Inputs must precede every outcome label.
export function probability(model,x){
  let value=model.bias
  for(let node of model.trees){
    while(Array.isArray(node))node=x[node[0]]<=node[1]?node[2]:node[3]
    value+=node
  }
  return 1/(1+Math.exp(-value))
}
