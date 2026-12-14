// Fit four option returns jointly on paired attacks from identical maps.
// Tune kernel geometry by opening (never split colors or alternate plans).
import {M,dir as previous} from './mistvale-v12-runtime.mjs'
import {src,rows,output,sha} from './mistvale-parallel.mjs'
import assert from 'node:assert/strict'
const dir=new URL('../q-v12x/',previous)
const avg=a=>a.reduce((n,x)=>n+x,0)/a.length
const round=x=>Math.round(x*1e8)/1e8
function reward(r){
  // Win first, then decide between wins using tempo, surviving commander
  // and casualties. A draw is always inferior to a win, even at full HP.
  if(r.winner===null)return -.15
  if(r.winner!==r.side)return -1
  return 1+.07*Math.max(0,1-r.rounds/30)+.07*Math.max(0,1-r.losses[r.side]/6)
    +.04*Math.min(1,r.lordHP[r.side]/48)
}
function load(pool){
  const f=new URL(pool+'.jsonl',dir),header=JSON.parse(src(new URL(pool+'.json',dir)))
  assert.equal(sha(src(f)),header.sha256)
  const data=rows(f)
  assert.equal(header.count,96)
  assert.equal(data.length,header.count*8)
  assert.equal(new Set(data.map(r=>r.config.seed)).size,header.count)
  assert.equal(new Set(data.map(r=>r.openingHash)).size,header.count)
  const games=[]
  for(let j=0;j<data.length;j+=4){
    const g=data.slice(j,j+4),{x,side,i}=g[0]
    for(const [k,r] of g.entries()){
      assert.equal(r.k,k)
      assert.equal(r.i,Math.floor(j/8))
      assert.equal(r.side,(j/4)%2)
      assert.equal(r.openingHash,data[i*8].openingHash)
      assert.deepEqual(r.x,x)
      assert.deepEqual(r.config,data[i*8].config)
      assert.equal(r.config.seed,88200000+i)
      assert.equal(x.length,15)
      assert.ok(x.every(Number.isFinite))
      assert.ok([null,0,1].includes(r.winner)&&r.rounds>0)
      assert.equal(r.winner===null,r.reason==='timeout')
      assert.equal(r.actionsSHA256.length,64)
    }
    games.push({x,side,i,returns:g.map(reward),wins:g.map(r=>+(r.winner===side))})
  }
  return {games,sha256:header.sha256}
}
// Solve (K + lambda I) * weights = centered return by Cholesky factorization.
function fit(games,params){
  const {width,metric,lambda}=params,n=games.length
  const base=[0,1,2,3].map(k=>avg(games.map(g=>g.returns[k])))
  const w=games.map(g=>g.returns.map((q,k)=>q-base[k]))
  const l=games.map(()=>new Float64Array(n))
  for(let i=0;i<n;i++){
    for(let j=0;j<=i;j++){
      let v=i===j?1+lambda:M.v12Kernel(games[i].x,games[j].x,params)
      for(let h=0;h<j;h++)v-=l[i][h]*l[j][h]
      l[i][j]=i===j?Math.sqrt(v):v/l[j][j]
    }
    for(let k=0;k<4;k++){
      for(let j=0;j<i;j++)w[i][k]-=l[i][j]*w[j][k]
      w[i][k]/=l[i][i]
    }
  }
  for(let i=n-1;i>=0;i--)for(let k=0;k<4;k++){
    for(let j=i+1;j<n;j++)w[i][k]-=l[j][i]*w[j][k]
    w[i][k]/=l[i][i]
    assert.ok(Number.isFinite(w[i][k]))
  }
  const units=games.map((g,i)=>[g.x,w[i].map(round)])
  return {width,metric,lambda,base:base.map(round),units}
}
const metrics=[
  [1,.25,1,.7,.7,5,2,.5,.2,.7,.2,.3,.1,1,1],
  [1,.1,2,.05,.05,9,2,.05,.01,.05,.01,.02,.02,2,2],
  [.5,.3,.1,.1,.1,3,1,.7,.4,1,.4,.6,.5,2,1],
  [0,0,0,0,0,4,1,0,0,0,0,0,0,3,2],
  [0,0,0,0,0,0,0,0,0,0,0,0,0,0,0]
]
function summary(results){
  return {choices:[0,1,2,3].map(k=>results.filter(g=>g.k===k).length),
    wins:results.reduce((n,g)=>n+g.wins[g.k],0),meanReward:round(avg(results.map(g=>g.returns[g.k])))}
}
function evaluate(test,model){
  return test.map(g=>{
    const q=M.v12Values(g.x,model)
    return {...g,k:q.indexOf(Math.max(...q))}
  })
}
function optimize(pool){
  const {games,sha256}=load(pool)
  const scores=[]
  for(const [index,metric] of metrics.entries())for(const width of [3,9])for(const lambda of [2,12]){
    const evals=[]
    const params={metric,width,lambda}
    for(let fold=0;fold<8;fold++){
      const group=g=>(Math.floor(g.i/6)+3*(g.i%6)+Math.floor(g.i/48))%8===fold
      const m=fit(games.filter(g=>!group(g)),params)
      evals.push(...evaluate(games.filter(group),m))
    }
    scores.push({index,width,lambda,...summary(evals)})
  }
  scores.sort((a,b)=>b.wins-a.wins||b.meanReward-a.meanReward||b.lambda-a.lambda)
  const best=scores[0]
  const model=fit(games,{...best,metric:metrics[best.index]})
  return {model,stats:{sha256,pairedOpenings:games.length,training:summary(evaluate(games,model)),
    tuning:best,candidates:scores}}
}
const {model,stats}=optimize('budget')
const report={trainerSHA256:sha(src(new URL(import.meta.url))),
  modelSHA256:sha(JSON.stringify(model)),...stats}
console.log('budget',stats.tuning,stats.training)
output(new URL('../games/mistvale/v12-budget-weights.js',import.meta.url),
  '// Fitted by scripts/train-mistvale-v12-budget.mjs\n;globalThis.MV.v12BudgetModel='+JSON.stringify(model)+'\n')
output(new URL('budget-fit.json',dir),JSON.stringify(report,null,2)+'\n')
