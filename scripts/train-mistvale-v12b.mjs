// Fit Q(opening, commitment) from terminal returns. Only the training
// schedules are opened here. Seats, RNG states, plans and map IDs are never
// input features. Every alternative on a board stays in the same fold.
import assert from 'node:assert/strict'
import {dir,labels,schedule} from './mistvale-v12b-maps.mjs'
import {src,rows,output,sha} from './mistvale-parallel.mjs'
import {M} from './mistvale-v12x-runtime.mjs'
await import('../games/mistvale/v12-league.js')
const avg=a=>a.reduce((n,x)=>n+x,0)/a.length
const round=x=>Math.round(x*1e8)/1e8
function reward({result:r,seat}){
  if(r.winner===null)return r.outAt?.[seat]!=null?-1:-.12
  if(r.winner!==seat)return -1
  // Decisive wins are preferred only between similarly successful plans.
  return 1+.04*Math.max(0,1-r.losses[seat]/12)+.03*Math.max(0,1-r.rounds/40)
    +.03*Math.min(1,r.lordHP[seat]/48)
}
function load(label){
  const f=new URL(label+'-train.jsonl',dir)
  const header=JSON.parse(src(new URL(label+'-train.json',dir)))
  assert.equal(sha(src(f)),header.sha256)
  const data=rows(f),names=M.v12LeagueNames[label]
  const expected=schedule(label,true,names.length)
  assert.equal(data.length,expected.length)
  assert.equal(new Set(data.map(r=>r.openingHash)).size,header.maps)
  const games=[],maps=new Map()
  for(const [j,trial] of expected.entries()){
    const r=data[j],{i,config,seat,option}=trial
    assert.deepEqual([r.i,r.config,r.seat,r.plan],[i,config,seat,names[option]])
    if(!maps.has(i))maps.set(i,r.openingHash)
    assert.equal(r.openingHash,maps.get(i))
    assert.equal(r.x.length,19)
    assert.ok(r.x.every(Number.isFinite)&&r.turns.every(n=>n>0))
    if(option!==0)continue
    const g=data.slice(j,j+names.length)
    for(const row of g)assert.deepEqual(row.x,r.x)
    games.push({i,x:r.x,returns:g.map(reward),wins:g.map(row=>+(row.result.winner===seat))})
  }
  return {games,sha256:header.sha256}
}
// Solve (K + lambda I) * weights = centered return by Cholesky factorization.
function fit(games,params){
  const {width,metric,lambda}=params,n=games.length
  const base=games[0].returns.map((_,k)=>avg(games.map(g=>g.returns[k])))
  const w=games.map(g=>g.returns.map((q,k)=>q-base[k]))
  const l=games.map(()=>new Float64Array(n))
  for(let i=0;i<n;i++){
    for(let j=0;j<=i;j++){
      let v=i===j?1+lambda:M.v12Kernel(games[i].x,games[j].x,params)
      for(let h=0;h<j;h++)v-=l[i][h]*l[j][h]
      l[i][j]=i===j?Math.sqrt(v):v/l[j][j]
    }
    for(let k=0;k<base.length;k++){
      for(let j=0;j<i;j++)w[i][k]-=l[i][j]*w[j][k]
      w[i][k]/=l[i][i]
    }
  }
  for(let i=n-1;i>=0;i--)for(let k=0;k<base.length;k++){
    for(let j=i+1;j<n;j++)w[i][k]-=l[j][i]*w[j][k]
    w[i][k]/=l[i][i]
    assert.ok(Number.isFinite(w[i][k]))
  }
  const units=games.map((g,i)=>[g.x,w[i].map(round)])
  return {width,metric,lambda,base:base.map(round),units}
}

// Distances, map geometry, visibility, budget, recruitment stats and goals.
// Include a context-independent prior as a control against overfitting.
const metrics=[
  [0,0,0,0,0,0,0, 1,1,1,1,1,1, 0,0,0,0,0,0],
  [.35,.12,.25,.45,.25,1,.35, 1,.5,1,.5,.5,.2, 1,2,2,.25,.1,2],
  [.1,.08,.1,.3,.2,1,.5, .25,.2,.2,.2,.2,.1, 1,2,2,1,.1,2],
  [.2,.25,.4,.3,.3,3,1, 0,0,0,0,0,0, 1,2,2,.4,.15,2],
  [0,0,0,0,0,0,0, 0,0,0,0,0,0, 1,2,2,0,0,2],
  Array(19).fill(0)
]
function evaluate(games,model){
  return games.map(g=>{
    const q=M.v12Values(g.x,model)
    return {...g,k:q.indexOf(Math.max(...q))}
  })
}
function report(pred){
  return {wins:pred.reduce((n,r)=>n+r.wins[r.k],0),
    meanReward:round(avg(pred.map(r=>r.returns[r.k]))),
    choices:pred[0].returns.map((_,k)=>pred.filter(r=>r.k===k).length)}
}
function optimize(label){
  const {games,sha256}=load(label),scores=[]
  for(const [index,metric] of metrics.entries()){
    for(const [width,lambda] of [[2,1],[5,3],[12,8]]){
      const pred=[]
      for(let f=0;f<6;f++){
        const held=g=>(g.i+Math.floor(g.i/6)*5)%6===f
        const params={metric,width,lambda}
        pred.push(...evaluate(games.filter(held),fit(games.filter(g=>!held(g)),params)))
      }
      assert.equal(pred.length,games.length)
      scores.push({index,width,lambda,...report(pred)})
    }
  }
  scores.sort((a,b)=>b.wins-a.wins||b.meanReward-a.meanReward||b.lambda-a.lambda)
  const best=scores[0]
  const model=fit(games,{...best,metric:metrics[best.index]})
  return {model,stats:{sha256,pairedOpenings:games.length,training:report(evaluate(games,model)),
    tuning:best,candidates:scores}}
}
const trained={},stats={}
for(const label of labels){
  const fit=optimize(label)
  trained[label]=fit.model
  stats[label]=fit.stats
  console.log(label,fit.stats.tuning,fit.stats.training)
}
const body=JSON.stringify(trained)
output(new URL('../games/mistvale/v12-league-weights.js',import.meta.url),
  '// Trained with scripts/train-mistvale-v12b.mjs\n;globalThis.MV.v12LeagueModel='+body+'\n')
output(new URL('fit.json',dir),JSON.stringify({trainerSHA256:sha(src(new URL(import.meta.url))),
  modelSHA256:sha(body),...stats},null,2)+'\n')
