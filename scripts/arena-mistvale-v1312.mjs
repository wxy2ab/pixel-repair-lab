// New rotations and a separately labelled replay of the previous league.
// Do not expose the tested policy to the other seats' private observations.
import assert from 'node:assert/strict'
import {workerData} from 'node:worker_threads'
import {M} from './mistvale-v1311-runtime.mjs'
import {playFFA} from './mistvale-v138-ffa.mjs'
import {match} from './arena-mistvale-v13.mjs'
import {batch,sha,src} from './mistvale-parallel.mjs'
import {summary} from './mistvale-v138-maps.mjs'
import {save,read,hash,json} from './mistvale-v1312-data.mjs'
import {observer,usage} from './arena-mistvale-v1311.mjs'
import * as fresh from './mistvale-v1312-league.mjs'
import * as old from './mistvale-v1311-league.mjs'
const file=new URL(import.meta.url),worker=workerData?.startsWith?.('league1312/')
export const league=key=>key.startsWith('old-')?old:fresh
export const schedule=key=>league(key).schedule(key.replace('old-',''))
export const opponent=key=>league(key).opponent(key.replace('old-',''))
let pilotWeights
export async function load(arm){
  if(arm==='pilot'){
    await import('./mistvale-v1312-runtime.mjs')
    pilotWeights=json('pilot').weights
    return sha(src(file)+hash('pairs','growth','policy')+JSON.stringify(pilotWeights))
  }
  if(arm==='final')await import('./mistvale-v1312-runtime.mjs')
  else assert.equal(arm,'base')
  return sha(src(file)+(arm==='base'?hash():hash('pairs','growth','policy','weights')))
}
export function battle(job,key,arm,shared=false){
  if(shared)assert.ok(key==='head'&&arm==='base')
  const versions=job.config.races.map((_,i)=>i===job.seat?
    (arm==='base'?'v1311':'v1312'):opponent(key))
  const seats=versions.map((v,i)=>observer(i,M[v+'Model']))
  if(arm==='pilot')seats[job.seat].model.weights=pilotWeights
  const pilot=v=>M[versions[v.seat]+'Turn'](v,seats[v.seat].model)
  const api=Object.assign(Object.create(M),{v12dTurn:pilot,v13Turn:pilot})
  const m=match(job,{M:api,playFFA:(c,players,start,step)=>playFFA(c,players,
    (s,i,d)=>{seats[i].begin();start(s,i,d)},
    (s,i,a)=>{seats[i].observe(s,a);step(s,i,a)})})
  assert.deepEqual(seats[job.seat].row.stats,m.stats)
  const views=seats.map(s=>s.row)
  const entry=row=>({...m,...row})
  return shared?views.map(entry):entry(views[job.seat])
}
if(worker||import.meta.main){
  const [key,arm,n]=worker?workerData.split('/').slice(1):process.argv.slice(2)
  const digest=await load(arm),jobs=schedule(key),id=key+'/'+arm
  const shared=key==='head'&&arm==='base'
  const tasks=shared?jobs.filter(t=>!t.seat):jobs
  const replay=process.argv.includes('--summary')
  const rows=replay?read(id):await batch(file,['league1312',key,arm,n,digest].join('/'),tasks,
    t=>battle(t,key,arm,shared),n)
  if(rows){
    const all=shared&&!replay?rows.flat():rows
    assert.deepEqual(all.map(({config,i,seat})=>({i,seat,config})),jobs)
    const meta=save(id,all,{digest,arm,rival:opponent(key),simulations:tasks.length,...summary(all),usage:usage(all)})
    console.log(id,meta.games,'seats',meta.wins,'wins',meta.timeouts,'timeouts')
  }
}
