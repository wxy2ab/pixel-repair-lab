// Offline search. The completed parent gives a time scale and a baseline.
// Outcomes from children can only enter training after scoring the whole map.
import assert from 'node:assert/strict'
import {ridge} from './mistvale-evolution-inlet-pivot-train.mjs'
import {value} from './mistvale-evolution-inlet-selfplay-policy.mjs'
import {improves} from './mistvale-evolution-inlet-shoal-policy.mjs'

const clamp=(t,a=0,b=1)=>Math.max(a,Math.min(b,t))
const round=t=>Math.round(t*1e7)/1e7
export function vector(b,{edit,x},previous){
  const prior=previous?.action.target,had=!!previous&&prior===edit.prior.target,
    has=!!previous&&prior===edit.action.target
  const phase=edit.offset/b.actions,remaining=1-phase
  const v=[1,x[1],x[2],x[3],x[4],x[6],x[8],x[9],x[10],x[11],x[12],x[13],x[14],x[15],
    x[18],x[19],x[20],x[21],x[22],x[23],x[24],x[25],x[26],x[27],x[31],x[32],
    +!!previous,+(previous?.round===edit.round),+(has&&!had),+(had&&!has),+has,
    previous?Math.min(1,(edit.shot-previous.shot)/8):0,clamp(b.losses/60),
    remaining,remaining*remaining,(b.rounds-edit.round)/b.rounds,+(b.rounds===edit.round),
    +(b.rounds-edit.round<=2),Math.max(0,x[18])*remaining,Math.max(0,-x[19])*remaining]
  assert.ok(x.length===33&&v.every(Number.isFinite)&&edit.offset>=0&&phase<1&&edit.round<=b.rounds)
  return v.map(t=>round(clamp(t,-2,2)))
}
export function label(b,y,v,w){
  assert.ok(w>0&&Number.isSafeInteger(y.actions)&&y.actions>0)
  const hit=+improves(b,y)
  // Failed trials are discarded by the optimizer. A defeat cannot be
  // installed, but is not a negative win for the search controller.
  const saved=hit&&b.win?((b.rounds-y.rounds)/b.rounds+(b.losses-y.losses)/Math.max(1,b.losses))/2:0
  return {v,w,win:b.win,hit,saved,extra:clamp((y.actions-b.actions)/b.actions,-1,1)}
}
export function fit(history){
  function train(win){
    const rows=history.filter(t=>t.win===win)
    if(!rows.length)return null
    const mass=rows.reduce((n,t)=>n+t.w,0)
    const base=(1+rows.reduce((n,t)=>n+t.hit*t.w,0))/(4+mass)
    const heads=ridge(rows,18,t=>[t.hit-base,t.saved,t.extra])
    return {base:round(base),mass:round(mass),heads}
  }
  return {rescue:train(false),refine:train(true)}
}
export function predict(model,b,v){
  const head=b.win?model.refine:model.rescue,left=v[33]
  const [hit,saving,extra]=head?head.heads.map(w=>value(w,v)):[0,0,0]
  const late=+!!b.win*(.22*v[37]+.38*v[36])
  const prior=(head?.base??.25)*(1-late)
  const trust=head?head.mass/(head.mass+12):0
  const p=clamp(prior+trust*hit,.02,.98)
  const quality=clamp(trust*saving,0,.6)
  const cost=clamp(1+trust*extra,.35,2)
  // Moderately discount the work remaining, never rank by an almost
  // zero suffix cost. A late correction has little time to change a win.
  const suffix=clamp(cost-1+left,.1,2)
  const reward=p+quality
  return {p:round(p),quality:round(quality),cost:round(cost),suffix:round(suffix),
    full:round(reward/cost),fork:round(reward/(.55+.45*suffix))}
}
export function rank(model,b,pool,previous,metric='fork'){
  assert.ok(['full','fork'].includes(metric))
  return pool.map(({edit,x},index)=>{
    const v=vector(b,{edit,x},previous)
    return {index,v,prediction:predict(model,b,v),offset:edit.offset}
  }).sort((a,z)=>z.prediction[metric]-a.prediction[metric]||a.offset-z.offset||a.index-z.index)
}
