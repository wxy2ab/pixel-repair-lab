// Pairwise opening preferences. Browser code only needs the ten vectors
// per expert and the calibration counts, never a game or a training row.
import {arms,better,update} from './mistvale-evolution-inlet-lance-market-learn.mjs'

const pairs=arms.flatMap((a,i)=>arms.slice(i+1).map(b=>[a,b]))
const experts=['rules','field','quota']
const dot=(a,b)=>a.reduce((z,t,i)=>z+t*b[i],0)
const make=(keys,f)=>Object.fromEntries(keys.map(k=>[k,f(k)]))
const clip=t=>Math.max(-1,Math.min(1,t))
const hot=(v,n)=>Array.from({length:n},(_,j)=>+(v===j))
export function features({c,x}){
  const main=[1,...hot(c.n-2,3),+(c.goal==='leaders'),+(c.slots===1),+(c.slots===2),
    +c.first,c.city,(c.rich-2)*.6,+(c.fog==='all'),+(c.fog==='off'),(c.size-4)*.5,
    +(c.trade===1),+(c.train===1),+(c.build===1),...hot(c.race,6)]
  const terrain=[(x.nearMeet-4)/5,(x.nearHome-20)/18,(x.contactCover-30)/40,
    (x.terrain_nearCover-6)/8,x.terrain_goodMeeting/12,x.terrain_flanks/10,
    x.unknown/(x.width*x.height),x.water/(x.width*x.height),x.bridgePath/30,
    x.villagePath/10,x.shop_income/10,x.shop_heroLack/40,x.shop_heroOpen/4,
    (x.shop_shooters-2)/3,x.shop_support/3,x.shop_flying/3,x.shop_cheap/14,
    x.army_healing/12,x.army_front/6,x.army_ranged/6,x.army_shielded/5,
    x.army_quick/5,x.army_gear/6,x.army_bonus/12,x.army_penalty/10,
    x.matrix_leaderHeal/5,x.matrix_buffs/8,x.matrix_debuffs/8,
    x.matrix_ownGround/16,x.enemy_n/10,x.threatDamage/25,x.eta/10]
  if(![...main,...terrain].every(Number.isFinite))throw Error('Incomplete opening')
  const context=[+(c.n===2),+(c.n===4),c.first,c.city,+(c.goal==='leaders'),
    +(c.train===1),+(c.trade===1),...hot(c.race,6)]
  const quota=main.concat(context.map(v=>v*(c.slots===1?1:-1)),
    context.map(v=>v*(c.goal==='leaders'?1:-1)))
  return {rules:main,field:main.concat(terrain.map(clip)),quota}
}
function ridge(n,penalty){
  const w=Array(n).fill(0)
  return {w,C:w.map((_,i)=>w.map((_,j)=>i===j?1/penalty:0)),count:0}
}
export function create(view){
  const f=features(view)
  return make(experts,k=>pairs.map(()=>ridge(f[k].length,k==='rules'?85:170)))
}
export function exportPlayer(model){
  return make(experts,k=>model[k].map(t=>t.w.slice()))
}
export function advantage(a,b){
  const tempo=(a.win&&b.win)?(+better(b,a)- +better(a,b))*.035:0
  return +a.win- +b.win-.12*(+a.timeout- +b.timeout)+tempo
}
// Never put a zero in place of a missing arm. A partially observed panel
// updates precisely the pairs that were actually played.
export function train(model,view,results,weight=1){
  const f=features(view)
  if(!Number.isFinite(weight)||weight<=0)throw Error('Invalid weight')
  for(const [j,[a,b]] of pairs.entries()){
    if(!results[a]||!results[b])continue
    const y=advantage(results[a],results[b])
    if(!Number.isFinite(y))throw Error('Invalid label')
    for(const k of experts)update(model[k][j],f[k],y,weight)
  }
}
function center(vectors,f){
  // Least-squares projection of ten noisy paired margins onto five
  // consistent utilities with zero sum.
  const scores=make(arms,()=>0)
  for(const [i,[a,b]] of pairs.entries()){
    const v=dot(vectors[i],f)/arms.length
    scores[a]+=v;scores[b]-=v
  }
  return scores
}
function best(scores,incumbent,margin){
  let winner=incumbent,v=scores[incumbent]+margin
  for(const k of arms)if(scores[k]>v){winner=k;v=scores[k]}
  return winner
}
export function candidates(weights,view){
  const {incumbent}=view
  if(!arms.includes(incumbent))throw Error('Invalid source opening')
  const f=features(view),scores=make(experts,k=>center(weights[k],f[k]))
  const mean=make(arms,a=>experts.reduce((s,k)=>s+scores[k][a],0)/experts.length)
  const choices=make(experts,k=>best(scores[k],incumbent,.02))
  const first=best(mean,incumbent,0),agreement=experts.filter(k=>choices[k]===first).length
  const margin=mean[first]-mean[incumbent]
  return {choices:{...choices,mean:first,guard:agreement>=2&&margin>=.04?first:incumbent},
    margin,mean,agreement}
}
export const names=[...experts,'mean','guard']
export const calibration=()=>({cells:{},batches:0})
const keys=({c})=>['all',c.goal,'n'+c.n,'slots'+Math.min(2,c.slots),c.goal+'/'+c.n+'/'+Math.min(2,c.slots)]
export function credit(cal,view,choices,results){
  const b=results[view.incumbent]
  for(const k of keys(view)){
    const cell=cal.cells[k]??=make(names,()=>({gain:0,loss:0,late:0,n:0}))
    for(const name of names){
      const arm=choices[name],q=results[arm]
      if(!q||arm===view.incumbent)continue
      const v=cell[name]
      v.gain+=+(!b.win&&q.win);v.loss+=+(b.win&&!q.win)
      v.late+=+q.timeout- +b.timeout;v.n++
    }
  }
}
export function select(cal,view,choices){
  const cells=keys(view).map(k=>cal.cells[k])
  const ranking=names.map(name=>{
    let score=0
    for(const [i,c] of cells.entries()){
      const t=c?.[name]
      if(!t)continue
      const prior=[80,60,60,60,36][i]
      score+=(t.gain-t.loss-.18*t.late)/(prior+t.n)
    }
    return {name,score}
  }).sort((a,b)=>b.score-a.score)
  const leader=ranking[0]
  return {arm:leader.score>0?choices[leader.name]:view.incumbent,leader:leader.score>0?leader.name:'keep'}
}
