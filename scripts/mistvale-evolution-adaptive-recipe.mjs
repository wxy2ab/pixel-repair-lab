// Preserve semantic decisions rather than actor IDs or a sequence of map
// coordinates. The ordinal counts *eligible public offers* since the last
// change. A missing offer leaves the ordinary controller in charge.
export function category(option){
  const command=option.plan?.actions?.[0]??{}
  const result={name:option.name}
  for(const field of ['kind','op','type','branch','skill','method','hero'])
    if(command[field]!==undefined)result[field]=command[field]
  if(option.x?.span!==undefined)result.span=option.x.span
  return result
}
function describe(kind,plans){
  return {kind,from:category(plans[0]),to:plans.slice(1).map(category)}
}
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b)
function matches(menu,step){
  if(menu.kind!==step.kind||!same(menu.from,step.from))return []
  return menu.to.flatMap((item,k)=>same(item,step.to)?[k+1]:[])
}
export function recorder(){
  const steps=[]
  let observed=[]
  function record(kind,plans,natural,choice){
    if(!kind.startsWith('edit-'))return
    if(natural!==0||!plans[choice])throw Error('Invalid intervention')
    const menu=describe(kind,plans)
    if(!choice){observed.push(menu);return}
    const step={kind,from:menu.from,to:menu.to[choice-1]}
    step.rank=matches(menu,step).indexOf(choice)
    step.offer=1+observed.filter(m=>matches(m,step).length>step.rank).length
    steps.push(step)
    observed=[]
  }
  return {steps,record}
}
export function executeRecipe(steps){
  let index=0,offers=0
  function decide(kind,plans,natural=0){
    const step=steps[index]
    if(!step||step.kind!==kind)return natural
    const choices=matches(describe(kind,plans),step)
    if(choices.length<=step.rank||++offers<step.offer)return natural
    offers=0
    index++
    return choices[step.rank]
  }
  return {decide,used:()=>index}
}
