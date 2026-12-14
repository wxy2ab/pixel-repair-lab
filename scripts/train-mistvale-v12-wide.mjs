// Learn strategic options from paired complete games. All alternatives
// for a given opening stay in the same fold during regularization tuning.
import assert from 'node:assert/strict'
import {M} from './mistvale-v12-runtime.mjs'
import {src,rows,sha,output} from './mistvale-parallel.mjs'
await import('../games/mistvale/v12-wide.js')
const file=new URL(import.meta.url),dir=new URL('../training/mistvale/q-v12x/wide/',file)
const metadata=JSON.parse(src(new URL('games.json',dir)))
const datafile=new URL('games.jsonl',dir)
assert.equal(sha(src(datafile)),metadata.sha256)
const data=rows(datafile)
const options=M.v12WideNames.map((_,k)=>k)
const samples=[]
const avg=xs=>xs.reduce((n,x)=>n+x,0)/xs.length
const round=x=>Math.round(x*1e7)/1e7
const returns=g=>g.won?1.5+.58*g.decisive+.32*(1-g.rounds/g.limit)+
  .28*Math.max(0,1-g.lost/12)+.08*g.hp/g.maxHP:-2
assert.equal(data.length,metadata.maps*options.length)
assert.equal(new Set(data.map(r=>r.opening)).size,metadata.maps)
for(let i=0;i<data.length;i+=options.length){
  const games=data.slice(i,i+options.length),{x,opening}=games[0]
  for(const [j,g] of games.entries()){
    assert.equal(g.k,j)
    assert.deepEqual(g.x,x)
    assert.equal(g.opening,opening)
    assert.equal(g.decisive,g.won&&g.rounds*5<=2*g.limit&&g.lost<=1&&g.hp*4>=g.maxHP*3)
    assert.ok(g.steps.length>0&&g.ordersSHA256.length===64)
  }
  const q=games.map(returns)
  samples.push({games,x,q:q.map(v=>v-q[0]),fold:(i/options.length+Math.floor(i/options.length/6))%6})
}
// Additive, shrunk option advantages. Fit the most informative strategic
// distinctions first and shrink residual corrections towards their parent.
function fit(samples,axes,shrink){
  const prior=options.map(k=>round(avg(samples.map(r=>r.q[k]))))
  const rows=samples.map(r=>({x:r.x,residual:r.q.map((v,k)=>v-prior[k])}))
  const terms=[]
  for(const axis of axes){
    const table={}
    for(const [n,bucket] of Object.entries(Object.groupBy(rows,r=>r.x[axis]))){
      const weight=bucket.length/(bucket.length+shrink)
      table[n]=options.map(k=>round(avg(bucket.map(r=>r.residual[k]))*weight))
      for(const row of bucket)row.residual=row.residual.map((v,k)=>v-table[n][k])
    }
    terms.push([axis,table])
  }
  return {version:12,prior,terms}
}
function evaluate(samples,model){
  return samples.map(r=>r.games[M.v12WideChoice(r.x,model)])
}
function metrics(games){
  return {n:games.length,options:options.map(k=>games.filter(g=>g.k===k).length),
    wins:games.filter(g=>g.won).length,decisive:games.filter(g=>g.decisive).length,
    losses:games.reduce((n,g)=>n+g.lost,0),rounds:games.reduce((n,g)=>n+g.rounds,0),
    mean:round(avg(games.map(returns)))}
}
const candidates=[]
for(const axes of [[3,1,0],[3,0,2,1,5],[6,3,1,0,2,4,5,9],[3,1,0,2,5,4,6,7,8,9,10,11,12]]){
  for(const shrink of [3,10,24]){
    const games=[]
    for(let f=0;f<6;f++){
      const model=fit(samples.filter(s=>s.fold!==f),axes,shrink)
      games.push(...evaluate(samples.filter(s=>s.fold===f),model))
    }
    candidates.push({axes,shrink,...metrics(games)})
  }
}
candidates.sort((a,b)=>b.wins-a.wins||b.mean-a.mean||b.shrink-a.shrink)
const best=candidates[0],model=fit(samples,best.axes,best.shrink)
const applied=evaluate(samples,model),fitted=metrics(applied)
const report={training:metadata.sha256,trainer:sha(src(file)),model:sha(JSON.stringify(model)),
  fitted,bySides:[2,3,4].map(n=>metrics(applied.filter(g=>g.config.sides===n))),
  byFog:['off','partial','all'].map(f=>metrics(applied.filter(g=>g.config.fog===f))),
  byBudget:[false,true].map(f=>metrics(applied.filter(g=>!!g.config.townLimits===f))),
  best,candidates}
output(new URL('fit.json',dir),JSON.stringify(report,null,2)+'\n')
output(new URL('../games/mistvale/v12-wide-weights.js',file),
  '// Fitted by scripts/train-mistvale-v12-wide.mjs\n;globalThis.MV.v12WideModel='+JSON.stringify(model)+'\n')
console.log('wide',best,fitted)
