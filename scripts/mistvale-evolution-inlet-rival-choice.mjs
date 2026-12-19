// Offline distillation over policies that still agree with the commands
// already issued. No map identifier, action identifier or suffix statistic.
import {arms} from './mistvale-evolution-inlet-rival-arms.mjs'
export const roster=['base',...arms]
const dimension=12*roster.length
export function encode(view,plans){
  if(!plans.length||!plans.every(k=>roster.includes(k)))throw Error('Missing proposals')
  const obs=view.choices.map(t=>t.x)
  if(!obs.length)throw Error('Missing public features')
  const z=obs[0],near=i=>Math.min(...obs.map(x=>x[i]))
  const common=[1,z[1]-z[2],z[9],z[6]-.5,z[3]-.5,z[12]-.75,z[13]-.8,
    z[14]-.5,z[15]-.5,near(20)-1,near(35)-1,near(37)-1]
  if(!common.every(Number.isFinite))throw Error('Invalid public context')
  return roster.flatMap(k=>common.map(t=>plans.includes(k)?t/plans.length:0))
}
export function refit(history){
  const samples=[]
  for(const rows of history.slice(-48)){
    const valid=rows.filter(t=>t.pairs.length)
    for(const t of valid){
      const xs=t.moves.map(m=>encode(t.public,m.plans))
      for(const {a,b,why} of t.pairs){
        const weight=(why==='win'?1:.25)/(t.pairs.length*valid.length)
        samples.push({x:xs[a].map((v,i)=>v-xs[b][i]),weight})
      }
    }
  }
  let w=Array(dimension).fill(0)
  for(let pass=0;pass<64;pass++){
    const grad=w.map(v=>-v)
    for(const {x,weight} of samples){
      const a=weight/(1+Math.exp(x.reduce((s,q,i)=>s+q*w[i],0)))
      for(let j=0;j<x.length;j++)grad[j]+=x[j]*a
    }
    w=w.map((v,j)=>v+grad[j]*.12/(1+Math.floor(history.length/8)))
  }
  return w.map(v=>+v.toFixed(8))
}
export function choose(w,view,groups){
  if(w.length!==dimension||!groups.length)throw Error('Missing choice model')
  const score=groups.map(arms=>encode(view,arms).reduce((s,v,i)=>s+v*w[i],0))
  if(!score.every(Number.isFinite))throw Error('Invalid choice score')
  return score.indexOf(Math.max(...score))
}
export function trace(w,rows){
  let options=roster,route=[]
  for(const t of rows){
    const groups=t.moves.map(m=>m.plans),candidates=groups.flat()
    if(!candidates.includes(options[0]))continue
    if(candidates.length!==options.length||!options.every(k=>candidates.includes(k)))
      throw Error('Incomplete candidate group')
    const index=choose(w,t.public,groups)
    route.push({offset:t.offset,round:t.round,index})
    options=groups[index]
  }
  return {plan:options[0],equivalent:options,route}
}
