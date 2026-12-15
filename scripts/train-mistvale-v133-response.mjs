// Fit one regularized logistic model. Player identity is used only for reports.
import assert from 'node:assert/strict'
import {M} from './mistvale-v131-runtime.mjs'
import {sha,src,output} from './mistvale-parallel.mjs'
await import('../games/mistvale/v133-response.js')

const dir=new URL('../training/mistvale/q-v133/response/',import.meta.url)
const path=k=>new URL(k,dir)
const source=k=>new URL('../games/mistvale/v133-response'+k+'.js',import.meta.url)
const d=M.distance,rank=u=>u.rank
const round=(x,p=6)=>Number(x.toFixed(p))
export function responseLabel(foe,goal,[id,target,x,y,z]){
  assert.equal(foe.id,id)
  if(target)return target===goal.id?'direct':'retarget'
  if(x===foe.x&&y===foe.y&&z===foe.z)return 'hold'
  return d({x,y,z},goal)<d(foe,goal)?'advance':'reroute'
}

function examples(games){
  const out=[]
  // Use the archived victory rule without reconstructing a map from the seed.
  const original=M.scenarioMap
  M.scenarioMap=s=>s.board
  try{
    for(const {config,players,turns} of games){
      const {sides,fog,victory,mode}=config
      const board={rules:{victory}}
      for(const t of turns){
        const units=t.units.map(([id,side,x,y,z,type,hp,max,mp,reach])=>
          ({id,side,x,y,z,type,hp,rank:{hp:max,mp,reach}}))
        const s={board,units,round:t.round,gold:Array(sides),fog:fog!=='off'}
        const own=units.filter(u=>!u.side),byId=new Map(units.map(u=>[u.id,u]))
        for(const reply of t.replies){
          const foe=byId.get(reply[0]),{mp,reach}=rank(foe)
          const player=reply[5]?'remnant':players[(foe.side+t.seat)%sides]
          // Same primary hypothesis and tie order as v132Routes. The next
          // candidate trains queries limited to a proposed formation.
          let first,second,best=Infinity,next=Infinity
          for(const u of own){
            const gap=d(foe,u)-reach
            const cost=gap-(u.type==='leader'?2:0)-(gap<=0?3:0)
            if(cost<best){second=first;next=best;first=u;best=cost}
            else if(cost<next){second=u;next=cost}
          }
          for(const goal of [first,second]){
            if(!goal)continue
            const gap=d(foe,goal)-reach,alternate=goal!==first
            // v132Routes searches at most two turns. A primary hypothesis
            // outside the horizon is still kept for extrapolation diagnostics.
            if(alternate&&gap>2*mp)continue
            const x=M.v133ResponseFeatures(s,foe,goal,rank)
            assert.ok(x.every(Number.isFinite))
            const label=responseLabel(foe,goal,reply)
            const y=+(label!=='direct'&&label!=='advance')
            const band=gap<=0?'inRange':gap<=mp?'oneTurn':gap<=2*mp?'twoTurns':'far'
            out.push({x,label,y,alternate,band,player,sides,fog,mode,victory})
          }
        }
      }
    }
  }finally{M.scenarioMap=original}
  return out
}

function fit(data,lambda){
  const n=data[0].x.length
  const w=Array(n).fill(0)
  // Newton updates. Equal contribution per observed enemy, shrink slopes
  // but leave the intercept free. Secondary targets are downweighted.
  for(let step=0;step<12;step++){
    const h=w.map((v,i)=>{
      const a=new Float64Array(n+1)
      if(i){a[i]=lambda;a[n]=-lambda*v}
      return a
    })
    for(const {x,y,alternate,band} of data){
      const p=M.v133ResponseProbability(x,w)
      const weight=alternate?.35:band==='far'?.15:1
      const grad=weight*(y-p),curvature=weight*p*(1-p)
      for(let i=0;i<n;i++){
        if(!x[i])continue
        const row=h[i],factor=x[i]*curvature
        row[n]+=x[i]*grad
        for(let j=0;j<=i;j++)row[j]+=x[j]*factor
      }
    }
    for(let i=0;i<n;i++)for(let j=0;j<i;j++)h[j][i]=h[i][j]
    for(let i=0;i<n;i++){
      const pivot=h[i][i]
      assert.ok(pivot>0)
      for(let j=i;j<=n;j++)h[i][j]/=pivot
      for(let k=0;k<n;k++)if(i!==k){
        const factor=h[k][i]
        for(let j=i;j<=n;j++)h[k][j]-=h[i][j]*factor
      }
    }
    for(let i=0;i<n;i++)w[i]+=h[i][n]
    if(h.every(r=>Math.abs(r[n])<1e-7))break
  }
  return w.map(v=>round(v,9))
}
const mean=(xs,f)=>xs.reduce((a,t)=>a+f(t),0)/xs.length
function summarize(rows,baseline){
  function metrics(p){
    return {brier:round(mean(rows,t=>(p(t)-t.y)**2)),
      logLoss:round(mean(rows,t=>-Math.log(t.y?p(t):1-p(t))))}
  }
  return {n:rows.length,actual:round(mean(rows,t=>t.y)),predicted:round(mean(rows,t=>t.p)),
    model:metrics(t=>t.p),constant:metrics(()=>baseline)}
}
function report(data,baseline){
  const group=key=>Object.fromEntries(Object.entries(Object.groupBy(data,key))
    .map(([k,rows])=>[k,summarize(rows,baseline)]))
  return {all:summarize(data,baseline),
    labels:Object.fromEntries(Object.entries(Object.groupBy(data,t=>t.label)).map(([k,v])=>[k,v.length])),
    sides:group(t=>t.sides),fog:group(t=>t.fog),player:group(t=>t.player),
    band:group(t=>t.band),objective:group(t=>t.mode+'/'+t.victory),
    calibration:group(t=>Math.floor(t.p*10))}
}

function main(){
  const seeds=new Set(),terrain=new Set(),metadata={}
  function load(split,start){
    const raw=src(path(split+'.jsonl')),games=raw.trim().split('\n').map(JSON.parse)
    for(const g of games){
      assert.ok(g.config.seed>=start&&g.config.seed<start+5000000)
      assert.ok(!seeds.has(g.config.seed)&&!terrain.has(g.terrain))
      seeds.add(g.config.seed)
      terrain.add(g.terrain)
    }
    const result=examples(games)
    metadata[split]={maps:games.length,sha:sha(raw),observations:result.filter(t=>!t.alternate).length,
      alternate:result.filter(t=>t.alternate).length}
    return result
  }
  const training=load('train',920000000)
  const lambda=6,weights=fit(training,lambda)
  const baseline=mean(training.filter(t=>!t.alternate),t=>t.y)
  const js='// Generated by scripts/train-mistvale-v133-response.mjs\n;globalThis.MV.v133ResponseWeights=Object.freeze('+JSON.stringify(weights)+')\n'
  const validation=load('validation',925000000)
  for(const row of validation)row.p=M.v133ResponseProbability(row.x,weights)
  const primary=validation.filter(t=>!t.alternate),within=primary.filter(t=>t.band!=='far')
  const metrics={...metadata,lambda,weights,features:sha(src(source(''))),model:sha(js),baseline,
    primary:report(primary,baseline),withinTwoTurns:report(within,baseline),
    alternate:report(validation.filter(t=>t.alternate),baseline)}
  output(source('-weights'),js)
  output(path('metrics.json'),JSON.stringify(metrics,null,2)+'\n')
  console.log(metadata,{baseline},metrics.primary.all,metrics.withinTwoTurns.all,metrics.alternate.all)
}
if(import.meta.main)main()
