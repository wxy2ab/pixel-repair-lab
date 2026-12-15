// Full-match policy selection. Estimate differences between strategies on
// one board so a favorable starting corner cannot count as a learned effect.
// All alternatives on the same board are held out together in model selection.
import {M,dir} from './mistvale-v131-runtime.mjs'
import {output,sha,src} from './mistvale-parallel.mjs'
import assert from 'node:assert/strict'
const key=name=>new URL('league/'+name,dir)
const groups=[],used=new Set(),input=[]
const ids=process.argv.slice(2,-1).map(Number)
assert.ok(ids.length>0&&ids.every(Number.isInteger))
for(const id of ids){
  const text=src(key(id+'.jsonl')),meta=JSON.parse(src(key(id+'.json')))
  assert.equal(sha(text),meta.sha)
  input.push(meta)
  const matches=text.trim().split('\n').map(JSON.parse)
  const cases=Object.values(Object.groupBy(matches,g=>g.config.seed))
  assert.equal(cases.length,Number(meta.n))
  for(const data of cases){
    const {seat,config,terrainHash}=data[0]
    assert.ok(config.seed>=560000000&&config.seed<640000000&&!used.has(terrainHash))
    used.add(terrainHash)
    assert.deepEqual(data.map(g=>g.arm),meta.strategies.split(','))
    const rewards={},wins={}
    const x=M.v131Inputs({...config,race:config.races[seat]})
    for(const g of data){
      assert.deepEqual(g.config,config)
      assert.equal(g.seat,seat)
      assert.equal(g.terrainHash,terrainHash)
      const r=g.result
      assert.ok(r.reason!=='playing')
      const won=Number(r.winner===seat)
      wins[g.arm]=won
      rewards[g.arm]=won*(1+.035*Math.min(1,r.hp[seat]/500)+.025*Math.max(0,1-r.rounds/45))+
        (r.winner===null&&r.outAt[seat]===null?.09:0)
    }
    const duel=meta.preset==='duel'
    if(duel)assert.ok(x[0]==='2'&&x[1]==='war'&&x[4]==='leaders'&&x[6]!=='free')
    groups.push({id,duel,x,wins,rewards,fold:parseInt(sha(String(config.seed)).slice(0,6),16)%6})
  }
}
// Ridge regression on matched contrasts. Each board contributes a total
// of one unit of weight per arm regardless of the size of its search set.
const round=n=>Math.round(n*1e6)/1e6
const profiles=[
  [],[0,4,6],[0,4,6,7],[0,1,4,6,7,9,10],[0,1,2,3,4,5,6,7,8,9,10]
]
function fit(rows,arms,settings){
  const {profile,lambda}=settings,selected=profiles[profile]
  const d=arms.length,variables=[],indices=Array.from({length:11},()=>({}))
  const register=()=>{const n=variables.length;for(let i=0;i<d;i++)variables.push(n+i);return n}
  register()
  const data=[]
  for(const g of rows){
    const points=[0]
    for(const i of selected)points.push(indices[i][g.x[i]]??=register())
    const options=arms.map((a,j)=>({j,value:g.rewards[a]})).filter(t=>t.value!==undefined)
    if(options.length<2)continue
    for(const a of options)for(const b of options)if(a.j<b.j)
      data.push({points,lo:a.j,hi:b.j,w:1/(options.length-1),y:a.value-b.value})
  }
  const n=variables.length,w=new Float64Array(n),target=new Float64Array(n)
  const matrix=variables.map(()=>new Float64Array(n))
  for(const {points,lo,hi,w,y} of data)for(const p of points){
    const a=p+lo,b=p+hi
    target[a]+=w*y;target[b]-=w*y
    for(const q of points){
      matrix[a][q+lo]+=w;matrix[a][q+hi]-=w
      matrix[b][q+lo]-=w;matrix[b][q+hi]+=w
    }
  }
  for(let i=0;i<n;i++)matrix[i][i]+=i<d?8:lambda
  // Cholesky factorization and two triangular solves.
  for(let i=0;i<n;i++){
    for(let j=0;j<=i;j++){
      let v=matrix[i][j]
      for(let k=0;k<j;k++)v-=matrix[i][k]*matrix[j][k]
      matrix[i][j]=i===j?Math.sqrt(v):v/matrix[j][j]
    }
    let t=target[i]
    for(let j=0;j<i;j++)t-=matrix[i][j]*w[j]
    w[i]=t/matrix[i][i]
  }
  for(let i=n-1;i>=0;i--){
    let t=w[i]
    for(let j=i+1;j<n;j++)t-=matrix[j][i]*w[j]
    w[i]=t/matrix[i][i]
  }
  assert.ok(w.every(Number.isFinite))
  const take=n=>Array.from(w.slice(n,n+d),round)
  const cells=indices.map(k=>Object.fromEntries(Object.entries(k).map(([name,id])=>[name,take(id)])))
  // A global trend can hide a local regression. Compare on the same
  // physical seat, counting changes of winner rather than raw win rates.
  const guard={}
  if(settings.guard){
    const slices=Object.groupBy(rows,g=>g.x[0]+'/'+g.x[6])
    for(const [key,slice] of Object.entries(slices)){
      for(const a of arms.slice(1)){
        const matched=slice.filter(t=>a in t.wins)
        if(matched.length<20)continue
        const changed=matched.map(t=>t.wins[a]-t.wins.prior).filter(v=>v)
        const net=changed.reduce((n,v)=>n+v,0)
        if(net < -1.28*Math.sqrt(changed.length))(guard[key]??=[]).push(a)
      }
    }
  }
  return {arms,bias:take(0),cells,guard}
}
function train(name,arms){
  const data=groups.filter(g=>name==='duel'?g.duel:
    !g.duel&&g.x[6]!=='free'&&(name==='coast')===(+g.x[7]>=4))
  const options=[{profile:0,lambda:100}]
  for(let p=1;p<profiles.length;p++)for(const l of [80,32,12])options.push({profile:p,lambda:l})
  const complete=data.filter(g=>arms.every(a=>Object.hasOwn(g.wins,a)))
  assert.ok(complete.length>=24)
  const evaluate=params=>{
    let score=0,wins=0
    const selections={}
    for(let fold=0;fold<6;fold++){
      const rows=data.filter(g=>g.fold!==fold)
      const model=fit(rows,arms,params)
      for(const g of complete)if(g.fold===fold){
        const choice=M.v131Pick(g.x,{[name]:model})
        selections[choice]=(selections[choice]??0)+1
        score+=g.rewards[choice]
        wins+=g.wins[choice]
      }
    }
    return {...params,score:round(score),wins,selections}
  }
  const reports=options.map(evaluate)
  const single=Object.fromEntries(arms.map(a=>[a,complete.reduce((n,g)=>n+g.wins[a],0)]))
  // Prefer the simpler profile if its held-out score trails by less than
  // one game. Keep V13.0 if no model beats it on matched validation seats.
  let best=reports[0]
  for(const r of reports)if(r.score>best.score+1)best=r
  const protectedFit=evaluate({profile:best.profile,lambda:best.lambda,guard:true})
  reports.push(protectedFit)
  if(protectedFit.wins>=best.wins)best=protectedFit
  const model=best.wins>single.prior?fit(data,arms,best):null
  const diagnostics={arms,boards:data.length,complete:complete.length,single,reports,best,enabled:!!model}
  console.log(name,diagnostics.boards,diagnostics.complete,single,best)
  return {model,diagnostics}
}
const land=train('land',['prior','c5','e0','a2'])
const coast=train('coast',['prior','e0','a2','x0','x1','x2','x3'])
const model={land:land.model,coast:coast.model}
const duel=groups.some(t=>t.duel)?train('duel',['prior','a2','x3','d0','d1','p0','p1']):null
if(duel)model.duel=duel.model
const code='// Generated by scripts/train-mistvale-v131.mjs\n;globalThis.MV.v131Weights='+JSON.stringify(model)+'\n'
const metrics={input,maps:groups.length,games:groups.reduce((n,g)=>n+Object.keys(g.wins).length,0),sha:sha(code),
  land:land.diagnostics,coast:coast.diagnostics}
if(duel)metrics.duel=duel.diagnostics
output(key('fit.json'),JSON.stringify(metrics,null,2)+'\n')
output(new URL('../games/mistvale/v131-weights.js',import.meta.url),code)
