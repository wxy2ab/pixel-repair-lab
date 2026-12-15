// Post-freeze diagnostic. On the same board and seat, replace only the
// focal faction with a faction absent from the original lineup. A separate
// pilot tests whether moving into water before a shot is sufficient.
import assert from 'node:assert/strict'
import {workerData} from 'node:worker_threads'
import {M} from './mistvale-v135-runtime.mjs'
import {match} from './arena-mistvale-v13.mjs'
import {playFFA} from './mistvale-free-for-all.mjs'
import {read,path,policyDigest} from './arena-mistvale-v135.mjs'
import {sha,src,output,batch} from './mistvale-parallel.mjs'
const file=new URL(import.meta.url)
const won=t=>t.result.winner===t.seat
const sum=(a,f)=>a.reduce((s,t)=>s+Number(f(t)),0)
const wet=(s,u)=>M.mapOf(s).tiles[u.y][u.x]==='w'
function shore(s,base){
  if(!base)return null
  let pending
  return {...base,next(live=s){
    if(pending){
      const a=pending
      pending=null
      if(M.preview(live,a.id,a.target,a.attack))return a
    }
    const a=base.next(live)
    if(a?.kind!=='attack')return a
    const v=M.v4Visible(live),u=v.units.find(x=>x.id===a.id),enemy=v.units.find(x=>x.id===a.target)
    if(!u||!enemy||!u.mp||u.type==='leader'||wet(v,u))return a
    const w=M.stats(u).attacks[a.attack??0]
    const score=p=>{
      const f=M.forecast(v,p,enemy,w)
      const danger=sum(v.units,e=>e.side&&M.distance(e,p)<=M.stats(e).reach+M.stats(e).mp)
      return M.expected(f.attacker)-M.expected(f.defender)*.6+M.evasion(v,p)*.1-danger
    }
    let best=score(u)+.5,pick
    for(const p of M.moves(live,u.id,true,true)){
      if(!M.explored(v,p)||!wet(v,p)||M.wildAt?.(v,p)||M.defensePreview(v,u,p)||
        !M.inReach(v,p,enemy,w.reach))continue
      const val=score({...u,x:p.x,y:p.y})
      if(val>best){best=val;pick=p}
    }
    if(!pick)return a
    pending=a
    return M.v11Orders.move(u,pick)
  }}
}
const jobs=[]
for(const split of ['train','confirm']){
  for(const t of read('races/'+split+'-base').filter(t=>t.rival==='v131')){
    const {i,config:c,seat}=t
    const rest=[0,1,2,3,4,5].filter(k=>!c.races.includes(k))
    for(const mode of (c.sides===4?['original','alternate','shore']:['original','alternate'])){
      const races=mode==='alternate'?c.races.with(seat,rest[i%rest.length]):c.races
      jobs.push({split,mode,i,seat,config:{...c,race:races[0],races},terrain:t.terrainHash})
    }
  }
}
function run({i,config,seat,split,mode}){
  const profile={attacks:0,waterShots:0,waterChances:0,reef:0,tideline:0,royal:0,frames:[]}
  const api=Object.assign(Object.create(M),{v12dTurn:s=>M.v131Turn(s),
    v13Turn:s=>mode==='shore'?shore(s,M.v135Turn(s)):M.v135Turn(s)})
  const observe=(config,players,turn,action)=>playFFA(config,players,turn,(v,k,a)=>{
    action(v,k,a)
    if(k!==seat)return
    if(a.kind==='end'&&[10,20,30].includes(v.round)){
      const own=v.units.filter(u=>!u.side)
      profile.frames.push({round:v.round,income:M.income(v,0),count:own.length,hp:sum(own,u=>u.hp)})
    }
    if(a.kind!=='attack')return
    const u=v.units.find(x=>x.id===a.id),enemy=v.units.find(x=>x.id===a.target)
    const w=M.stats(u).attacks[a.attack??0]
    profile.attacks++
    if(wet(v,u))profile.waterShots++
    else if(u.mp&&u.type!=='leader'&&M.moves(v,u.id,true,true)
      .some(p=>M.explored(v,p)&&wet(v,p)&&M.inReach(v,p,enemy,w.reach)))profile.waterChances++
    if(enemy.type==='leader')profile.royal++
    if(u.type==='reefbow'){
      profile.reef++
      if(wet(v,u)&&!wet(v,enemy)&&w.range==='ranged')profile.tideline++
    }
  })
  return {...match({i,config,seat},{M:api,playFFA:observe}),split,mode,profile}
}
function summary(data){
  const result={}
  for(const n of [2,4]){
    const group=data.filter(t=>t.config.sides===n)
    const ref=group.filter(t=>t.mode==='original')
    for(const [k,a] of Object.entries(Object.groupBy(group,t=>t.mode))){
      const frames=a.map(t=>t.profile.frames.find(f=>f.round===20))
      const perGame=f=>Math.round(10*sum(frames,t=>t?.[f]??0)/a.length)/10
      const pairs=a.map((t,i)=>Number(won(t))-Number(won(ref[i])))
      result[n+'/'+k]={n:a.length,wins:sum(a,won),timeouts:sum(a,t=>t.result.reason==='timeout'),
        gained:sum(pairs,x=>x===1),lost:sum(pairs,x=>x===-1),hp20:perGame('hp'),income20:perGame('income'),
        changed:a.filter((t,i)=>t.actionsSHA256!==ref[i].actionsSHA256).length,
        ...Object.fromEntries(['attacks','waterShots','waterChances','reef','tideline','royal'].map(key=>[key,sum(a,t=>t.profile[key])]))}
    }
  }
  return result
}
const key='races/controls',digest=sha(src(file)+policyDigest('final'))
const data=process.argv.includes('--summary')?read(key):await batch(file,'probe135/'+digest,jobs,run,process.argv[2])
if(data){
  assert.equal(data.length,jobs.length)
  for(const [i,t] of data.entries()){
    const {terrain,...job}=jobs[i]
    assert.equal(t.terrainHash,terrain)
    for(const k of Object.keys(job))assert.deepEqual(t[k],job[k])
    if(t.mode==='shore')assert.equal(t.openingHash,data[i-2].openingHash)
  }
  const lines=data.map(t=>JSON.stringify(t)+'\n').join('')
  output(path(key+'.jsonl'),lines)
  const groups=summary(data)
  output(path(key+'.json'),JSON.stringify({digest,sha:sha(lines),groups},null,2)+'\n')
  console.log(groups)
}
