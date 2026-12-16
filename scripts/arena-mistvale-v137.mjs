import assert from 'node:assert/strict'
import {workerData} from 'node:worker_threads'
import {match} from './arena-mistvale-v13.mjs'
import {playFFA} from './mistvale-free-for-all.mjs'
import {batch,sha} from './mistvale-parallel.mjs'
import {hash,json,panel,read,rival,save,schedule,summary,baselinePath} from './mistvale-v137-panels.mjs'
import {M} from './mistvale-v136-runtime.mjs'
const file=new URL(import.meta.url),worker=workerData?.startsWith('arena137/')
export const releaseHash=()=>hash(['operations','sequence','company','weights','policy'])
export async function driver(key,arm){
  if(arm==='fixed'){
    assert.equal(key,'final')
    await import('./learn-mistvale-v137.mjs')
    return {fixed:true,digest:hash(['operations','sequence','company'])}
  }
  const release=arm==='final'||arm==='rethink'
  if(release){
    await import('./mistvale-v137-runtime.mjs')
    return {weights:M.v137Weights,digest:releaseHash(),reconsider:arm==='rethink'}
  }
  assert.equal(key,'dev')
  const data=json('fit/model')
  assert.equal(data.digest,hash(['operations','sequence','company','policy']))
  assert.ok(Object.hasOwn(data.profiles,arm))
  for(const m of ['operations','sequence','company','policy'])await import('../games/mistvale/v137-'+m+'.js')
  const weights={...data.weights,profile:data.profiles[arm]}
  return {weights,digest:sha(data.digest+JSON.stringify(weights)),reconsider:false}
}
export function battle(job,options,enemy){
  const actions={},trace=[]
  const model={...M.v137Model,weights:options.weights,memory:M.v137Memory?.(),reconsider:options.reconsider,
    track:key=>actions[key]=(actions[key]??0)+1,trace:t=>trace.push(t)}
  // Single strongest school program without score, timing or history.
  function fixed(s){
    const {round}=s,base=M.v135Turn(s)
    const plan=round>=16&&round<16+M.v137Duration('reserveCorps')?'reserveCorps':'base'
    const start=plan==='base'?round:16,arm=M.v137Step(plan,round-start)
    const driver=M.v137Execute(s,base,plan,round-start,model.track)
    trace.push({round,start,plan,arm,pause:plan!=='base'&&driver===base})
    return driver
  }
  const api=Object.assign(Object.create(M),{v13Turn:options.fixed?fixed:s=>M.v137Turn(s,model),
    v12dTurn:enemy==='v131'?s=>M.v131Turn(s):s=>M.v135Turn(s)})
  return {...match(job,{M:api,playFFA}),trace,actions}
}
export function validate(t,b,job,reconsider){
  const {i,config,seat}=t
  assert.deepEqual({i,config,seat},job)
  assert.equal(t.terrainHash,b.terrainHash)
  assert.equal(t.openingHash,b.openingHash)
  if(!Object.keys(t.actions).length)assert.equal(t.actionsSHA256,b.actionsSHA256)
  for(const [i,tick] of t.trace.entries()){
    const {start,round,plan,arm}=tick
    assert.equal(round,i+1)
    assert.equal(arm,M.v137Step(plan,round-start))
    if(plan==='base')continue
    assert.ok(arm!=='base'&&start<=round)
    if(!reconsider&&round>start)assert.equal(plan,t.trace[i-1].plan)
  }
}
async function main(){
  const [key,arm,n]=worker?workerData.split('/').slice(1):process.argv.slice(2)
  const options=await driver(key,arm),jobs=schedule(key)
  const enemy=rival(key),base=panel(baselinePath(key)),id=key+'/'+arm
  const simulate=job=>battle(job,options,enemy)
  const data=process.argv.includes('--summary')?read(id):await batch(file,
    ['arena137',key,arm,n,options.digest].join('/'),jobs,simulate,n)
  if(!data)return
  assert.equal(data.length,jobs.length)
  for(const [i,t] of data.entries())validate(t,base[i],jobs[i],options.reconsider)
  console.log(save(id,data,{id,rival:enemy,digest:options.digest,...summary(data),
    active:data.filter(t=>Object.keys(t.actions).length).length}))
}
if(worker||import.meta.main)await main()
