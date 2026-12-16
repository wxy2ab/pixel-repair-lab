import assert from 'node:assert/strict'
import {workerData} from 'node:worker_threads'
import {match} from './arena-mistvale-v13.mjs'
import {maps} from './mistvale-v131-maps.mjs'
import {playFFA} from './mistvale-free-for-all.mjs'
import {batch,sha,src} from './mistvale-parallel.mjs'
import {M} from './mistvale-v137-runtime.mjs'
import {schedule,read,panel,save,summary} from './mistvale-v137-panels.mjs'
import {releaseHash} from './arena-mistvale-v137.mjs'
const file=new URL(import.meta.url)
const worker=workerData?.startsWith('relay137/')
const game=m=>new URL('../games/mistvale/v137-'+m+'.js',file)
export const version=arm=>sha([releaseHash(),src(game('relay')),arm,arm==='final'?src(game('relay-weights')):''].join('/'))
export function boards(){
  const jobs=[]
  for(const n of [2,3,4])for(const [i,c] of maps('test',n,36,2820*12).entries()){
    const seed=1850000000+(n-2)*4083000+(i*1937799+3745821)%4000000
    const config={...c,seed}
    if(i>=24){
      config.size=4
      config.fog='all'
      config.victory='eliminate'
      config.townLimits=i%2?{actions:1,trade:1}:{actions:2,trade:1,build:1,train:1,craft:1}
    }
    for(let seat=0;seat<n;seat++)jobs.push({i,config,seat})
  }
  return jobs
}
export function school(){
  const games=panel('school/base')
  for(const row of panel('school/reserveCorps'))games[row.index]={...games[row.index],...row}
  return games
}
export function play(job,arm){
  const actions={},choices=[],trace=[]
  const model={...M.v137bModel,fixed:arm==='final'?undefined:arm,memory:{},
    track:k=>actions[k]=(actions[k]??0)+1,decision:v=>choices.push(v),trace:v=>trace.push(v)}
  const prev={...M.v137Model,memory:M.v137Memory()}
  const api=Object.assign(Object.create(M),{v12dTurn:s=>M.v135Turn(s),v13Turn:s=>
    arm==='base'?M.v135Turn(s):arm==='old'?M.v137Turn(s,prev):M.v137bTurn(s,model)})
  return {...match(job,{M:api,playFFA}),actions,choices,trace}
}
export const training=['advance','supply','pressure']
async function main(){
  const [arm,n]=worker?workerData.split('/').slice(1):process.argv.slice(2)
  const train=training.includes(arm)
  assert.ok(train||['base','old','reserveCorps','final'].includes(arm))
  if(arm==='final')await import(game('relay-weights'))
  await import(game('relay'))
  const id='relay/'+arm,digest=version(arm)
  const tasks=train?schedule('school'):boards()
  const baseline=train?panel('school/base'):null
  const start=arm==='advance'?12:21
  const jobs=train?tasks.filter((_,i)=>baseline[i].frames.length>=16||arm==='advance'&&baseline[i].frames.length>=12):
    arm==='base'?tasks.filter(t=>!t.seat):tasks
  const run=job=>play(job,arm)
  const raw=process.argv.includes('--summary')?read(id):await batch(file,
    ['relay137',arm,n,digest].join('/'),jobs,run,n)
  if(!raw)return
  const rows=arm==='base'&&!process.argv.includes('--summary')?raw.flatMap(t=>t.config.races.map((_,seat)=>({...t,seat}))):raw
  // Only the simulated observer's counters are available in self play.
  if(arm==='base')for(const t of rows)delete t.stats
  const ref=train?school():null
  const complete=train?ref.slice():rows
  let j=0
  for(const [i,job] of tasks.entries()){
    if(train&&!jobs.includes(job))continue
    const t=rows[j++]
    assert.deepEqual({i:t.i,seat:t.seat,config:t.config},job)
    if(train){
      assert.equal(t.openingHash,ref[i].openingHash)
      const choice=t.choices.find(c=>c.round===start)
      if(!choice)assert.equal(t.actionsSHA256,ref[i].actionsSHA256)
      else assert.equal(choice.choice,arm)
      complete[i]=t
    }
  }
  assert.equal(j,rows.length)
  console.log(save(id,rows,{id,digest,simulations:jobs.length,...summary(complete)}))
}
if(worker||import.meta.main)await main()
