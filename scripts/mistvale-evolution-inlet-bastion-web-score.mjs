// Kernel centres are public round-four features. Drop disabled arms and
// zero contributions while retaining order for exact floating-point sums.
export function compact(model){
  if(model.pause)return {pause:true,centres:[]}
  if(model.past.length%2)throw Error('Expected complete paired seats')
  const enabled=Array.from({length:4},(_,k)=>{
    const good=new Set()
    for(const [j,t] of model.past.entries())if(t.credits[k].delta>0)good.add(j>>1)
    return good.size>=2
  })
  const centres=[]
  for(const t of model.past){
    const coefficients=enabled.map((ok,k)=>{
      const {delta,timeout}=t.credits[k]
      return ok?delta*(delta<0?1.25:1)-.3*timeout:0
    })
    if(coefficients.some(v=>v!==0))centres.push([...t.v,...coefficients])
  }
  return accept({pause:false,centres})
}
export function accept(m){
  if(!m||typeof m.pause!=='boolean'||!Array.isArray(m.centres)||
    m.centres.length>96||m.pause&&m.centres.length)throw Error('Invalid placement parameters')
  const centres=Array.from(m.centres,row=>{
    if(!Array.isArray(row)||row.length!==27||
      !Array.from(row).every(v=>Number.isFinite(v)&&Math.abs(v)<=2))throw Error('Invalid kernel centre')
    return [...row]
  })
  return {pause:m.pause,centres}
}
export function predict(model,v,arms){
  const gains=[0,0,0,0]
  for(const row of model.centres){
    let d=0
    for(let j=0;j<23;j++)d+=Math.min(1,(row[j]-v[j])**2)
    const w=.5/(1+.8*d)
    for(let k=0;k<4;k++)gains[k]+=w*row[23+k]
  }
  let selected='base',high=.2
  for(let k=0;k<4;k++)if(gains[k]>high){high=gains[k];selected=arms[k]}
  return selected
}
