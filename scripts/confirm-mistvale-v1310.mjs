// Reverse the source policy. Replay the V13.9 pilot's decisions, keep every
// sampled disagreement, and compare ten draws on the identical board.
import {workerData} from 'node:worker_threads'
import assert from 'node:assert/strict'
import {M} from './mistvale-v1310-runtime.mjs'
import {open,play} from './mistvale-v138-ffa.mjs'
import {sample,rng} from './mistvale-v138-maps.mjs'
import {hash,read,save,panel,json} from './mistvale-v1310-data.mjs'
import {batch,sha,src} from './mistvale-parallel.mjs'
import {probe} from './learn-mistvale-v1310.mjs'
import {mean,round} from './fit-mistvale-v1310.mjs'
const file=new URL(import.meta.url),worker=workerData?.startsWith('reverse1310/')
const job=i=>sample('reverse1310',i)
export function collect({config,seat,i}){
  const random=rng(['reverse1310',i]),game=open(config)
  const memory=config.races.map(()=>({})),turns=[]
  const initial=game.view(),m=M.mapOf(initial)
  const openingHash=sha(JSON.stringify([m,initial.units,initial.gold,initial.eco]))
  const terrainHash=sha(JSON.stringify(m.tiles))
  try{
    const players=config.races.map((_,k)=>v=>{
      const mem=memory[k]
      if(k!==seat)return i%2?M.v139Turn(v,{...M.v139Model,memory:mem}):M.v135Turn(v)
      const before=structuredClone(mem)
      return M.v139Turn(v,{...M.v139Model,memory:mem,select:rows=>{
        const old=M.v139Pick(rows)
        const all=M.v1310Candidates(v,rows)
        const current=all[M.v1310Pick(all)]
        if(all.length)turns.push({point:game.snapshot(),memory:before,before:rows[old],after:current})
        return old
      }})
    })
    play(game,players)
    const frames=turns.length?random.shuffle(turns).slice(0,4):[]
    const groups=frames.map(f=>{
      const {point,memory,before,after}=f
      const first=before?.kind??'base',next=after?.kind??'base'
      const changed=JSON.stringify(before?.actions)!==JSON.stringify(after?.actions)
      const results=[]
      if(changed)for(let n=0;n<10;n++){
        const seed=n?Math.floor(random.u()*4294967296):point.s.rng
        const run=p=>probe(game,point,memory,p,seed)
        const ref=run(null),a=before?run(before):ref,b=after?run(after):ref
        results.push({seed,base:ref.score,old:a.score,now:b.score,hash:sha(ref.hash+a.hash+b.hash)})
      }
      return {round:point.s.round,first,next,changed,results}
    })
    return {config,seat,i,openingHash,terrainHash,groups}
  }finally{game.dispose()}
}
export function summary(data){
  const groups=data.flatMap(t=>t.groups)
  const changed=groups.filter(g=>g.changed)
  const rows=changed.map(g=>{
    const margin=g.results.map(t=>round(t.now-t.old))
    const difference=k=>mean(g.results,t=>Math.max(0,Math.min(48,t.base-t[k])))
    return {wins:margin.filter(x=>x>0).length,losses:margin.filter(x=>x<0).length,
      delta:mean(margin,x=>x),risk:difference('now')-difference('old')}
  })
  const count=f=>rows.filter(f).length
  return {maps:data.length,states:groups.length,changes:rows.length,
    sevenWins:count(t=>t.wins>=7),sevenLosses:count(t=>t.losses>=7),
    positive:count(t=>t.delta>0),negative:count(t=>t.delta<0),
    delta:round(mean(rows,r=>r.delta)),downsideDelta:round(mean(rows,r=>r.risk))}
}
if(worker||import.meta.main){
  const key='confirmation',jobs=Array.from({length:72},(_,i)=>job(i))
  const digest=sha([src(file),hash('pairs','policy','weights'),src(new URL('learn-mistvale-v1310.mjs',file))].join('/'))
  const data=process.argv.includes('--summary')?read(key):await batch(file,'reverse1310/'+digest,jobs,collect,process.argv[2])
  if(data){
    assert.equal(data.length,jobs.length)
    const seeds=new Set(json('drills').rows.map(t=>t.seed)),terrains=new Set()
    for(const k of ['school','train/1','train/2','holdout','head/base','transfer/base'])for(const t of panel(k)){
      seeds.add(t.config.seed);terrains.add(t.terrainHash)
    }
    for(const [i,t] of data.entries()){
      const {config,seat}=job(i)
      assert.deepEqual({config:t.config,seat:t.seat},{config,seat})
      assert.ok(!seeds.has(config.seed)&&!terrains.has(t.terrainHash))
      seeds.add(config.seed);terrains.add(t.terrainHash)
      for(const g of t.groups)assert.equal(g.results.length,g.changed?10:0)
    }
    console.log(save(key,data,{...summary(data),digest}))
  }
}
