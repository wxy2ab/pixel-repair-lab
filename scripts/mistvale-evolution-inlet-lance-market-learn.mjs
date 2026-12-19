// Browser-safe contextual policies. The player estimates paired utility
// before seeing a result. Only the offline search model gets a label saying
// whether an already completed parent is a win.
import {predict,decide} from './mistvale-evolution-inlet-shoal-value.mjs'
import {route,common} from './mistvale-evolution-inlet-lance-routing.mjs'

export const arms=['base','guild','line','caravan','foundry']
const dot=(x,y)=>x.reduce((s,v,i)=>s+v*y[i],0)
const capped=x=>Math.max(-1,Math.min(1,x))
const entries=(f)=>Object.fromEntries(arms.map(k=>[k,f(k)]))
export function input(network,c,x,incumbent){
  if(!x||!arms.includes(incumbent)||!(c.slots>0&&c.slots<=4))throw Error('Invalid market view')
  const estimates=predict(network,c,x)
  const prior=route(c,decide(estimates,common))
  const scores={base:{win:0,timeout:0},...Object.fromEntries(estimates.map(t=>[t.arm,t]))}
  const commonX=[1,+(c.goal==='leaders'),+(c.n===4),+(c.n===3),+(c.slots===1),
    c.city,c.first,(c.rich-2)*.4,c.build/3,c.trade/3,c.train/3,
    (x.nearMeet-4)/4,(x.terrain_nearCover-6)/8,(x.matrix_ownGround-10)/12,
    x.matrix_buffs/8,x.matrix_debuffs/6,x.matrix_danger/20,x.matrix_favorable/8,
    x.shop_heroLack/50,x.shop_income/15,(x.shop_shooters-2)/3,
    x.army_shielded/5,x.army_healing/10,...arms.map(a=>+(a===incumbent))]
  const vector=entries(a=>[...commonX,+(a===prior),4*(scores[a].win-scores[incumbent].win),
    4*(scores[a].timeout-scores[incumbent].timeout)].map(capped))
  if(!Object.values(vector).flat().every(Number.isFinite))throw Error('Missing market feature')
  return {incumbent,prior,vector}
}
function empty(n){
  const w=Array(n).fill(0)
  return {w,C:w.map((_,i)=>w.map((_,j)=>i===j?1/18:0)),count:0}
}
export function init(dim){
  return {play:entries(()=>empty(dim)),rescue:entries(()=>empty(dim)),polish:entries(()=>empty(dim)),
    played:0,dry:0,epochs:0}
}
function estimate(head,x){
  const cov=head.C.map(row=>dot(row,x))
  return {cov,radius:Math.sqrt(Math.max(0,dot(x,cov))),value:dot(head.w,x)}
}
// Weighted recursive ridge. Keep weaker-opponent priors at fractional weight.
export function update(head,x,y,weight){
  const {cov,radius,value}=estimate(head,x)
  const scale=weight/(1+weight*radius*radius)
  for(let i=0;i<x.length;i++){
    head.w[i]+=scale*cov[i]*(y-value)
    for(let j=0;j<x.length;j++)head.C[i][j]-=scale*cov[i]*cov[j]
  }
  head.count+=weight
}
export function better(b,y){
  return y.win&&(!b.win||(y.rounds<=b.rounds&&y.losses<=b.losses&&
    (y.rounds<b.rounds||y.losses<b.losses)))
}
export function teach(model,o,arm,b,y,weight=1){
  if(!arms.includes(arm)||arm===o.incumbent)throw Error('Bad comparison')
  const delta=Number(y.win)-Number(b.win)
  const tempo=b.win&&y.win?(+better(b,y)- +better(y,b))*.04:0
  const utility=delta-.08*(+y.timeout- +b.timeout)+tempo
  update(model.play[arm],o.vector[arm],utility,weight)
  update((b.win?model.polish:model.rescue)[arm],o.vector[arm],+better(b,y),weight)
  if(weight===1)model.played++
}
export function finishMap(model,improved){
  model.dry=improved?0:model.dry+1
  if(model.dry===4)model.epochs++
}
// The compact player needs no covariance matrices or search outcomes.
export const player=model=>entries(a=>model.play[a].w.slice())
export function choose(weights,o){
  let arm=o.incumbent,score=.045
  for(const a of arms){
    if(a===o.incumbent)continue
    const s=dot(weights[a],o.vector[a])
    if(s>score){score=s;arm=a}
  }
  return arm
}
// Search trials use only their own earlier games and the supplied parent
// outcome. If none of four consecutive maps improves, increase exploration.
export function rank(model,o,won){
  const names=arms.filter(a=>a!==o.incumbent),head=won?model.polish:model.rescue
  return names.map(arm=>{
    const {radius,value}=estimate(head[arm],o.vector[arm])
    const score=value+(model.dry>=4?.42:.09)*radius
    return {arm,score,value,radius}
  }).sort((a,b)=>b.score-a.score)
}
