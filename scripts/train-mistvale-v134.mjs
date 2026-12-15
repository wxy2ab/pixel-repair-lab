// Counterfactual tournament at the same physical seat. Keep full map groups
// together. Neither historic timeout replays nor new evaluation boards enter.
import assert from 'node:assert/strict'
import {src,rows,sha,output} from './mistvale-parallel.mjs'
import {paired} from './mistvale-v131-paired.mjs'
import {dir} from './arena-mistvale-v134.mjs'
const url=p=>new URL(p,dir)
const names=['base','storm','front','bank','drive','patient']
const win=g=>g.seat===g.result.winner
const stale=g=>g.result.reason==='timeout'
const reward=g=>{
  const r=g.result
  if(win(g))return 1+.04*Math.max(0,1-r.rounds/60)
  if(!stale(g)||r.outAt[g.seat]!==null)return 0
  const share=r.hp[g.seat]/Math.max(1,r.hp.reduce((s,t)=>s+t,0))
  return .14+.12*share
}
function key(c){
  return c.victory+'/'+(c.sides===2?'duel':c.townLimits?.actions===1?'one':c.townLimits?.actions?'capped':'open')
}
const read=k=>rows(url(k+'.jsonl'))
const arms=names.map(a=>read('league/'+(a==='base'?'v133':a)))
function compare(x,y){
  const {all}=paired(x,y)
  const count=f=>x.filter((g,i)=>f(g,y[i])).length
  return {...all,timeouts:count(stale),prevTimeouts:y.filter(stale).length,
    resolvedWon:count((g,h)=>stale(h)&&win(g)),resolvedLost:count((g,h)=>stale(h)&&!stale(g)&&!win(g))}
}
const train=arms[0].map((g,i)=>({key:key(g.config),family:g.config.victory,
  fold:parseInt(sha('v134/'+g.config.seed).slice(0,6),16)%6,
  gain:arms.map(xs=>reward(xs[i])-reward(g))}))
const reports=Object.fromEntries(names.map((a,i)=>[a,compare(arms[i],arms[0])]))
// Exclude globally loss-making plans before trusting a small positive cell.
// A loss is not a successful resolution of a timeout.
const keys=[...new Set(train.map(t=>t.key))].sort()
const round=n=>Math.round(n*1e6)/1e6
function fit(set){
  const cells={},scores={}
  const gain=(xs,i)=>xs.reduce((n,g)=>n+g.gain[i],0)
  for(const k of keys){
    const family=set.filter(t=>k.startsWith(t.family+'/')),group=family.filter(t=>t.key===k)
    const q=names.map((a,i)=>{
      const root=gain(set,i)/(set.length+12)
      const task=(gain(family,i)+22*root)/(family.length+22)
      return round((gain(group,i)+26*task)/(group.length+26))
    })
    scores[k]=q
    const viable=q.map((v,i)=>gain(set,i)>=0?v:-Infinity)
    cells[k]=names[viable.indexOf(Math.max(...viable))]
  }
  return {cells,scores}
}
const {cells,scores}=fit(train)
const folds=Array.from({length:6},(_,i)=>fit(train.filter(g=>g.fold!==i)).cells)
const select=fn=>train.map((g,i)=>arms[names.indexOf(fn(g)[g.key])][i])
const fitted=compare(select(()=>cells),arms[0]),held=compare(select(g=>folds[g.fold]),arms[0])
const dev=read('dev/storm'),prior=read('../q-v133/dev/surge')
const guard=paired(dev,prior)
const patient=read('dev/patient')
const states=read('league/states')
const records=[...arms[0],...prior],early=[...arms[1],...dev],wait=[...arms[5],...patient]
assert.equal(records.length,states.length)
const labels=states.map(({obs,seed,seat,terrainHash},i)=>{
  const g=records[i]
  assert.equal(g.config.seed,seed)
  assert.equal(g.seat,seat)
  assert.equal(g.terrainHash,terrainHash)
  return {obs,seed,i,fold:parseInt(sha('v134/'+seed).slice(0,6),16)%6,y:+stale(g)}
}).filter(t=>t.obs.length)
const predict=(w,x)=>1/(1+Math.exp(-w.reduce((v,t,i)=>v+t*x[i],0)))
// One vote per opening, independent of how many observed rounds it lasted.
// Logistic loss with L2 shrinkage, a fixed learning schedule, no live state.
function logistic(set){
  const w=Array(set[0].obs[0].x.length).fill(0)
  for(let pass=0;pass<420;pass++){
    const grad=w.map((v,j)=>j?v*2.5:0)
    for(const {obs,y} of set)for(const {x} of obs){
      const err=(predict(w,x)-y)/obs.length
      for(let j=0;j<x.length;j++)grad[j]+=x[j]*err
    }
    for(let j=0;j<w.length;j++)w[j]-=grad[j]*.27/set.length
  }
  return w.map(round)
}
const cv=Array.from({length:6},(_,f)=>{
  const fit=labels.filter(t=>t.fold!==f)
  return {w:logistic(fit),p:fit.filter(t=>t.y).length/fit.length}
})
const brier=f=>round(labels.reduce((n,t)=>n+t.obs.reduce((v,{x})=>v+(f(cv[t.fold],x)-t.y)**2,0)/t.obs.length,0)/labels.length)
const cutoffs=[.25,.15,.35,.45,.55,.65].map(cut=>{
  let n=0,value=0,wins=0
  for(const {i,fold,obs} of labels){
    const on=predict(cv[fold].w,obs[0].x)>=cut
    const g=(on?early:wait)[i]
    n+=+on
    wins+=+win(g)
    value+=reward(g)
  }
  return {cut,n,wins,value:round(value)}
})
const threshold=cutoffs.slice().sort((a,b)=>b.value-a.value)[0].cut
const model={cells,default:'base',risk:logistic(labels),threshold}
const timing={games:labels.length,states:labels.reduce((n,t)=>n+t.obs.length,0),
  constant:brier(c=>c.p),brier:brier((c,x)=>predict(c.w,x)),cutoffs,
  sampleSHA:sha(src(url('league/states.jsonl'))),delayed:compare(patient,prior)}
const report={names,reports,folds,scores,model,fitted,held,timing,
  development:Object.fromEntries(['all','duel','three','four','leaders','eliminate','fog','one'].map(k=>[k,guard[k]]))}
output(url('league/fit.json'),JSON.stringify(report,null,2)+'\n')
output(new URL('../games/mistvale/v134-weights.js',import.meta.url),
  '// Trained from paired games by scripts/train-mistvale-v134.mjs\n;globalThis.MV.v134Weights=Object.freeze('+JSON.stringify(model)+')\n')
console.log({cells,train:fitted.wins,held:held.wins,dev:guard.all.wins,timing})
