// Exploratory replication after observing a duel regression. No fitting:
// three frozen policies play both seats on 30 new city and 30 new war maps.
import {workerData} from 'node:worker_threads'
import assert from 'node:assert/strict'
import {M} from './mistvale-v138-runtime.mjs'
import {playFFA} from './mistvale-v138-ffa.mjs'
import {match} from './arena-mistvale-v13.mjs'
import {prior,load} from './arena-mistvale-v138.mjs'
import {batch} from './mistvale-parallel.mjs'
import {paired} from './mistvale-v131-paired.mjs'
import {json,read,save,sample,panel,summary} from './mistvale-v138-maps.mjs'

const file=new URL(import.meta.url),worker=workerData?.startsWith('opening138/')
const pre=json('fit/3').weights
export function boards(){
  const jobs=[],counts={city:0,war:0}
  for(let i=0;jobs.length<120;i++){
    const {config}=sample('replication',i)
    if(config.sides!==2||counts[config.mode]>=30)continue
    counts[config.mode]++
    for(const seat of [0,1])jobs.push({i,config,seat})
  }
  return jobs
}
function play(job,kind){
  let engaged=false
  const choose=x=>{
    if(x.foes>0)engaged=true
    const w=kind==='pre'||kind==='contact'&&!engaged?pre:M.v138Weights
    return M.v138Pick(x,w)
  }
  const model={choose,memory:{}}
  const api=Object.assign(Object.create(M),{v12dTurn:s=>prior(s,'v135'),v13Turn:s=>M.v138Turn(s,model)})
  return match(job,{M:api,playFFA})
}
function experiment(job){
  const pre=play(job,'pre'),final=play(job,'final'),contact=play(job,'contact')
  const {terrainHash,openingHash}=pre
  return {...job,openingHash,terrainHash,pre,final,contact}
}
function stats(rows){
  const pre=rows.map(t=>t.pre),final=rows.map(t=>t.final),contact=rows.map(t=>t.contact)
  return {pre:summary(pre),final:summary(final),contact:summary(contact),finalVsPre:paired(final,pre).all,
    contactVsPre:paired(contact,pre).all,contactVsFinal:paired(contact,final).all}
}
function drift(){
  const prefix=panel('repair/2').flatMap(t=>t.root.seq.map(r=>r[1]))
  const describe=a=>({n:a.length,changed:a.filter(x=>M.v138Pick(x,pre)!==M.v138Pick(x,M.v138Weights)).length})
  return {before15:describe(prefix.filter(x=>x.round<15)),later:describe(prefix.filter(x=>x.round>=15))}
}
if(worker||import.meta.main){
  const n=worker?workerData.split('/')[1]:process.argv[2]
  const digest=await load('final'),key='control/opening',jobs=boards()
  const data=process.argv.includes('--summary')?read(key):await batch(file,'opening138/'+n+'/'+digest,jobs,experiment,n)
  if(data){
    assert.deepEqual(data.map(({i,config,seat})=>({i,config,seat})),jobs)
    const result={digest,drift:drift(),all:stats(data),city:stats(data.filter(t=>t.config.mode==='city')),
      war:stats(data.filter(t=>t.config.mode==='war'))}
    save(key,data,result)
    console.log(result.all)
  }
}
