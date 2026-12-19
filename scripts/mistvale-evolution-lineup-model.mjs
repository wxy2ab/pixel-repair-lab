// A small contextual ridge model with a bounded terminal tie-break. The
// response predicts the difference between the two real opening programs.
// The context has no seed, map key, opponents' balances or hero variants.
// Exclude the pilot's front-line proxies at 14 and 22 (not screen labels).
export const kept=[0,1,2,3,4,5,6,8,11,12,13,15,16,17,18,20,21,23,24,25,26,28]
export function utility({result,players,rank,survived}){
  if(result.win)return 2
  const placement=(players-rank)/(players-1)
  return .5*placement+.06*Math.min(survived,50)/50
}
export function buildExamples(rows,terrain){
  const train=[]
  for(const [id,group] of Map.groupBy(rows,t=>t.id)){
    const hall=group.find(t=>t.mode==='hall'),wing=group.find(t=>t.mode==='wing')
    if(group.length!==2||!hall||!wing||!terrain.has(id))throw Error('Unpaired lineup')
    if(!hall.x||!wing.x||hall.result.hash===wing.result.hash)continue
    if(hall.x.length!==29||hall.x.some((v,i)=>!Number.isFinite(v)||v!==wing.x[i]))
      throw Error('Mismatched starting observations')
    if(hall.players!==wing.players||hall.seat!==wing.seat)throw Error('Mismatched player')
    train.push({id,terrain:terrain.get(id),x:hall.x,y:utility(hall)-utility(wing),
      hall:hall.result.win,wing:wing.result.win})
  }
  return train
}
function solve(a){
  // Positive ridge on all slopes. The intercept is fitted by centering.
  for(let i=0;i<a.length;i++){
    const v=a[i][i]
    if(!(v>0))throw Error('Nonpositive pivot')
    for(let k=i;k<=a.length;k++)a[i][k]/=v
    for(let j=0;j<a.length;j++)if(i!==j){
      const factor=a[j][i]
      for(let k=i;k<=a.length;k++)a[j][k]-=factor*a[i][k]
    }
  }
  return a.map(t=>t.at(-1))
}
export function fit(points,ridge=18){
  if(!(ridge>0)||!points.length)throw Error('Need paired games and positive ridge')
  const avg=f=>points.reduce((n,t)=>n+f(t),0)/points.length
  const mean=kept.map(k=>avg(t=>t.x[k]))
  const scale=kept.map((k,i)=>Math.max(.25,Math.sqrt(avg(t=>(t.x[k]-mean[i])**2))))
  const intercept=avg(t=>t.y)
  const matrix=kept.map((_,i)=>[...kept.map((_,j)=>i===j?ridge:0),0])
  for(const t of points){
    const z=kept.map((k,i)=>(t.x[k]-mean[i])/scale[i])
    for(let i=0;i<z.length;i++){
      for(let j=0;j<z.length;j++)matrix[i][j]+=z[i]*z[j]
      matrix[i][z.length]+=z[i]*(t.y-intercept)
    }
  }
  const beta=solve(matrix)
  if(!beta.every(Number.isFinite))throw Error('Non-finite model')
  return {kept,mean,scale,beta,intercept,ridge,n:points.length}
}
export function forecast(model,x){
  const {kept,mean,scale,beta,intercept}=model
  const margin=kept.reduce((v,k,i)=>v+beta[i]*(x[k]-mean[i])/scale[i],intercept)
  if(!Number.isFinite(margin))throw Error('Non-finite public inputs')
  return margin
}
export function heldOut(points){
  return points.map(t=>{
    const pool=points.filter(p=>p.terrain!==t.terrain)
    const model=fit(pool)
    const estimate=forecast(model,t.x)
    const pick=estimate>0?'hall':'wing'
    const flat=model.intercept>0?'hall':'wing'
    return {...t,n:pool.length,estimate,pick,flat,correct:t.y===0?null:pick===(t.y>0?'hall':'wing')}
  })
}
export function report(predictions){
  const count=f=>predictions.filter(f).length
  const gain=f=>predictions.reduce((n,t)=>n+(f(t)==='hall'?t.y:0),0)
  return {pairs:predictions.length,decisive:count(t=>t.y!==0),
    accurate:count(t=>t.correct),constantAccurate:count(t=>t.y!==0&&t.flat===(t.y>0?'hall':'wing')),
    hallPicks:count(t=>t.pick==='hall'),won:count(t=>t[t.pick]),constantWon:count(t=>t[t.flat]),
    possible:count(t=>t.hall||t.wing),utilityOverWing:gain(t=>t.pick),constantOverWing:gain(t=>t.flat)}
}
