// Exact replays from the TRAIN partition only. Mirror commands to read
// strike events after they resolve. The mirror never informs a decision.
import {batch,rows,sha,output,src} from './mistvale-parallel.mjs'
import {M} from './mistvale-v132-runtime.mjs'
import {match} from './arena-mistvale-v13.mjs'
import {createFFA,playFFA} from './mistvale-free-for-all.mjs'
import {workerData} from 'node:worker_threads'
import assert from 'node:assert/strict'
for(const k of ['response','features'])await import('../games/mistvale/v133-'+k+'.js')
const file=new URL(import.meta.url)
const dest=new URL('../training/mistvale/q-v133/train/contact.jsonl',file)
const inputs=new URL('../../q-v132/train/prior.jsonl',dest)
const jobs=rows(inputs)
const replay=job=>{
  const {i,config,seat}=job,game=createFFA(config),active=new Map(),late=new Map(),samples=[]
  const api=Object.assign(Object.create(M),{v13Turn:s=>M.v131Turn(s)})
  function observe(v,j,a){
    assert.equal(j,game.side)
    if(a.kind==='end'){
      late.set(j,active.get(j))
      active.delete(j)
      const contacts=M.v133Raw(v)
      if(contacts.length){
        for(const t of contacts)Object.assign(t,{dealt:0,taken:0,follow:0,kills:0})
        samples.push([v.round,j,contacts])
        active.set(j,new Map(contacts.map(t=>[t.id,t])))
      }
    }
    if(!['attack','skill'].includes(a.kind))return void game.act(a)
    const byId=new Map(game.s.units.map(u=>[u.id,{seat:(u.side+j)%config.sides,lord:u.type==='leader',hp:u.hp}]))
    for(const e of game.act(a)){
      if(!['strike','skill'].includes(e.kind)||!e.damage)continue
      const u=byId.get(e.id),t=byId.get(e.target)
      if(!u||!t||u.seat===t.seat)continue
      const hit=e.damage*(t.lord&&config.victory==='leaders'?2:1)
      const from=active.get(u.seat)?.get(e.target),to=active.get(t.seat)?.get(e.id)
      if(from)from.dealt+=hit
      if(to)to.taken+=hit
      const second=late.get(u.seat)?.get(e.target),victim=late.get(t.seat)?.get(e.id)
      if(second)second.follow+=hit
      if(victim)victim.follow-=hit
      if(t.hp>0&&(t.hp-=e.damage)<=0){
        if(from)from.kills++
        if(to)to.kills--
        if(second)second.kills+=.6
        if(victim)victim.kills-=.6
      }
    }
  }
  try{
    const run=(cfg,players,turn,action)=>playFFA(cfg,players,turn,(v,j,a)=>{action(v,j,a);observe(v,j,a)})
    const r=match({i,config,seat},{M:api,playFFA:run})
    assert.equal(r.actionsSHA256,job.actionsSHA256)
    // playFFA counts orphan turns outside the engine's act method.
    assert.deepEqual(r.result,{...game.result(),remnantTurns:r.result.remnantTurns})
    assert.deepEqual(r.result,job.result)
    return {seed:config.seed,terrain:job.terrainHash,trace:r.actionsSHA256,winner:r.result.winner,samples}
  }finally{game.dispose()}
}
const id='sample133/'+sha(src(inputs))
if(import.meta.main||workerData?.startsWith('sample133/')){
  const games=await batch(file,id,jobs,replay,process.argv[2])
  if(games){
    const text=games.map(x=>JSON.stringify(x)+'\n').join('')
    output(dest,text)
    console.log(sha(text),games.reduce((n,g)=>n+g.samples.reduce((t,r)=>t+r[2].length,0),0))
  }
}
