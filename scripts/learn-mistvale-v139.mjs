// On-policy play, paired interventions at actual team decisions and
// counter-turns from every rival. No privileged input reaches either player.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {workerData} from 'node:worker_threads'
import {M} from './mistvale-v139-runtime.mjs'
import {open,play} from './mistvale-v138-ffa.mjs'
import {prior} from './arena-mistvale-v138.mjs'
import {rng} from './mistvale-v138-maps.mjs'
import {trainJob,hash,json,read,save} from './mistvale-v139-data.mjs'
import {batch,src,sha} from './mistvale-parallel.mjs'
const file=new URL(import.meta.url),worker=workerData?.startsWith('team139/')
const until=Symbol('end of horizon')
const round=n=>Math.round(n*1000)/1000
// Values here are outcome labels only. Score damage to living armies,
// casualties, commander danger and the actual terminal outcome. No bonus
// for a cast, formation label, move, or number of commands issued.
function board(game,seat){
  const r=game.result()
  const others=r.hp.map((_,i)=>i).filter(i=>i!==seat)
  const total=(a,list)=>list.reduce((n,i)=>n+a[i],0)
  const strength=i=>r.hp[i]+12*r.survivors[i]+1.5*r.lordHP[i]+80*Number(r.lordHP[i]>0)
  return {hp:r.hp[seat],lord:r.lordHP[seat],enemy:total(r.hp,others),loss:r.losses[seat],
    enemyLoss:total(r.losses,others),power:round(strength(seat)-total(r.hp.map((_,i)=>strength(i)),others)/Math.sqrt(others.length)),
    out:r.outAt[seat]!==null,won:r.winner===seat,done:r.reason!=='playing'}
}
function decidePoints(frames,random){
  // A scouting or elimination game may never present a legal pair. Keep
  // the map in the sample but never pass an empty deck to the V13.8 RNG.
  if(!frames.length)return []
  const pool=random.shuffle(frames)
  const selected=new Set()
  for(const accepts of [x=>x.buff||x.debuff||x.heal,x=>x.lord||x.protect,x=>x.pincer||x.screen||x.crossfire,
    x=>x.aura||x.volley,()=>true]){
    const f=pool.find(t=>!selected.has(t)&&t.plans.some(p=>accepts(p.x)))
    if(f)selected.add(f)
  }
  return random.shuffle([...selected])
}
function alternatives(point,random){
  const {plans,choice}=point
  const picked=new Set([-1,choice,0])
  // Explore an active combination even if the immediate HP estimate
  // favours moving a protector. Do not fill the list with clones.
  const active=plans.findIndex(p=>p.x.buff||p.x.debuff||p.x.heal)
  if(active>=0)picked.add(active)
  const kinds=new Set([...picked].filter(i=>i>=0).map(i=>plans[i].kind))
  for(const i of random.shuffle(plans.map((_,i)=>i))){
    if(picked.size>=4)break
    if(!kinds.has(plans[i].kind)){picked.add(i);kinds.add(plans[i].kind)}
  }
  return [...picked]
}
export function episode(job,epoch,weights){
  const {config,i,seat}=job,game=open(config),enemy=i%3===0?'v138':job.enemy
  const random=rng(['school139',epoch,i]),frames=[]
  let openingHash,terrainHash
  function run(from,forced,full=true){
    if(from)game.restore(from.point)
    const memory=from?structuredClone(from.memory):config.races.map(()=>({}))
    const h=from?from.hash.copy():createHash('sha256')
    const curve={},selected=[],actual={}
    let defeated
    const record=k=>actual[k]=(actual[k]??0)+1
    const players=config.races.map((_,k)=>v=>{
      if(!openingHash){
        const map=M.mapOf(v)
        openingHash=sha(JSON.stringify([map,v.units,v.gold,v.eco]))
        terrainHash=sha(JSON.stringify(map.tiles))
      }
      if(k!==seat)return enemy==='v138'?M.v138Turn(v,{...M.v138Model,memory:memory[k]}):prior(v,enemy)
      if(from&&!full&&v.round>=from.round+2)throw until
      const before=from?null:structuredClone(memory)
      return M.v139Turn(v,{memory:memory[k],weights,track:record,select:plans=>{
        const intervention=from&&v.round===from.round
        const choice=intervention?forced:M.v139Pick(plans,weights)
        if(intervention){
          assert.equal(plans.length,from.plans.length)
          if(choice!==-1)assert.deepEqual(plans[choice],from.plans[choice])
        }
        if(plans.length){
          selected.push([v.round,plans[choice]?.kind??'base'])
          if(!from)frames.push({round:v.round,plans,choice,memory:before,point:game.snapshot(),hash:h.copy()})
        }
        return choice
      }})
    })
    try{
      play(game,players,(v,k)=>{
        if(k!==seat&&!defeated&&game.result().outAt[seat]!==null)defeated=board(game,seat)
        if(k!==seat)return
        if(from&&!full&&v.round>=from.round+2)throw until
        curve[v.round]=board(game,seat)
      },(v,k,a)=>{
        h.update(JSON.stringify([k,v.round,a])+'\n')
      })
    }catch(e){if(e!==until)throw e}
    const end=board(game,seat),r=game.result()
    const result={winner:r.winner,rounds:r.rounds,reason:r.reason,hp:r.hp,outAt:r.outAt}
    return {curve,selected,actual,end:defeated??end,result,hash:h.digest('hex')}
  }
  try{
    const root=run(),groups=[]
    for(const [j,f] of decidePoints(frames,random).entries()){
      const arms=alternatives(f,random)
      const full=j===0
      const rows=[]
      for(const a of arms){
        const g=a===f.choice?root:run(f,a,full)
        const horizon=n=>g.curve[f.round+n]??g.end
        const p=f.plans[a]
        rows.push({arm:p?.kind??'base',x:p?.x??null,plan:p?.actions??[],priority:p?round(p.priority):0,
          played:a===f.choice,first:horizon(1),second:horizon(2),
          ...(full?{result:g.result,hash:g.hash}:{})})
      }
      groups.push({round:f.round,full,before:root.curve[f.round],rows})
    }
    return {...job,rival:enemy,terrainHash,openingHash,root:{result:root.result,hash:root.hash,
      selected:root.selected,actual:root.actual},groups}
  }finally{game.dispose()}
}
export function check(data,epoch,w){
  const info={maps:data.length,states:0,pairs:0,rollouts:0,terminal:0,arms:{}}
  for(const [index,t] of data.entries()){
    const {i,config,seat,enemy}=t
    assert.equal(index,i)
    assert.deepEqual({i,config,seat,enemy},trainJob(epoch,i))
    info.rollouts++
    info.terminal++
    for(const g of t.groups){
      info.states++
      const base=g.rows[0]
      assert.equal(base.arm,'base')
      assert.ok(g.rows.length>=2)
      const current=g.rows.filter(r=>r.played)
      assert.equal(current.length,1)
      for(const r of g.rows.slice(1)){
        assert.ok(Object.values(r.x).every(Number.isFinite))
        assert.ok(r.x.gain>=0&&r.x[r.arm]===1)
        info.pairs++
        info.arms[r.arm]=(info.arms[r.arm]??0)+1
      }
      assert.equal(g.rows[M.v139Pick(g.rows.slice(1),w)+1],current[0])
      if(g.full)assert.equal(current[0].hash,t.root.hash)
      info.rollouts+=g.rows.length-1
      if(g.full)info.terminal+=g.rows.length-1
    }
  }
  return info
}
if(worker||import.meta.main){
  const [e,n,workers]=worker?workerData.split('/').slice(1):process.argv.slice(2)
  const epoch=Number(e),key='train/'+e
  const weights=epoch===1?null:json('fit/'+(epoch-1)).weights
  const jobs=Array.from({length:Number(n)},(_,i)=>trainJob(epoch,i))
  const digest=sha([hash('skills','plans','policy'),src(file),JSON.stringify(weights)].join('/'))
  const data=process.argv.includes('--summary')?read(key):
    await batch(file,['team139',epoch,n,workers,digest].join('/'),jobs,t=>episode(t,epoch,weights),workers)
  if(data){
    assert.equal(data.length,jobs.length)
    console.log(save(key,data,{epoch,digest,...check(data,epoch,weights)}))
  }
}
