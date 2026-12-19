// Match plannerGate's per-map ceiling. The common root is not charged to
// either arm. Count every replayed action, including rejected branches.
export function allowance(root,budget,cost){
  return Math.ceil(root.cost.actions*budget*.75)-cost.actions
}

// The replay starts at the turn checkpoint, possibly several commands before
// the decision. Estimate from the current parent only. The new continuation
// can end sooner or later, so the gate must still charge its actual cost.
export function affordable(pool,best,remaining){
  const suffix=q=>best.trace.length-best.nodes[q.at].origin.offset
  let shortest=Infinity
  for(const q of pool){
    shortest=Math.min(shortest,suffix(q))
    if(shortest<=remaining)break
  }
  const limit=Math.max(remaining,shortest)
  return pool.filter(q=>suffix(q)<=limit)
}
