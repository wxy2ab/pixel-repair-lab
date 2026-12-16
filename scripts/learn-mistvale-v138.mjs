// On-policy rollouts and checkpointed, common-random-number interventions.
// Only the simulator sees the checkpoints. Drivers consume private views.
import assert from 'node:assert/strict'
import {workerData} from 'node:worker_threads'
import {createHash} from 'node:crypto'
import {M} from './mistvale-v138-runtime.mjs'
import {open,play} from './mistvale-v138-ffa.mjs'
import {prior} from './arena-mistvale-v138.mjs'
import {batch,src,sha} from './mistvale-parallel.mjs'
import {rng,sample,digest,read,save,json} from './mistvale-v138-maps.mjs'

const file=new URL(import.meta.url),worker=workerData?.startsWith('learn138/')
export const runtime=()=>sha([digest('actions','finish','march','intercept','policy'),src(file),
  ...['v138-ffa','v136-forks'].map(k=>src(new URL('mistvale-'+k+'.mjs',file))),
  src(new URL('arena-mistvale-v138.mjs',file))].join('\n'))
export function rollout(job,epoch,weights){
  const {seat,config,enemy,i}=job,game=open(config)
  const random=rng([epoch,i,'exploration'])
  // From the third generation, one game in four includes an opponent
  // running the last frozen policy. Checkpoint its PRIVATE memory too.
  const mirror=epoch>=3&&i%4===0?(seat+1+(i/4)%(config.sides-1))%config.sides:null
  const points=[]
  let opening,terrainHash
  function run(from,arm,duration){
    const memory=from?structuredClone(from.memory):{}
    const other=from?structuredClone(from.other):{}
    if(from)game.restore(from.snapshot)
    const hash=from?from.hash.copy():createHash('sha256')
    const seq=[],ops={}
    let previous
    function decide(f){
      if(!from)points.push({f,snapshot:game.snapshot(),hash:hash.copy(),memory:previous,other:structuredClone(other)})
      return arm&&f.round<from.f.round+duration?arm:M.v138Pick(f,weights)
    }
    const model={memory,weights,choose:decide,decision:({x,choice})=>seq.push([choice,x]),
      track:k=>ops[k]=(ops[k]??0)+1}
    const players=config.races.map((_,index)=>v=>{
      if(!opening){
        const map=M.mapOf(v)
        opening=sha(JSON.stringify([map,v.units,v.gold,v.eco]))
        terrainHash=sha(JSON.stringify(map.tiles))
      }
      if(index===mirror)return M.v138Turn(v,{weights,memory:other})
      if(index!==seat)return prior(v,enemy)
      if(!from)previous=structuredClone(memory)
      return M.v138Turn(v,model)
    })
    const result=play(game,players,null,(v,k,a)=>hash.update(JSON.stringify([k,v.round,a])+'\n'))
    const {winner,reason,rounds,hp,outAt,lordHP}=result
    return {seq,ops,result:{winner,reason,rounds,hp,outAt,lordHP},hash:hash.digest('hex')}
  }
  try{
    const root=run(),trials=[]
    const available=points.filter(p=>M.v138Options(p.f,epoch>=2).length>=2)
    if(available.length){
      // Explore at a range of horizons. No selection by eventual winner.
      const candidate=available[Math.min(available.length-1,random.pick([0,0,1,1,2,2,3,4,5,6,7]))]
      const exposed=available.filter(p=>p.f.contact)
      const late=available.filter(p=>p.f.round>=22&&p.f.army>.75&&p.f.left>=4)
      const focus=epoch===1?0:random.u()
      const p=focus>.55&&exposed.length?random.pick(exposed):
        focus>.3&&late.length?random.pick(late):candidate
      const choice=root.seq[points.indexOf(p)][0]
      const options=M.v138Options(p.f,epoch>=2)
      const alt=random.shuffle(options.filter(a=>a!=='reserve'&&a!==choice))
      if(epoch===2&&p.f.contact)alt.sort((a,b)=>+(b==='intercept')-+(a==='intercept'))
      if(epoch>=3){
        const prefer=p.f.round>=23&&p.f.threats<2?['march','finish']:['guard','levy']
        alt.sort((a,b)=>Number(prefer.includes(b))-Number(prefer.includes(a)))
      }
      // One decision in the refinement pass. Emergency interruption
      // remains possible and all later choices belong to the actor.
      const duration=epoch<3?random.pick([5,5,10]):1
      const arms=choice==='reserve'?alt.slice(0,2):['reserve',...alt.slice(0,1)]
      for(const arm of arms){
        const branch=run(p,arm,duration)
        assert.deepEqual(branch.seq[0],[arm,p.f])
        trials.push({at:points.indexOf(p),duration,arm,...branch})
      }
    }
    return {...job,...(mirror===null?{}:{mirror}),terrainHash,openingHash:opening,root,trials}
  }finally{game.dispose()}
}
export function metadata(epoch,weights,data){
  const stats={maps:data.length,episodes:0,decisions:0,changed:0,wins:0,timeouts:0}
  for(const [i,t] of data.entries()){
    const {seat,config,enemy}=t
    assert.deepEqual({i:t.i,config,seat,enemy},sample(epoch,i))
    for(const a of [t.root,...t.trials]){
      stats.episodes++
      stats.decisions+=a.seq.length
      if(a.arm){
        assert.deepEqual(a.seq[0],[a.arm,t.root.seq[a.at][1]])
        stats.changed+=+(a.hash!==t.root.hash)
      }else{
        stats.wins+=+(a.result.winner===seat)
        stats.timeouts+=+(a.result.reason==='timeout')
      }
      for(const [choice,x] of a.seq){
        assert.ok(Object.values(x).every(Number.isFinite))
        const force=a.arm&&x.round<a.seq[0][1].round+a.duration
        assert.equal(choice,force?a.arm:M.v138Pick(x,weights))
      }
    }
  }
  return {epoch,runtime:runtime(),policy:sha(JSON.stringify(weights)),...stats}
}
if(worker||import.meta.main){
  const [e,n,count]=worker?workerData.split('/').slice(1):process.argv.slice(2)
  const epoch=Number(e),key='train/'+e
  const w=epoch===1?null:json('fit/'+(epoch-1)).weights
  const jobs=Array.from({length:+n},(_,i)=>sample(epoch,i))
  const identity=['learn138',e,n,count,runtime(),sha(JSON.stringify(w))].join('/')
  const data=process.argv.includes('--summary')?read(key):
    await batch(file,identity,jobs,t=>rollout(t,epoch,w),count)
  if(data){
    assert.equal(data.length,+n)
    console.log(save(key,data,metadata(epoch,w,data)))
  }
}
