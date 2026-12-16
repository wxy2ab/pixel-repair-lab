import assert from 'node:assert/strict'
import {workerData} from 'node:worker_threads'
import {M} from './mistvale-v139-runtime.mjs'
import {playFFA} from './mistvale-v138-ffa.mjs'
import {match} from './arena-mistvale-v13.mjs'
import {batch} from './mistvale-parallel.mjs'
import {summary} from './mistvale-v138-maps.mjs'
import {save,read,hash} from './mistvale-v1310-data.mjs'
import {opponent,schedule} from './mistvale-v1310-league.mjs'
export {schedule}
const file=new URL(import.meta.url),worker=workerData?.startsWith('league1310/')

export async function load(arm){
  if(arm==='base')return hash()
  assert.equal(arm,'final')
  await import('./mistvale-v1310-runtime.mjs')
  return hash('pairs','policy','weights')
}

// On a full V13.9 self-play board, every observer can share a single
// physical game. Collect every seat's orders and private trace separately.
function observe(stats,s,a){
  if(stats.firstContact===null&&s.units.some(u=>u.side))stats.firstContact=s.round
  stats.hires+=+(a.kind==='recruit')
  stats.builds+=+['build','upgrade','capital'].includes(a.op)
  stats.trade+=+['buy','sell'].includes(a.op)
  stats.attacks+=+(a.kind==='attack')
  stats.skills+=+(a.kind==='skill')
  stats.items+=+['use','equip'].includes(a.kind)
}
export function battle(job,key,arm,shared=false){
  if(shared)assert.ok(key==='head'&&arm==='base')
  const seats=job.config.races.map((_,seat)=>{
    const trace=[],events={},stats={firstContact:null,hires:0,builds:0,trade:0,attacks:0,skills:0,items:0}
    const model={...(seat===job.seat&&arm==='final'?M.v1310Model:M.v139Model),memory:{},
      track:k=>events[k]=(events[k]??0)+1,trace:f=>trace.push(f)}
    return {trace,events,stats,model}
  })
  const previous=v=>M.v139Turn(v,seats[v.seat].model)
  const api=Object.assign(Object.create(M),{
    v12dTurn:key==='head'?previous:v=>M.v135Turn(v),
    v13Turn:arm==='base'?previous:v=>M.v1310Turn(v,seats[v.seat].model)})
  function observeAll(c,players,onTurn,onAction){
    return playFFA(c,players,onTurn,(s,i,a)=>{
      onAction(s,i,a)
      observe(seats[i].stats,s,a)
    })
  }
  const t=match(job,{M:api,playFFA:shared?observeAll:playFFA})
  const {events,trace,stats}=seats[job.seat]
  if(!shared)return {...t,events,trace}
  assert.deepEqual(stats,t.stats)
  return seats.map(({events,trace,stats},seat)=>({...t,seat,stats,events,trace}))
}

if(worker||import.meta.main){
  const [key,arm,n]=worker?workerData.split('/').slice(1):process.argv.slice(2)
  const digest=await load(arm),jobs=schedule(key),id=key+'/'+arm
  const shared=key==='head'&&arm==='base'
  const run=shared?jobs.filter(t=>!t.seat):jobs
  const replay=process.argv.includes('--summary')
  const rows=replay?read(id):await batch(file,['league1310',key,arm,n,digest].join('/'),run,
    t=>battle(t,key,arm,shared),n)
  if(rows){
    const all=shared&&!replay?rows.flat():rows
    assert.deepEqual(all.map(({config,i,seat})=>({i,seat,config})),jobs)
    const meta=save(id,all,{digest,arm,rival:opponent(key),simulations:run.length,...summary(all)})
    console.log(id,'verified',meta.games,'seats',meta.simulations,'simulations',meta.sha)
  }
}
