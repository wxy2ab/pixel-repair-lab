// Counterfactuals all stop at the end of the SAME friendly turn.
// Combat draws vary between trials but are shared by all arms of a trial.
import assert from 'node:assert/strict'
import {workerData} from 'node:worker_threads'
import {createHash} from 'node:crypto'
import {M} from './mistvale-v1310-runtime.mjs'
import {open,play} from './mistvale-v138-ffa.mjs'
import {rng} from './mistvale-v138-maps.mjs'
import {trainJob,read,save,json,hash} from './mistvale-v1310-data.mjs'
import {batch,sha,src} from './mistvale-parallel.mjs'
const file=new URL(import.meta.url),worker=workerData?.startsWith('single1310/')
const round=n=>Math.round(n*1000)/1000
// Only starting units count towards gains. Neither hiring nor losing
// sight of an opponent awards simulated damage.
function outcome(before,s){
  const left=new Map(s.units.map(u=>[u.id,u]))
  let hit=0,taken=0,kills=0,lost=0,lords=0,spent=0
  for(const u of before.units){
    const v=left.get(u.id),d=u.hp-(v?.hp??0)
    if(u.side){hit+=d;kills+=+!v}
    else{
      taken+=d;lost+=+!v
      if(v)spent+=Math.max(0,M.skillPoints(u)-M.skillPoints(v))
    }
    if(!v&&u.type==='leader')lords+=u.side?1:-1
  }
  const score=hit-taken+13*kills-16*lost+45*lords-.55*spent
  return {hit,taken,kills,lost,lords,spent,score:round(score)}
}
export function probe(game,point,memory,chosen,draw){
  game.restore(point)
  const {s}=game
  s.rng=draw
  const seat=game.side,commands=[],events=[]
  const driver=M.v1310Turn(game.view(),{memory:structuredClone(memory),track:k=>events.push(k),
    select:plans=>{
      if(!chosen)return -1
      const index=plans.findIndex(p=>p.kind===chosen.kind&&JSON.stringify(p.actions)===JSON.stringify(chosen.actions))
      assert.ok(index>=0)
      return index
    }})
  while(s.phase==='playing'&&game.side===seat){
    const action=driver.next(game.view())
    if(action.kind==='end')break
    assert.ok(commands.length<512)
    commands.push(action)
    game.act(action)
    if(!s.units.some(u=>!u.side&&u.type==='leader'))break
  }
  const ended=events.at(-1)?.split('/').at(-1)??'none'
  return {draw,...outcome(point.s,s),ended,hash:sha(JSON.stringify(commands))}
}
function samples(frames,random){
  if(!frames.length)return []
  const pool=random.shuffle(frames),out=new Set()
  for(const want of [p=>p.kind==='focus'||p.kind==='volley',p=>p.x.sp>0,p=>p.x.lord||p.x.protect,
    p=>p.kind==='pincer'||p.kind==='crossfire',()=>true,()=>true]){
    const f=pool.find(t=>!out.has(t)&&t.plans.some(want))
    if(f)out.add(f)
  }
  return [...out]
}
export function branches(game,f,random,repeats=4,all=false){
  const {point,memory,plans,choice}=f
  const indices=new Set([choice,0,M.v1310Pick(plans,null)])
  indices.delete(-1)
  for(const i of random.shuffle(plans.map((_,i)=>i))){
    if(!all&&indices.size>=3)break
    if(all||![...indices].some(j=>plans[j].kind===plans[i].kind))indices.add(i)
  }
  const draws=Array.from({length:repeats},(_,i)=>i?Math.floor(random.u()*4294967296):point.s.rng)
  const rows=[-1,...indices].map(i=>{
    const p=plans[i]
    return {kind:p?.kind??'base',x:p?.x??null,actions:p?.actions??[],played:i===choice,
      results:draws.map(seed=>probe(game,point,memory,p,seed))}
  })
  return {round:point.s.round,rows}
}
export function episode(job,epoch,weights){
  const {config,seat,i}=job,game=open(config)
  const memories=config.races.map(()=>({})),frames=[],random=rng(['turn1310',epoch,i])
  const h=createHash('sha256')
  let terrainHash,openingHash
  try{
    const players=config.races.map((_,k)=>v=>{
      if(!openingHash){
        const map=M.mapOf(v)
        terrainHash=sha(JSON.stringify(map.tiles))
        openingHash=sha(JSON.stringify([map,v.units,v.gold,v.eco]))
      }
      if(k!==seat)return i%2?M.v139Turn(v,{...M.v139Model,memory:memories[k]}):M.v135Turn(v)
      const memory=structuredClone(memories[k])
      return M.v1310Turn(v,{memory:memories[k],weights,select:plans=>{
        const choice=M.v1310Pick(plans,weights)
        if(plans.length)frames.push({plans,choice,memory,point:game.snapshot()})
        return choice
      }})
    })
    const result=play(game,players,null,(v,k,a)=>h.update(JSON.stringify([k,v.round,a])+'\n'))
    const groups=samples(frames,random).map(f=>branches(game,f,random))
    return {...job,rival:i%2?'v139':'v135',terrainHash,openingHash,groups,
      root:{winner:result.winner,rounds:result.rounds,reason:result.reason,hash:h.digest('hex')}}
  }finally{game.dispose()}
}
export function check(data,epoch,w){
  const counts={maps:data.length,states:0,pairs:0,turns:0,arms:{}}
  for(const [i,t] of data.entries()){
    const {config,seat,enemy}=t
    assert.deepEqual({i:t.i,config,seat,enemy},trainJob(epoch,i))
    for(const g of t.groups){
      counts.states++
      assert.equal(g.rows[0].kind,'base')
      assert.equal(g.rows.filter(r=>r.played).length,1)
      assert.equal(g.rows[M.v1310Pick(g.rows.slice(1),w)+1].played,true)
      for(const [j,r] of g.rows.entries()){
        counts.turns+=r.results.length
        assert.equal(r.results.length,4)
        for(const [n,o] of r.results.entries()){
          assert.equal(o.draw,g.rows[0].results[n].draw)
          assert.ok(Number.isFinite(o.score))
        }
        if(!j)continue
        counts.pairs++
        counts.arms[r.kind]=(counts.arms[r.kind]??0)+1
        assert.ok(r.x[r.kind]===1&&Object.values(r.x).every(Number.isFinite))
      }
    }
  }
  return counts
}
if(worker||import.meta.main){
  const [e,n,cores]=worker?workerData.split('/').slice(1):process.argv.slice(2)
  const epoch=Number(e),key='train/'+e
  const weights=epoch===1?null:json('fit/'+(epoch-1)).weights
  const jobs=Array.from({length:Number(n)},(_,i)=>trainJob(epoch,i))
  const digest=sha([hash('pairs','policy'),src(file),JSON.stringify(weights)].join('/'))
  const data=process.argv.includes('--summary')?read(key):
    await batch(file,['single1310',e,n,cores,digest].join('/'),jobs,t=>episode(t,epoch,weights),cores)
  if(data){
    assert.equal(data.length,jobs.length)
    console.log(save(key,data,{epoch,digest,...check(data,epoch,weights)}))
  }
}
