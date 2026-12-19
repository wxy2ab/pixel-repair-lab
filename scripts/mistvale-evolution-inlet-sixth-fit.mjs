// Compare decision time while holding the choices and the fitting method
// fixed. Freeze both clocks before reading the held-out outcomes for scoring.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {version} from './mistvale-evolution-jobs.mjs'
import {sources} from './mistvale-evolution-toll-eval-control.mjs'
import {get,digest,save} from './mistvale-evolution-inlet-purse-data.mjs'
import {root,dataset,read} from './mistvale-evolution-inlet-sixth-data.mjs'
import {fit,choose,select,candidates,summary} from './mistvale-evolution-inlet-sixth-model.mjs'

const revision=version([...sources('mistvale-evolution-inlet-sixth-fit.mjs')])
const clocks=[5,6]
const route=(m,t)=>choose(m,t.frames[m.round].x)
export function split(rows){
  const parts={train:[],selection:[],hold:[]}
  for(const t of rows){
    assert.ok(t.index>=184&&t.index<=210)
    parts[t.index<=200?'train':t.index<=204?'selection':'hold'].push(t)
  }
  const seen=new Set()
  for(const part of Object.values(parts))for(const [i,ts] of Map.groupBy(part,t=>t.i)){
    assert.ok(!seen.has(i))
    seen.add(i)
    assert.deepEqual(ts.map(t=>t.seat),Array.from({length:ts[0].players},(_,k)=>k))
    assert.ok(ts.every(t=>t.index===ts[0].index))
  }
  return parts
}
export function train({train,selection}){
  const pools=clocks.map(round=>candidates.map(k=>fit(train,round,k)))
  const decisions=pools.map(models=>select(models,selection))
  // Primary comparison gives both clocks one common model family. Separate
  // choices are additional diagnostics, never used to revise this decision.
  const scores=candidates.map((kind,j)=>({kind,
    gain:decisions[0].scores[j].gain+decisions[1].scores[j].gain,
    taken:decisions[0].scores[j].taken+decisions[1].scores[j].taken}))
  const shared=scores.slice().sort((a,b)=>b.gain-a.gain||a.taken-b.taken)[0].kind
  const models=Object.fromEntries(clocks.map((r,j)=>[r,pools[j].find(t=>t.kind===shared)]))
  return {shared,scores,models,decisions,group:pools[0][0]}
}
export function report(rows,trained){
  const {models,decisions,group}=trained
  const paths={fifth:models[5],sixth:models[6],group,
    selected5:decisions[0].model,selected6:decisions[1].model}
  const moves=rows.map(t=>{
    const picks=Object.fromEntries(Object.entries(paths).map(([k,m])=>[k,route(m,t)]))
    return {index:t.index,i:t.i,seat:t.seat,players:t.players,picks,
      fifth:t.results[picks.fifth],sixth:t.results[picks.sixth]}
  })
  const compare=xs=>({n:xs.length,changed:xs.filter(t=>t.picks.fifth!==t.picks.sixth).length,
    gained:xs.filter(t=>!t.fifth.win&&t.sixth.win).length,
    dropped:xs.filter(t=>t.fifth.win&&!t.sixth.win).length,
    timeouts5:xs.filter(t=>t.fifth.timeout).length,timeouts6:xs.filter(t=>t.sixth.timeout).length})
  const gains=[...Map.groupBy(moves,t=>t.i)].map(([,ts])=>{
    const stats=compare(ts)
    return (stats.gained-stats.dropped)/ts.length
  })
  const stats={all:compare(moves),maps:gains.length,better:gains.filter(v=>v>0).length,
    worse:gains.filter(v=>v<0).length,mean:gains.reduce((n,v)=>n+v,0)/gains.length}
  const by=f=>Object.fromEntries([...Map.groupBy(moves,f)].map(([k,xs])=>[k,compare(xs)]))
  stats.players=by(t=>t.players)
  stats.switches=by(t=>t.picks.fifth+'/'+t.picks.sixth)
  const results={}
  for(const arm of ['base','late','relief','raid','needle'])results[arm]=summary(rows,()=>arm)
  for(const [key,m] of Object.entries(paths))results[key]=summary(rows,t=>route(m,t))
  return {results,stats,moves}
}
export function run(verify=false){
  const parts=split(read())
  assert.deepEqual(Object.values(parts).map(a=>a.length),[306,72,108])
  const trained=train(parts)
  const plan={revision,split:'search',source:digest(get(dataset,'summary')),train:[184,200],selection:[201,204],hold:[205,210],
    utility:'win - 0.25 timeout, weighted equally by map',candidates,model:digest(trained)}
  const key=digest(plan),out=join(root,'fits',key)
  save(out,'plan',plan,verify)
  save(out,'model',trained,verify)
  const hashes={}
  for(const [k,rows] of Object.entries(parts)){
    const r=report(rows,trained)
    save(out,k,r,verify)
    hashes[k]=digest(r)
    console.log(JSON.stringify({k,key,shared:trained.shared,stats:r.stats,all:Object.fromEntries(
      Object.entries(r.results).map(([k,v])=>[k,[v.all.win,v.all.timeout]]))}))
  }
  save(out,'summary',{key,hashes},verify)
  return {key,out,trained}
}
if(import.meta.main)run(process.argv.includes('--verify'))
