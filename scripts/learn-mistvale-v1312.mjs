// Dedicated single-turn buff trials. The opening, strike, location, target,
// inventory, team and random streams are paired across all alternatives.
import assert from 'node:assert/strict'
import {workerData} from 'node:worker_threads'
import {existsSync,readFileSync,writeFileSync,mkdirSync,renameSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {M} from './mistvale-v1311-runtime.mjs'
import {open,play} from './mistvale-v138-ffa.mjs'
import {trial} from './learn-mistvale-v1311.mjs'
import {observe} from './features-mistvale-v1312.mjs'
import {trainJob,read,save,hash} from './mistvale-v1312-data.mjs'
import {rng} from './mistvale-v138-maps.mjs'
import {batch,src,sha} from './mistvale-parallel.mjs'
const file=new URL(import.meta.url),worker=workerData?.startsWith('benefit1312/')
await import('../games/mistvale/v1312-growth.js')
export const sizes={train:64,exam:96,extra:64,confirmation:144}
export const trials=set=>set==='train'?4:set==='extra'?6:8
const extended=set=>set==='extra'||set==='confirmation'
const word=r=>Math.floor(r.u()*4294967296)
function replay(game,f,index,draw){
  const actions=[]
  const branch=Object.create(game)
  branch.act=a=>{
    const events=game.act(a)
    actions.push({a,events})
    return events
  }
  const result=trial(branch,f,index,draw)
  const attack=f.plans[0].attack
  const cut=actions.findIndex(t=>M.v1311Strike(t.a)&&t.a.id===attack.id&&t.a.target===attack.target)
  assert.ok(cut>=0)
  const first=actions[cut]
  assert.deepEqual(first.a,attack)
  if(index>=0)assert.deepEqual(actions[cut-1].a,f.plans[index].cast)
  let attacks=0,orders=0,dealt=0,back=0,impact=0,counter=0
  for(const t of actions.slice(cut-(index>=0))){
    if(t.a.kind==='attack'||t.a.kind==='skill')orders++
    if(!M.v1311Strike(t.a))continue
    attacks++
    for(const e of t.events)if(e.kind==='strike'||e.kind==='skill'){
      const d=e.damage??0
      if(e.id===t.a.id){dealt+=d;if(t===first)impact+=d}
      else{back+=d;if(t===first)counter+=d}
    }
  }
  return {...result,attacks,orders,dealt,back,impact,counter}
}
export function examine(job,set){
  const {i,config}=job,game=open(config),random=rng(['buff1312',set,i])
  const h=createHash('sha256'),frames=[],mem=game.s.gold.map(()=>({}))
  try{
    const terrainHash=sha(JSON.stringify(M.mapOf(game.view()).tiles))
    const result=play(game,mem.map(memory=>v=>{
      const f={memory:structuredClone(memory),point:game.snapshot(),slots:[]}
      return observe(v,memory,(view,plans)=>{
        const eligible=plans.some(p=>p.kind==='buff')
        if(eligible){
          if(!f.seen)frames.push(f)
          f.seen=true
        }
        const options=eligible?M.v1312Enrich(view,plans):null
        if(options&&extended(set))for(const p of options)if(p.kind==='buff')
          Object.assign(p.x,M.v1312Growth(view,p))
        f.slots.push(options)
      })
    }),null,(v,k,a)=>h.update(JSON.stringify([k,v.round,a])+'\n'))
    // Sample whole turns first. Keep just one declaration per turn, then
    // replay every legal buff on that strike, including poor alternatives.
    const chosen=frames.length?random.shuffle(frames).slice(0,extended(set)?8:set==='train'?4:5):[]
    const turns=chosen.map(f=>{
      const {round,seat}=f.point.s
      const plans=random.pick(f.slots.filter(Boolean)),slot=f.slots.indexOf(plans)
      const draws=Array.from({length:trials(set)},(_,j)=>j?
        {rng:word(random),salt:word(random)}:{rng:null,salt:0})
      const ids=plans.map((p,j)=>p.kind==='buff'?j:-1).filter(j=>j!==-1)
      const rows=[-1,...ids].map(j=>({...plans[j],
        results:draws.map(d=>replay(game,{...f,plans,slot},j,d))}))
      return {round,seat,slot,slots:[{draws,rows}]}
    })
    return {i,config,terrainHash,available:frames.length,turns,
      root:{winner:result.winner,reason:result.reason,hash:h.digest('hex')}}
  }finally{game.dispose()}
}
function checkpoint(job,set,digest){
  const id=sha([digest,set,JSON.stringify(job)].join('/'))
  const dir=new URL('../test-results-mistvale/benefit1312/'+set+'/',file)
  const dest=new URL(job.i+'-'+id+'.json',dir)
  if(existsSync(dest)){
    const {result,checksum}=JSON.parse(readFileSync(dest,'utf8'))
    assert.equal(sha(JSON.stringify(result)),checksum)
    return result
  }
  const result=examine(job,set)
  mkdirSync(dir,{recursive:true})
  const tmp=new URL(dest.href+'.tmp')
  writeFileSync(tmp,JSON.stringify({result,checksum:sha(JSON.stringify(result))}))
  renameSync(tmp,dest)
  return result
}
if(worker||import.meta.main){
  const [set,n]=worker?workerData.split('/').slice(1):process.argv.slice(2)
  assert.ok(Object.hasOwn(sizes,set))
  const jobs=Array.from({length:sizes[set]},(_,i)=>trainJob(set,i))
  const digest=sha([hash('pairs','growth'),src(file),src(new URL('features-mistvale-v1312.mjs',file)),
    src(new URL('learn-mistvale-v1311.mjs',file))].join('/'))
  const rows=process.argv.includes('--summary')?read(set):
    await batch(file,['benefit1312',set,n,digest].join('/'),jobs,t=>checkpoint(t,set,digest),n)
  if(rows){
    assert.equal(rows.length,jobs.length)
    let opportunities=0,turns=0,branches=0
    const bySkill={}
    for(const [i,t] of rows.entries()){
      assert.deepEqual(t.config,jobs[i].config)
      opportunities+=t.available;turns+=t.turns.length
      for(const q of t.turns){
        const {draws,rows}=q.slots[0]
        assert.equal(draws.length,trials(set))
        assert.ok(rows.length>1)
        for(const [k,r] of rows.entries()){
          branches+=r.results.length
          assert.equal(r.results.length,draws.length)
          assert.ok(r.results.every(o=>Number.isFinite(o.score)&&o.orders>=o.attacks&&o.attacks>0))
          if(!k)continue
          assert.equal(r.kind,'buff')
          assert.ok(Object.values(r.x).every(Number.isFinite))
          bySkill[r.cast.skill]=(bySkill[r.cast.skill]??0)+1
        }
      }
    }
    console.log(save(set,rows,{digest,maps:rows.length,opportunities,turns,branches,bySkill}))
  }
}
