// Learn the value of changing the first activation, relative to not
// intervening at all. Every alternative sees the same opposing policies.
import assert from 'node:assert/strict'
import {M} from './mistvale-v139-runtime.mjs'
import {rng} from './mistvale-v138-maps.mjs'
import {panel,json,write} from './mistvale-v139-data.mjs'
import {output,sha} from './mistvale-parallel.mjs'
const sum=(a,f)=>a.reduce((n,t)=>n+f(t),0)
const mean=(a,f)=>sum(a,f)/Math.max(1,a.length)
const round=n=>Math.round(n*10000)/10000
const limit=(n,cap)=>Math.min(cap,Math.max(-cap,n))
const folds=5
function outcome(r,seat){
  if(r.winner===seat)return 1
  return r.reason==='timeout'&&r.outAt[seat]===null ? .08 : 0
}
function delta(a,b){
  if(a.out&&b.out)return 0
  // Clip reinforcements and high-variance late casualties. Getting
  // eliminated cannot be rescued by fighting between the remaining sides.
  if(a.out!==b.out)return a.out?-90:90
  if(a.won!==b.won)return a.won?75:-75
  return limit(a.power-b.power,60)
}
export function advantage(row,base,seat){
  const first=delta(row.first,base.first),second=delta(row.second,base.second)
  const terminal=row.result?outcome(row.result,seat)-outcome(base.result,seat):0
  return round(.54*first+.46*second+terminal*48)
}
function examples(games){
  return games.flatMap(({seat,config,groups})=>groups.map(g=>{
    const [base,...rows]=g.rows
    return {fold:config.seed%folds,map:config.seed,rows:rows.map(r=>({
      x:r.x,arm:r.arm,priority:r.priority,y:advantage(r,base,seat),
      win:g.full?+(r.result.winner===seat)- +(base.result.winner===seat):null
    }))}
  }))
}
// Subsample whole maps. Shrink each leaf towards its parent estimate
// so one lucky lethal attack cannot assign its payout to a rare skill.
// A noisy survival swing can swamp the actual exchange, especially if the
// opponent rolls several independent criticals. Use the exact combat
// preview as a secondary regression target, never as the validation label.
function preview(x){
  return limit(.7*x.gain+.15*x.value+4*x.protect+4*x.lord+5*x.kill-
    10*x.loss-.6*x.sp-1.4*x.exposed-Math.max(0,x.riskChange)-x.moves,22)
}
function fitTrees(groups,key,stabilize){
  const random=rng(['v139-forest',key])
  const keys=Object.keys(groups[0].rows[0].x)
  const maps=[...new Set(groups.map(g=>g.map))]
  const min=stabilize?Math.max(24,Math.ceil(groups.length*.055)):Math.max(12,Math.ceil(groups.length*.018))
  function tree(rows,depth,prior){
    const n=rows.length,sy=sum(rows,r=>r.y)
    const leaf=(sy+14*prior)/(n+14)
    if(depth===5||n<2*min)return round(leaf)
    let gain=0,split
    for(let j=0;j<24;j++){
      const k=random.pick(keys),q=random.pick(rows).x[k]
      let l=0,left=0
      for(const r of rows)if(r.x[k]<=q){l++;left+=r.y}
      if(l<min||n-l<min)continue
      const score=(left-l*sy/n)**2*n/(l*(n-l))
      if(score>gain){gain=score;split=[k,q]}
    }
    if(!split)return round(leaf)
    const [k,q]=split,a=[],b=[]
    for(const r of rows)(r.x[k]<=q?a:b).push(r)
    return [k,q,tree(a,depth+1,leaf),tree(b,depth+1,leaf)]
  }
  return Array.from({length:80},()=>{
    const keep=new Set(maps.filter(()=>random.u()<.82))
    let rows=groups.filter(g=>keep.has(g.map)).flatMap(g=>g.rows)
    if(stabilize)rows=rows.map(({x,y})=>({x,y:.75*limit(y,24)+.25*preview(x)}))
    return tree(rows,0,0)
  })
}
function describe(rows){
  return {pairs:rows.length,advantage:round(mean(rows,r=>r.y)),
    positive:rows.filter(r=>r.y>0).length,negative:rows.filter(r=>r.y<0).length,
    terminal:rows.filter(r=>r.win!==null).length,
    gained:rows.filter(r=>r.win===1).length,lost:rows.filter(r=>r.win===-1).length}
}
function tally(groups,pick){
  const byMap=new Map(),selected=[]
  for(const g of groups){
    const r=pick(g)
    if(r)selected.push(r)
    byMap.set(g.map,(byMap.get(g.map)??0)+(r?.y??0))
  }
  const maps=[...byMap.values()],avg=mean(maps,n=>n)
  const se=Math.sqrt(mean(maps,n=>(n-avg)**2)/Math.max(1,maps.length-1))
  return {...describe(selected),perState:round(sum(selected,r=>r.y)/groups.length),
    perMap:round(avg),error:round(se),score:round(avg-.75*se)}
}
export function fit(epoch,games){
  const groups=examples(games)
  const stabilize=epoch>1
  assert.ok(groups.length&&new Set(games.map(t=>t.config.seed)).size===games.length)
  const rows=groups.flatMap(g=>g.rows)
  for(let i=0;i<folds;i++){
    const trees=fitTrees(groups.filter(g=>g.fold!==i),[epoch,i],stabilize)
    for(const g of groups)if(g.fold===i){
      for(const r of g.rows)r.q=M.v138Value(r.x,trees)
      g.best=g.rows.reduce((a,b)=>b.q>a.q?b:a)
    }
  }
  const greedy=tally(groups,g=>g.rows.reduce((a,b)=>b.priority>a.priority?b:a))
  // Calibrate abstention on out-of-fold predictions. A whole game,
  // including all of its battle snapshots, is held out together.
  const candidates=[0,1,2,3,4,6,8,10].map(margin=>({margin,
    ...tally(groups,g=>g.best.q>margin?g.best:null)}))
  // Reject very sparse calibrations. A handful of lucky fights in a
  // single game cannot establish that a switching threshold generalizes.
  const eligible=stabilize?candidates.filter(t=>t.pairs>=Math.min(100,groups.length*.2)):candidates
  const best=(eligible.length?eligible:[candidates[0]]).reduce((a,b)=>b.score>a.score?b:a)
  const weights={epoch,margin:best.margin,trees:fitTrees(groups,epoch,stabilize)}
  return {maps:games.length,states:groups.length,all:describe(rows),byKind:Object.fromEntries(
    M.v139Names.slice(1).map(k=>[k,describe(rows.filter(r=>r.arm===k))])),
    validation:{folds,greedy,candidates,best},weights}
}
export function publish(weights){
  const text='// Generated by scripts/fit-mistvale-v139.mjs\n;globalThis.MV.v139Weights='+JSON.stringify(weights)+'\n'
  output(new URL('../games/mistvale/v139-weights.js',import.meta.url),text)
  return {sha:sha(text),bytes:Buffer.byteLength(text)}
}
if(import.meta.main){
  const epoch=+process.argv[2],keys=Array.from({length:epoch},(_,i)=>'train/'+(i+1))
  const model=fit(epoch,keys.flatMap(panel))
  write('fit/'+epoch,{inputs:keys.map(k=>json(k).sha),...model})
  console.table(model.byKind)
  console.table(model.validation.candidates)
  console.log(model.validation.best)
  if(process.argv.includes('--publish'))console.log(publish(model.weights))
}
