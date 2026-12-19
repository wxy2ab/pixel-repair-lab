// Browser policy: public scenario + protected board projection only.
export function family(c){
  return c.slots?'town':c.goal==='eliminate'?'siege':c.n===2?'duel':'multi'
}
export function context(c){
  const {n,slots}=c,l=c.goal==='leaders',small=slots===1
  return [n===2,n===3,n===4,l,small,l&&small,
    ...Array.from({length:5},(_,k)=>slots===k),...Array.from({length:6},(_,k)=>c.race===k),
    c.city,c.first,c.fog==='all',c.fog==='off',c.rich-2,c.size-3,c.trade===1,c.craft===1,c.train===1].map(Number)
}
export function evaluate(model,c,x,defaultArm){
  const {schema,scale,agents,ratio}=model
  const head=agents[family(c)]
  if(!head.arms.includes(defaultArm))throw Error('Unknown controller')
  if(!x)return head.arms.map(arm=>({arm,gain:0}))
  const values=[...context(c),...scale.indices.map(i=>x[schema[i]])]
  if(values.length!==scale.mean.length||!values.every(Number.isFinite))throw Error('Missing board features')
  const z=[1,...values.map((v,j)=>Math.max(-3,Math.min(3,(v-scale.mean[j])*scale.scale[j])))]
  function dot(w){
    if(z.length!==w.length)throw Error('Invalid option projection')
    let total=0
    for(let i=0;i<z.length;i++)total+=w[i]*z[i]
    return total
  }
  const logits=head.arms.map((_,j)=>(1-ratio)*dot(head.value[j])+ratio*.08*dot(head.actor[j]))
  if(!logits.every(Number.isFinite))throw Error('Invalid policy scores')
  const reference=logits[head.arms.indexOf(defaultArm)]
  return head.arms.map((arm,j)=>({arm,gain:logits[j]-reference}))
}
export function choose(model,c,x,defaultArm){
  let choice=defaultArm,value=model.margin
  for(const {arm,gain} of evaluate(model,c,x,defaultArm))if(gain>value){choice=arm;value=gain}
  return choice
}
