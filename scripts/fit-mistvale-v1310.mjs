// Learn two quantities per same-turn option: incremental payoff and
// downside on bad draws. Never reward a skill merely for being cast.
import assert from 'node:assert/strict'
import {rng} from './mistvale-v138-maps.mjs'
import {M} from './mistvale-v1310-runtime.mjs'
import {json,panel,write} from './mistvale-v1310-data.mjs'
import {sha,output} from './mistvale-parallel.mjs'
export const sum=(a,f)=>a.reduce((n,x)=>n+f(x),0)
export const mean=(a,f)=>sum(a,f)/Math.max(1,a.length)
export const round=n=>Math.round(n*10000)/10000
const clip=n=>Math.min(48,Math.max(-48,n))
const folds=4
export function label(r,base){
  const values=r.results.map((t,i)=>{
    const b=base.results[i]
    assert.equal(t.draw,b.draw)
    return clip(t.score-b.score)
  })
  const payoff=mean(values,v=>v),risk=mean(values,v=>Math.max(0,-v))
  const worst=Math.min(...values)
  const stopped=mean(r.results,t=>+(t.ended==='stop'))
  return {payoff,risk,worst,stopped,utility:payoff-.35*risk-10*stopped,
    better:values.filter(v=>v>0).length,lower:values.filter(v=>v<0).length}
}
export function groups(data){
  return data.flatMap(t=>t.groups.map(g=>{
    const [base,...actions]=g.rows
    const rows=actions.map(a=>{
      const x=a.x
      assert.ok(Object.values(x).every(Number.isFinite))
      const v=label(a,base)
      // Reduce noise with a small weight on exact exchange estimates.
      const local=Math.min(18,.62*x.gain+.18*x.value+6*x.kill-8*x.loss-
        .4*x.sp-.6*x.moves-.75*Math.max(0,x.riskChange))
      return {x,kind:a.kind,...v,local,value:.8*v.payoff+.2*local-10*v.stopped}
    })
    return {map:t.config.seed,school:!!t.role,rows}
  }))
}
function grow(data,epoch,fold,target){
  const random=rng(['single-turn',epoch,fold,target])
  const keys=Object.keys(data[0].rows[0].x)
  const n=Math.max(12,Math.ceil(data.length*.023))
  const maps=[...new Set(data.map(r=>r.map))]
  function tree(part,level,prior){
    const field=target==='risk'&&epoch>1?'repeatRisk':target
    const total=sum(part,r=>r[field]),len=part.length
    const estimate=(total+15*prior)/(len+15)
    if(level>=5||len<2*n)return round(estimate)
    let split,top=0
    for(let i=0;i<32;i++){
      const k=random.pick(keys),v=random.pick(part).x[k]
      let left=0,count=0
      for(const r of part)if(r.x[k]<=v){count++;left+=r[field]}
      if(count<n||len-count<n)continue
      const gain=(left-total*count/len)**2*len/(count*(len-count))
      if(gain>top){top=gain;split=[k,v]}
    }
    if(!split)return round(estimate)
    const [k,v]=split,L=[],R=[]
    for(const r of part)(r.x[k]<=v?L:R).push(r)
    return [k,v,tree(L,level+1,estimate),tree(R,level+1,estimate)]
  }
  return Array.from({length:64},()=>{
    const chosen=new Set(maps.filter(()=>random.u()<.84))
    return tree(data.filter(g=>chosen.has(g.map)).flatMap(g=>g.rows),0,0)
  })
}
function actor(data,epoch,fold){
  return {value:grow(data,epoch,fold,'value'),risk:grow(data,epoch,fold,'risk')}
}
export function grade(data,pick){
  const selected=[],totals=new Map()
  for(const g of data){
    const r=pick(g)
    if(r)selected.push(r)
    totals.set(g.map,(totals.get(g.map)??0)+(r?.utility??0))
  }
  const perTurn=k=>round(sum(selected,r=>r[k])/data.length)
  const values=[...totals.values()],v=mean(values,x=>x)
  const error=Math.sqrt(mean(values,x=>(x-v)**2)/Math.max(1,values.length-1))
  return {states:data.length,chosen:selected.length,mean:perTurn('payoff'),downside:perTurn('risk'),
    worst:perTurn('worst'),utility:perTurn('utility'),perMap:round(v),error:round(error),score:round(v-.65*error),
    stableWins:selected.filter(r=>r.better>=3).length,stableLosses:selected.filter(r=>r.lower>=3).length}
}
export function fit(epoch,a){
  const data=groups(a)
  assert.equal(new Set(a.map(t=>t.config.seed)).size,a.length)
  // In busy positions action order rotates the rolls of unrelated units.
  // Regularize the second pass with the local exchange and learn to
  // distinguish repeated losses from a single unlucky hit.
  if(epoch>1)for(const g of data)for(const r of g.rows){
    r.value=.63*r.payoff+.37*r.local-10*r.stopped
    r.repeatRisk=r.risk*(.3+.7*r.lower/4)
  }
  for(let i=0;i<folds;i++){
    const w=actor(data.filter(g=>g.map%folds!==i),epoch,i)
    for(const g of data)if(g.map%folds===i)for(const r of g.rows){
      r.predicted=M.v138Value(r.x,w.value)
      r.downside=M.v138Value(r.x,w.risk)
    }
  }
  const regular=data.filter(g=>!g.school)
  const before=grade(regular,g=>g.rows[M.v1310Pick(g.rows,null)])
  const candidates=[]
  const penalties=epoch===1?[.2,.35,.55,.8]:[.1,.2,.35,.55]
  for(const penalty of penalties)for(const margin of [0,.75,1.5,2.5,4]){
    candidates.push({penalty,margin,...grade(regular,g=>{
      let best,high=margin
      for(const r of g.rows){
        const q=r.predicted-penalty*r.downside
        if(q>high){best=r;high=q}
      }
      return best
    })})
  }
  // Abstaining on every difficult turn artificially drives total downside
  // to zero. Compare thresholds that still handle a majority of the turns.
  const enough=candidates.filter(t=>t.chosen>=regular.length*(epoch===1 ? .2 : .55))
  const best=(enough.length?enough:candidates).reduce((a,b)=>b.score>a.score?b:a)
  const byKind={}
  for(const r of data.flatMap(g=>g.rows))byKind[r.kind]=(byKind[r.kind]??0)+1
  const weights={epoch,penalty:best.penalty,margin:best.margin,...actor(data,epoch,'all')}
  return {maps:a.length,states:data.length,regular:regular.length,byKind,folds,before,best,candidates,weights}
}
if(import.meta.main){
  const epoch=+process.argv[2],ids=['school',...Array.from({length:epoch},(_,i)=>'train/'+(i+1))]
  const {weights,...stats}=fit(epoch,ids.flatMap(panel))
  const text='// Generated by scripts/fit-mistvale-v1310.mjs\n;globalThis.MV.v1310Weights='+JSON.stringify(weights)+'\n'
  write('fit/'+epoch,{inputs:ids.map(k=>json(k).sha),...stats,sha:sha(text),bytes:Buffer.byteLength(text),weights})
  console.log(stats.before,stats.best,stats.byKind)
  if(process.argv.includes('--publish'))output(new URL('../games/mistvale/v1310-weights.js',import.meta.url),text)
}
