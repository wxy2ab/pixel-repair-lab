// Sample actual strikes proposed by the incumbent on all physical seats.
// Replay the complete prefix (including private policy memory) before changing
// either random stream. Only one extra cast is allowed per friendly turn.
import assert from 'node:assert/strict'
import {existsSync,mkdirSync,writeFileSync,renameSync} from 'node:fs'
import {workerData} from 'node:worker_threads'
import {createHash} from 'node:crypto'
import {M} from './mistvale-v1311-runtime.mjs'
import {open,play} from './mistvale-v138-ffa.mjs'
import {rng} from './mistvale-v138-maps.mjs'
import {trainJob,save,read,hash} from './mistvale-v1311-data.mjs'
import {batch,sha,src} from './mistvale-parallel.mjs'
const file=new URL(import.meta.url),worker=workerData?.startsWith('strike1311/')
const round=x=>Math.round(x*1000)/1000
const draw=r=>Math.floor(r.u()*4294967296)
function start(s){
  return s.units.map(u=>({id:u.id,hp:u.hp,enemy:!!u.side,lord:u.type==='leader',sp:M.skillPoints(u)}))
}
function score(before,s){
  const left=new Map(s.units.map(u=>[u.id,u]))
  let hit=0,taken=0,kills=0,lost=0,lords=0,spent=0
  for(const b of before){
    const v=left.get(b.id),diff=b.hp-(v?.hp??0)
    if(b.enemy){hit+=diff;kills+=+!v}
    else{
      taken+=diff;lost+=+!v
      if(v)spent+=Math.max(0,b.sp-M.skillPoints(v))
    }
    if(!v&&b.lord)lords+=b.enemy?1:-1
  }
  return {hit,taken,kills,lost,lords,spent,score:round(hit-taken+13*kills-16*lost+45*lords-.55*spent)}
}
// Control variate for unrelated hit/miss noise. Only subtract from training
// targets. The test always scores the actual, unadjusted result as well.
export function resolve(game,v,a,salt){
  const s=game.s,seed=s.seed
  const odds=M.v1311Strike(a)&&M.v1311Exchange(v,a)
  const u=s.units.find(b=>b.id===a.id),b=s.units.find(b=>b.id===a.target)
  let events
  try{
    // A skill uses seed, not rng. Salt only the attacking skill, never
    // map generation, recruiting, item rolls or controller observations.
    if(salt&&a.kind==='skill'&&M.skills[a.skill]?.kind==='attack')s.seed=(seed^salt)>>>0
    events=game.act(a)
  }finally{s.seed=seed}
  if(!odds||u?.gear==='phoenix'||b?.gear==='phoenix')return 0
  let actual=0
  for(const e of events){
    if(e.kind==='strike'||e.kind==='skill')actual+=(e.id===a.id?1:-1)*(e.damage??0)
    if(e.kind==='death')actual+=e.id===a.id?-16-45*(u.type==='leader'):
      13+45*(e.id===a.target&&b.type==='leader')
  }
  return actual-odds.score
}
export function trial(game,f,pair,random){
  const {s}=game
  const {point,memory,slot,plans}=f
  game.restore(point)
  let index=0,started=false,before,noise=0,follow=0,actions=[],complete=false
  const driver=M.v1311Turn(game.view(),{memory:structuredClone(memory),assist:rows=>{
    if(index++!==slot)return -1
    assert.deepEqual(rows.map(r=>r.cast),plans.map(r=>r.cast))
    assert.deepEqual(rows[0].attack,plans[0].attack)
    before=start(s)
    if(random.rng!==null)s.rng=random.rng
    started=true
    return pair
  }})
  const seat=s.seat
  for(let i=0;i<512;i++){
    const v=game.view(),a=driver.next(v)
    if(a.kind==='end')break
    if(started){
      if(follow===(pair<0?0:1)){
        assert.deepEqual(a,plans[0].attack)
        complete=true
      }else if(!follow)assert.deepEqual(a,plans[pair].cast)
      follow++
      noise+=resolve(game,v,a,random.salt)
    }else game.act(a)
    actions.push(a)
    if(s.phase!=='playing'||s.seat!==seat||!s.units.some(u=>!u.side&&u.type==='leader'))break
  }
  assert.ok(complete&&actions.length<512)
  return {...score(before,s),noise:round(noise),hash:sha(JSON.stringify(actions))}
}
export function sampleTurns(frames,random,epoch){
  // The archived shuffle decrements from length-1 until it reaches zero.
  // Empty games still count as maps. Never pass a negative start index.
  if(!frames.length)return []
  return random.shuffle(frames).slice(0,epoch==='train'?15:12)
}
function collect(game,random,epoch){
  const {s}=game,mem=s.gold.map(()=>({})),frames=[]
  const hash=createHash('sha256')
  const players=mem.map(memory=>v=>{
    const f={point:game.snapshot(),memory:structuredClone(memory),slots:[]}
    return M.v1311Turn(v,{memory,assist:plans=>{
      if(!f.slots.length)frames.push(f)
      f.slots.push(plans)
      return -1
    }})
  })
  const result=play(game,players,null,(v,k,a)=>hash.update(JSON.stringify([k,v.round,a])+'\n'))
  return {root:{winner:result.winner,reason:result.reason,hash:hash.digest('hex')},
    frames:sampleTurns(frames,random,epoch)}
}
export function episode(job,epoch){
  const {config,i}=job,game=open(config),random=rng(['strikes',epoch,i])
  try{
    const terrainHash=sha(JSON.stringify(M.mapOf(game.view()).tiles))
    const {root,frames}=collect(game,random,epoch)
    const turns=frames.map(f=>{
      const {round,seat}=f.point.s
      const slots=f.slots.map((plans,slot)=>{
        const draws=Array.from({length:epoch==='train'?4:10},(_,i)=>
          i?{rng:draw(random),salt:draw(random)}:{rng:null,salt:0})
        const indices=plans.map((_,i)=>i)
        const rows=[-1,...indices].map(j=>{
          const results=draws.map(d=>trial(game,{...f,plans,slot},j,d))
          return {...plans[j],results}
        })
        return {draws,rows}
      })
      return {round,seat,slots}
    })
    return {i,config,terrainHash,root,turns}
  }finally{game.dispose()}
}
export function audit(data,epoch){
  let turns=0,strikes=0,trials=0
  const bySkill={}
  for(const [i,t] of data.entries()){
    assert.equal(i,t.i)
    assert.deepEqual(t.config,trainJob(epoch,i).config)
    turns+=t.turns.length
    for(const turn of t.turns)for(const {draws,rows} of turn.slots){
      strikes++
      assert.ok(rows.length>=2)
      assert.equal(draws.length,epoch==='train'?4:10)
      assert.deepEqual(draws[0],{rng:null,salt:0})
      for(const [k,r] of rows.entries()){
        assert.equal(r.results.length,draws.length)
        trials+=draws.length
        assert.ok(r.results.every(b=>Number.isFinite(b.score)&&Number.isFinite(b.noise)))
        if(!k)continue
        assert.ok(Object.values(r.x).every(Number.isFinite))
        assert.notEqual(r.attack.id,r.cast.id)
        assert.equal(r.cast.target,r.kind==='buff'?r.attack.id:r.attack.target)
        bySkill[r.cast.skill]=(bySkill[r.cast.skill]??0)+1
      }
    }
  }
  return {maps:data.length,turns,strikes,trials,bySkill}
}
if(worker||import.meta.main){
  const [epoch,n,cores]=worker?workerData.split('/').slice(1):process.argv.slice(2)
  const jobs=Array.from({length:+n},(_,i)=>trainJob(epoch,i))
  const digest=sha([hash('pairs','policy'),src(file)].join('/'))
  function checkpoint(job){
    const id=sha(JSON.stringify([digest,epoch,job]))
    const dir=new URL('../test-results-mistvale/strike1311/'+epoch+'/',file)
    const dest=new URL(job.i+'-'+id+'.json',dir)
    if(existsSync(dest)){
      const {result,checksum}=JSON.parse(src(dest))
      assert.equal(sha(JSON.stringify(result)),checksum)
      return result
    }
    const result=episode(job,epoch)
    mkdirSync(dir,{recursive:true})
    const tmp=new URL(dest.href+'.tmp')
    writeFileSync(tmp,JSON.stringify({result,checksum:sha(JSON.stringify(result))}))
    renameSync(tmp,dest)
    return result
  }
  const data=process.argv.includes('--summary')?read(epoch):
    await batch(file,['strike1311',epoch,n,cores,digest].join('/'),jobs,checkpoint,cores)
  if(data){
    assert.equal(data.length,jobs.length)
    console.log(save(epoch,data,{digest,...audit(data,epoch)}))
  }
}
