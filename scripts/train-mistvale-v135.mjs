// Matched action value regression. All rotations of a board are kept
// together. Neither the board identity nor the rival is a policy input.
import assert from 'node:assert/strict'
import {path,read,schedule,policyDigest,opponent} from './arena-mistvale-v135.mjs'
import {sha,src,output} from './mistvale-parallel.mjs'
const win=t=>t.result.winner===t.seat
const timeout=t=>t.result.reason==='timeout'
const total=(a,f)=>a.reduce((s,t)=>s+Number(f(t)),0)
const round=x=>Number(x.toFixed(6))
const catalogue={
  league:['v134','raid','push','both','supply','economy','net','relay','swift','plate','screen','crystal'],
  check:['raid','push','both','relay','swift','plate','crystal'],
  dev:['raid','both','plate']
}
const shortlist=['raid','both','plate']
export function utility(t){
  const {result:r,seat}=t
  if(win(t))return 1+.03*Math.max(0,1-r.rounds/66)
  if(!timeout(t)||r.outAt[seat]!=null)return 0
  return .09+.12*r.hp[seat]/Math.max(1,total(r.hp,x=>x))
}
export function stratum(c){
  return c.sides===2?'duel':c.townLimits?.actions===1?'one':c.townLimits?.actions?'several':'open'
}
function collect(){
  const all=[],files={},totals={}
  const old='../q-v134/league/extension'
  files[old]=sha(src(path(old+'.jsonl')))
  const extension=read(old)
  for(const [split,arms] of Object.entries(catalogue)){
    const jobs=schedule(split),data={},table=totals[split]={}
    if(split!=='league')data.v134=extension.filter(t=>t.group===split&&t.mode==='ember')
    for(const a of arms){
      const k=split+'/'+a
      const meta=JSON.parse(src(path(k+'.json')))
      assert.equal(meta.digest,policyDigest(a),k)
      assert.equal(meta.rival,opponent(split))
      assert.equal(meta.key,k)
      files[k]=sha(src(path(k+'.jsonl')))
      assert.equal(files[k],meta.sha)
      assert.equal(meta.games,jobs.length)
      data[a]=read(k)
    }
    for(const [a,group] of Object.entries(data)){
      assert.equal(group.length,jobs.length)
      const ref=data.v134
      for(const [i,t] of group.entries()){
        assert.deepEqual({i:t.i,config:t.config,seat:t.seat},jobs[i])
        for(const k of ['terrainHash','openingHash'])assert.equal(t[k],ref[i][k])
      }
      table[a]={games:group.length,wins:total(group,win),timeouts:total(group,timeout),
        rescued:group.filter((t,i)=>win(t)&&timeout(ref[i])).length,gain:total(group,win)-total(ref,win)}
      if(arms.includes(a)){
        const meta=JSON.parse(src(path(split+'/'+a+'.json')))
        assert.equal(meta.wins,table[a].wins)
        assert.equal(meta.timeouts,table[a].timeouts)
        assert.equal(meta.maps,new Set(group.map(t=>t.terrainHash)).size)
        assert.equal(meta.changed,group.filter(t=>Object.keys(t.actions).length>0).length)
      }
    }
    for(const [i,{config:c}] of jobs.entries()){
      const fold=Number.parseInt(sha(String(c.seed)).slice(0,6),16)%6
      const games=Object.fromEntries(['v134',...shortlist].map(a=>[a,data[a][i]]))
      all.push({games,split,fold,cell:stratum(c)})
    }
  }
  return {all,files,totals}
}
// Pool effects across the two matchups, with half as much weight on the
// transfer curriculum. Shrink small subgroups toward the broader estimate.
// Within a board, the mean paired residual is the unit of uncertainty.
function estimate(data,arm,family){
  const samples=data.map(x=>({t:x.games[arm],b:x.games.v134,w:x.split==='dev'?.5:1}))
  const mass=total(samples,t=>t.w)
  const mean=total(samples,x=>x.w*(utility(x.t)-utility(x.b)))/mass
  const boards=Object.values(Object.groupBy(samples,x=>x.t.config.seed))
  const noise=Math.sqrt(total(boards,b=>total(b,x=>x.w*(utility(x.t)-utility(x.b)-mean))**2))/mass
  const prior=family?.mean??0
  const advantage=(mass*mean+35*prior)/(mass+35)
  const value=advantage-.45*noise
  return {games:samples.length,maps:boards.length,wins:total(samples,x=>win(x.t)),
    timeouts:total(samples,x=>timeout(x.t)),mean:round(mean),advantage:round(advantage),
    stderr:round(noise),value:round(value)}
}
export function fit(samples){
  const weights={}
  for(const k of ['duel','one','several','open']){
    const subset=samples.filter(t=>t.cell===k)
    const pool=samples.filter(t=>(k==='duel')===(t.cell==='duel'))
    const values={v134:0},scores={}
    for(const arm of shortlist){
      const e=estimate(subset,arm,k==='duel'?null:estimate(pool,arm))
      scores[arm]=e
      values[arm]=e.value
    }
    // Within a single percentage point, prefer finishing on time when
    // the number of actual victories is at least as high. Dropping a win
    // in exchange for a faster loss can never earn the tie-break.
    const top=Math.max(...Object.values(values))
    if(top>0){
      const leader=shortlist.find(a=>values[a]===top)
      const eligible=shortlist.filter(a=>values[a]>0&&top-values[a]<=.01&&
        scores[a].wins>=scores[leader].wins)
      const best=eligible.sort((a,b)=>scores[a].timeouts-scores[b].timeouts||values[b]-values[a])[0]
      if(best!==leader)values[best]=round(top+.000001)
    }
    weights[k]={scores,values}
  }
  return weights
}
const choose=(model,k)=>Object.entries(model[k].values).sort((a,b)=>b[1]-a[1])[0][0]
function describe(samples,models){
  const result={}
  for(const split of ['all',...Object.keys(catalogue),'duel','one','several','open']){
    const rows=samples.filter(t=>split==='all'||t.split===split||t.cell===split)
    const picks=rows.map(t=>t.games[choose(models[t.fold],t.cell)])
    const base=rows.map(t=>t.games.v134)
    result[split]={n:rows.length,before:total(base,win),wins:total(picks,win),
      priorTimeouts:total(base,timeout),timeouts:total(picks,timeout)}
  }
  return result
}
if(import.meta.main){
  const {all,files,totals}=collect()
  const folds=Array.from({length:6},(_,i)=>fit(all.filter(t=>t.fold!==i)))
  const model=fit(all)
  const values=Object.fromEntries(Object.entries(model).map(([k,t])=>[k,t.values]))
  const policy=Object.fromEntries(Object.keys(values).map(k=>[k,choose(model,k)]))
  const data={files,totals,shortlist,model,policy,folds,
    crossFit:describe(all,folds),inSample:describe(all,folds.map(()=>model))}
  output(path('league/fit.json'),JSON.stringify(data,null,2)+'\n')
  output(new URL('../games/mistvale/v135-weights.js',import.meta.url),
    '// Generated by scripts/train-mistvale-v135.mjs\n;globalThis.MV.v135Weights=Object.freeze('+JSON.stringify(values)+')\n')
  console.log(JSON.stringify({policy,crossFit:data.crossFit,inSample:data.inSample}))
}
