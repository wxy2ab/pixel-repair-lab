// Replay both live continuations across every recorded opportunity,
// including losses. Only the opening parameters cross into the player.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {isMainThread,workerData} from 'node:worker_threads'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {version,environment} from './mistvale-evolution-jobs.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {batch} from './mistvale-parallel.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {native,check,sources} from './mistvale-evolution-toll-eval-control.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {observer} from './mistvale-evolution-cairn-public.mjs'
import {get,verified} from './mistvale-evolution-cairn-arena.mjs'
import {game} from './mistvale-evolution-estuary-series.mjs'
import {root,read} from './mistvale-evolution-tideline-hold.mjs'
import {originalTurn} from './mistvale-evolution-tideline-hold-screen.mjs'
import {afterKill} from './mistvale-evolution-tideline-hold-live.mjs'

const url=new URL(import.meta.url),revision=version([...sources('mistvale-evolution-tideline-hold-parity.mjs')])
const tag='tideline-live/'+revision
const archives=['f14a92d1d757ad165cae824172a6630350ff3e0a774a15c931875144ee4bcfdd','520e59e71b9ff87966c8a12365df51426e54971faaa4b5f65643197b72ea05c9']
function input(){
  const jobs=[]
  for(const key of archives){
    const {p,games}=read(key)
    for(const a of games.filter(t=>['counter','wings'].includes(t.q.mode))){
      const {map,seat,proposals}=p.tasks.find(t=>t.map.i===a.i&&t.seat===a.seat)
      const {original}=proposals.find(t=>t.q.mode===a.q.mode)
      jobs.push({key,map,seat,original,risk:p.risk,mode:a.q.mode,arm:a.arm,link:a.link})
    }
  }
  return jobs
}
if(!isMainThread&&workerData===tag){
  const M=native()
  installKnownForts(M)
  const mask=observer(M)
  const jobs=input()
  batch(url,tag,null,j=>{
    const {key,map,seat,original,risk,mode,arm,link}=jobs[j]
    const base=join(root,'../cairn/fit',risk),m=get(base,'model')
    assert.equal(digest(m),get(base,'summary').model)
    const saved=verified(join(root,key),key,map,seat,arm)
    assert.equal(saved.link,link)
    const one=game(M,mask,map,seat,(P,ctx,base,record)=>{
      const opening=originalTurn(P,ctx,base,record,m,original)
      return afterKill(P,ctx,base,record,m,opening,mode)
    })
    assert.equal(digest(one),digest(saved.one),'Changed decisions '+map.i+'/'+seat)
    assert.deepEqual(check(M,map,one,seat),saved.receipt)
    const d=one.data
    return {key,arm,i:map.i,seat,mode,link,commands:d.trace.length,hash:d.hash,won:d.result.winner===seat}
  })
}
if(import.meta.main&&isMainThread){
  const jobs=input(),plan={revision,archives,engine:environment(),input:digest(jobs)}
  const key=digest(plan),dir=join(root,'parity',key)
  const verify=process.argv.includes('--verify')||existsSync(join(dir,'summary.json')),release=verify?()=>{}:lock(dir)
  try{
    write(dir,'plan',plan,verify)
    console.log({key,jobs:jobs.length,pid:process.pid})
    const records=await batch(url,tag,jobs.map((_,i)=>i),null,2)
    const s={key,hash:digest(records),matched:records.length,commands:records.reduce((a,t)=>a+t.commands,0),
      modes:Object.fromEntries([...Map.groupBy(records,t=>t.mode)].map(([k,v])=>[k,{n:v.length,won:v.filter(t=>t.won).length}]))}
    write(dir,'records',records,verify)
    write(dir,'summary',s,verify)
    console.log(JSON.stringify(s))
  }finally{release()}
}
