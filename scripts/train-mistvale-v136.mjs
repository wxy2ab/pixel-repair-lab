// Fitted terminal advantages over the frozen controller. Every intervention
// is compared with the actual parent continuation, including failed edits.
// Keep all seats, time steps and siblings of a map in the same fold.
import assert from 'node:assert/strict'
import {M} from './mistvale-v136-trials.mjs'
import {utility} from './search-mistvale-v136.mjs'
import {read,json,write,lines,path,schedule,won,timeout,digest} from './arena-mistvale-v136.mjs'
import {sha,src,output} from './mistvale-parallel.mjs'
const policyFile=new URL('../games/mistvale/v136-policy.js',import.meta.url)
await import(policyFile)
const round=x=>Math.round(x*1e7)/1e7
const sum=(data,f)=>data.reduce((a,t)=>a+f(t),0)
const fold=t=>parseInt(sha(String(t.config.seed)).slice(0,6),16)%6
const inputs=M.v136Inputs
// Regularized least squares. Large penalties on slopes pull a noisy subset
// towards its mean effect; the intercept is weakly regularized towards zero.
function ridge(samples,lambda,y){
  const n=samples[0].x.length
  const matrix=Array.from({length:n},(_,i)=>{
    const row=new Float64Array(n+1)
    row[i]=i?lambda:lambda/16
    return row
  })
  for(const t of samples){
    const v=t.x
    assert.equal(v.length,n)
    const target=y(t)
    for(let i=0;i<n;i++){
      const row=matrix[i],w=v[i]*t.weight
      for(let j=0;j<n;j++)row[j]+=v[j]*w
      row[n]+=target*w
    }
  }
  for(let i=0;i<n;i++){
    const row=matrix[i],pivot=row[i]
    assert.ok(pivot>0)
    for(let k=i;k<=n;k++)row[k]/=pivot
    for(let j=0;j<n;j++)if(j!==i){
      const to=matrix[j],w=to[i]
      for(let k=i;k<=n;k++)to[k]-=w*row[k]
    }
  }
  const model=matrix.map(row=>round(row[n]))
  assert.ok(model.every(Number.isFinite))
  return model
}
const fitRisk=data=>({win:ridge(data,14,t=>t.win),stall:ridge(data,14,t=>t.stall)})
const riskScore=(data,models,key,index)=>{
  const loss=sum(data,t=>(M.v136Risk(t.x,models[t.fold])[index]-t[key])**2)
  const mean=sum(data,t=>t[key])/data.length
  return {mean:round(mean),brier:round(loss/data.length),constant:round(mean*(1-mean))}
}
export function train(pass=2){
  const sources={},states=[],edits=[],seeds=new Set()
  const get=id=>{
    const a=read(id),meta=json(id)
    sources[id]=sha(lines(a))
    assert.equal(sources[id],meta.sha)
    return a
  }
  for(const k of ['camp','league']){
    const base=get(k+'/base'),frames=get('frames/'+k)
    assert.equal(json(k+'/base').digest,digest('base'))
    assert.equal(json('frames/'+k).digest,digest('column'))
    assert.deepEqual(base.map(({config,i,seat})=>({config,i,seat})),schedule(k))
    for(const [i,t] of base.entries()){
      assert.equal(t.actionsSHA256,frames[i].actionsSHA256)
      seeds.add(t.config.seed)
      for(const f of frames[i].frames){
        states.push({x:inputs(f),fold:fold(t),win:+won(t),stall:+timeout(t),weight:16/Math.max(10,frames[i].frames.length)})
      }
    }
    if(k==='league'){
      for(const arm of M.v136Names.slice(1).filter(a=>a!=='raid')){
        const id=k+'/'+arm,results=get(id)
        assert.equal(results.length,base.length)
        assert.equal(json(id).digest,digest(arm))
        for(const [i,t] of results.entries()){
          const b=base[i],f=frames[i].frames.find(x=>x.round===17)
          assert.equal(t.seat,b.seat)
          assert.equal(t.openingHash,b.openingHash)
          if(!f){assert.equal(t.actionsSHA256,b.actionsSHA256);continue}
          edits.push({arm,f,fold:fold(t),changed:t.actionsSHA256!==b.actionsSHA256,
            gain:utility(t.result,t.seat)-utility(b.result,b.seat),weight:1})
        }
      }
    }else{
      const id='search/camp-'+pass,experiences=get(id)
      assert.equal(json(id).base,sources['camp/base'])
      for(const [i,t] of experiences.entries()){
        assert.equal(t.initialHash,base[i].actionsSHA256)
        for(const a of t.attempts){
          // Later parents have already been selected for higher utility.
          // Downweight, but keep, their hard negatives and refinements.
          edits.push({arm:a.arm,f:a.x,fold:fold(t),changed:!!a.delta,
            gain:a.score-a.parentScore,weight:a.pass===1?1:.55/Math.sqrt(a.pass-1)})
        }
      }
    }
  }
  for(const t of schedule('advanced'))assert.ok(!seeds.has(t.config.seed))
  const models=Array.from({length:6},(_,i)=>fitRisk(states.filter(t=>t.fold!==i)))
  const risk={win:riskScore(states,models,'win',0),timeout:riskScore(states,models,'stall',1)}
  const weights={...fitRisk(states),gain:{}},arms={}
  for(const arm of M.v136Names.slice(1)){
    const data=edits.filter(t=>t.arm===arm)
    if(!data.length)continue
    for(const t of data){
      const x=inputs(t.f)
      t.x=[...x,...M.v136Risk(x,models[t.fold])]
    }
    weights.gain[arm]=ridge(data,38,t=>t.gain)
    arms[arm]={examples:data.length,changed:data.filter(t=>t.changed).length,
      netWins:sum(data,t=>Number(t.gain>.6)-Number(t.gain<-.6)),gain:round(sum(data,t=>t.gain)/data.length)}
  }
  const all=Object.keys(weights.gain)
  const logistics=['column','fund','drill']
  const candidates={
    relief:{start:14,protect:.66,minimum:.18,deadline:7,floor:.006,options:logistics},
    drive:{start:12,protect:.78,minimum:.075,deadline:10,floor:-.012,options:all},
    siege:{start:20,protect:.7,minimum:.29,deadline:9,floor:-.018,options:['column','fund','burst','flank']},
    precision:{start:10,protect:.6,minimum:.11,deadline:5,floor:.065,options:all}
  }
  const meta={pass,policy:sha(src(policyFile)),sources,maps:seeds.size,states:states.length,
    edits:edits.length,risk,arms,weights,candidates}
  write('fit/pass-'+pass,meta)
  console.log({pass,risk,arms,edits:edits.length})
  return meta
}
export function publish(learned,name){
  const policy=learned.candidates[name]
  assert.ok(policy)
  const weights={...learned.weights,policy}
  const source='// Generated by scripts/train-mistvale-v136.mjs and scripts/select-mistvale-v136.mjs\n'+
    ';globalThis.MV.v136Weights=Object.freeze('+JSON.stringify(weights)+')\n'
  output(new URL('../games/mistvale/v136-weights.js',import.meta.url),source)
}
if(import.meta.main)train(Number(process.argv[2]))
