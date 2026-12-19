import assert from 'node:assert/strict'
import {opening,draft,dot,chooseOpen,chooseDraft} from './mistvale-evolution-inlet-pivot-policy.mjs'

export const alternatives=['guild','line','caravan','foundry']
const value=y=>Number(y.win)-.15*Number(y.timeout)
const improve=(b,y)=>y.win&&(!b.win||y.rounds<=b.rounds&&y.losses<=b.losses&&
  (y.rounds<b.rounds||y.losses<b.losses))
const fixed=x=>Number(x.toFixed(7))
const total=(a,f)=>a.reduce((n,t)=>n+f(t),0)

// Solve the weighted normal equations once for several paired targets.
// The same map weight is shared over all seats, including untouched seats.
export function ridge(rows,lambda,labels){
  assert.ok(rows.length&&lambda>0)
  const n=rows[0].v.length,m=labels(rows[0]).length
  const a=Array.from({length:n},()=>new Float64Array(n+m))
  for(const r of rows){
    const {v,w}=r,y=labels(r)
    for(let j=0;j<n;j++){
      if(!v[j])continue
      const u=a[j],factor=w*v[j]
      for(let i=0;i<=j;i++)u[i]+=factor*v[i]
      for(let i=0;i<m;i++)u[n+i]+=factor*y[i]
    }
  }
  for(let j=0;j<n;j++){
    const u=a[j]
    u[j]+=j?lambda:1
    for(let i=0;i<=j;i++){
      let sum=u[i]
      for(let k=0;k<i;k++)sum-=u[k]*a[i][k]
      u[i]=i===j?Math.sqrt(sum):sum/a[i][i]
    }
    for(let i=n;i<n+m;i++){
      for(let k=0;k<j;k++)u[i]-=u[k]*a[k][i]
      u[i]/=u[j]
    }
  }
  return Array.from({length:m},(_,idx)=>{
    const x=new Float64Array(n)
    for(let j=n-1;j>=0;j--){
      let sum=a[j][n+idx]
      for(let i=j+1;i<n;i++)sum-=a[i][j]*x[i]
      x[j]=sum/a[j][j]
    }
    assert.ok(x.every(Number.isFinite))
    return Array.from(x,fixed)
  })
}

export function validate(rows){
  const terrain=new Set()
  for(const [i,ts] of Map.groupBy(rows,t=>t.i)){
    const first=ts[0]
    assert.ok(!terrain.has(first.terrain)&&first.terrain&&Number.isSafeInteger(i))
    terrain.add(first.terrain)
    assert.equal(ts.length,first.invest.players)
    for(const [seat,t] of ts.entries()){
      assert.deepEqual([t.seat,t.index,t.terrain,t.invest.players,t.results.base.hash,t.rule],
        [seat,first.index,first.terrain,ts.length,first.results.base.hash,first.rule])
      for(const k of ['base',...alternatives]){
        const y=t.results[k]
        assert.equal(y.win,y.winner===seat)
        assert.ok(y.hash.length===64&&y.actions>0)
        if(!t.enlist&&['guild','line'].includes(k))assert.deepEqual(y,t.results.base)
      }
    }
  }
  return rows
}
function sample(rows,scope,prior){
  const out=[]
  for(const t of rows){
    if(!t.enlist&&scope==='draft')continue
    const a=prior?.get(t)??'base'
    const v=scope==='draft'?draft(t.rule,t.race,t.invest,t.enlist):opening(t.rule,t.race,t.invest)
    out.push({v,w:3/t.invest.players,base:t.results[a],results:t.results})
  }
  return out
}
function head(rows,labels,mode,lambda){
  const y=t=>labels.map(a=>value(t.results[a])-value(t.base))
  const [chance,...delta]=ridge(rows,lambda,t=>[Number(t.base.win),...y(t)])
  const arms=Object.fromEntries(labels.map((a,i)=>[a,{delta:delta[i]}]))
  if(mode==='paired')return {arms}
  for(const key of ['miss','keep']){
    const ts=rows.filter(t=>t.base.win===(key==='keep'))
    const fit=ts.length<12?delta:ridge(ts,lambda,y)
    labels.forEach((a,i)=>arms[a][key]=fit[i])
  }
  return {chance,arms}
}
export const margin=.025
// Train the first decision against what a later, out-of-map policy
// would actually do, never against the best observed fifth-turn result.
export function models(rows){
  validate(rows)
  const families={},draftRows=sample(rows,'draft')
  const blocks=Array.from(Map.groupBy(rows,t=>t.i).values())
  const fold=new Map(blocks.map((ms,i)=>[ms[0].i,i%4]))
  for(const mode of ['paired','conditional']){
    const late=rs=>head(rs,['guild','line'],mode,170)
    const d=late(draftRows)
    const prior=new Map()
    for(let j=0;j<4;j++){
      const train=rows.filter(t=>fold.get(t.i)!==j)
      const model={draft:late(sample(train,'draft')),margin}
      for(const t of rows)if(fold.get(t.i)===j)
        prior.set(t,chooseDraft(model,t.rule,t.race,t.invest,t.enlist))
    }
    assert.equal(prior.size,rows.length)
    const open=head(sample(rows,'open',prior),['caravan','foundry'],mode,140)
    families[mode]={draft:d,open,margin}
    families[mode+'Late']={draft:d,open:null,margin}
  }
  return families
}
export function decision(model,t){
  const arm=chooseOpen(model,t.rule,t.race,t.invest)
  return arm==='base'?chooseDraft(model,t.rule,t.race,t.invest,t.enlist):arm
}
// The searcher is allowed to know the ORIGINAL outcome and both public
// snapshots from a completed baseline replay. This code is never shipped.
function replayVector(t){
  return t.enlist?draft(t.rule,t.race,t.invest,t.enlist):null
}
export function searchModel(rows){
  const samples=sample(rows,'draft')
  const result={}
  for(const key of ['miss','keep']){
    const group=samples.filter(t=>t.base.win===(key==='keep'))
    const y=({base,results})=>alternatives.map(k=>Number(improve(base,results[k]))-
      .08*Number(results[k].timeout)-.1*Number(results[k].hash===base.hash))
    result[key]=ridge(group,190,y)
  }
  return result
}
export function retry(model,t){
  const x=replayVector(t)
  if(!x)return 'caravan'
  const scores=model[t.results.base.win?'keep':'miss'].map(w=>dot(w,x))
  return alternatives[scores.indexOf(Math.max(...scores))]
}
function rates(rows,choice,offline){
  const r={wins:0,gain:0,lost:0,improved:0,timeout:0,same:0,commands:0,arms:{}}
  const mapDelta=new Map()
  for(const t of rows){
    const a=choice(t),b=t.results.base,y=t.results[a]
    const win=offline?(b.win||y.win):y.win
    const timeout=offline?(b.timeout&&y.timeout):y.timeout
    r.arms[a]=(r.arms[a]??0)+1
    r.wins+=Number(win)
    r.gain+=Number(!b.win&&win)
    r.lost+=Number(b.win&&!win)
    r.improved+=Number(b.win&&improve(b,y))
    r.timeout+=Number(timeout)
    r.same+=Number(b.hash===y.hash)
    r.commands+=y.actions+(offline?b.actions:0)
    const diff=Number(win)-.15*Number(timeout)-value(b)
    mapDelta.set(t.i,(mapDelta.get(t.i)??0)+diff*3/t.invest.players)
  }
  const delta=[...mapDelta.values()]
  r.net=fixed(total(delta,n=>n))
  r.noise=fixed(Math.sqrt(total(delta,n=>n*n)))
  return r
}
export function test(rows,policies,search){
  validate(rows)
  const report={maps:new Set(rows.map(t=>t.i)).size,seats:rows.length,live:{},offline:{}}
  for(const a of ['base',...alternatives])report.live[a]=rates(rows,()=>a,false)
  for(const a of alternatives)report.offline[a]=rates(rows,()=>a,true)
  if(rows.every(t=>t.grid))report.live.grid=rates(rows,t=>t.grid,false)
  for(const [k,model] of Object.entries(policies))report.live[k]=rates(rows,t=>decision(model,t),false)
  report.offline.learned=rates(rows,t=>retry(search,t),true)
  return report
}
export function pick(evaluation){
  const keys=['paired','conditional','pairedLate','conditionalLate']
  const merit=k=>evaluation.live[k].net-.5*evaluation.live[k].noise
  return keys.sort((a,b)=>merit(b)-merit(a))[0]
}
