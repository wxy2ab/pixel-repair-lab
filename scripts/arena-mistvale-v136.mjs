// Fixed opponent per panel. One contender, rotating through all seats.
import assert from 'node:assert/strict'
import {workerData} from 'node:worker_threads'
import {maps} from './mistvale-v131-maps.mjs'
import {match} from './arena-mistvale-v13.mjs'
import {playFFA} from './mistvale-free-for-all.mjs'
import {batch,sha,src,rows,output} from './mistvale-parallel.mjs'
import {policyDigest} from './arena-mistvale-v135.mjs'
const file=new URL(import.meta.url)
export const path=k=>new URL('../training/mistvale/q-v136/'+k,file)
export const read=k=>rows(path(k+'.jsonl'))
export const json=k=>JSON.parse(src(path(k+'.json')))
export const write=(k,obj)=>output(path(k+'.json'),JSON.stringify(obj,null,2)+'\n')
export const lines=data=>data.map(t=>JSON.stringify(t)+'\n').join('')
export const won=t=>t.result.winner===t.seat
export const timeout=t=>t.result.reason==='timeout'
export const opp=k=>['transfer','war','dev'].includes(k)?'v124':'v131'
const old={replay:'replay',prior:'fresh',head:'head',war:'war'}
export const reference=k=>Object.hasOwn(old,k)?'../q-v135/'+old[k]+'/final':k+'/base'
export function schedule(key){
  if(Object.hasOwn(old,key))return read(reference(key)).map(({config,i,seat})=>({config,i,seat}))
  const start={camp:1700,league:1740,dev:1780,fresh:1820,transfer:1860,check:1900,advanced:1940}[key]
  assert.ok(start,'Unknown panel')
  const tasks=[]
  for(const n of [2,3,4]){
    const panels=maps(['fresh','transfer','check'].includes(key)?'test':'dev',n,key==='fresh'?48:24,start*12)
    for(const [i,c] of panels.entries()){
      const config={...c,seed:start*1e6+(n-2)*1e7+(i*5474291+3749297)%1e7}
      if(c.townLimits?.actions===1&&i>=12&&i%6!==2)config.fog=i%6===0?'off':'partial'
      for(let seat=0;seat<n;seat++)tasks.push({config,i,seat})
    }
  }
  return tasks
}
export function digest(arm){
  const sources=arm==='base'?[]:['tools','assault',...(arm==='final'?['weights','policy']:[])]
  return sha([policyDigest('final'),...['135-observation',...sources.map(k=>'136-'+k)]
    .map(k=>src(new URL('../games/mistvale/v'+k+'.js',file)))].join('\n'))
}
const worker=workerData?.startsWith('arena136/')
async function main(){
  const [key,arm,n]=worker?workerData.split('/').slice(1):process.argv.slice(2)
  const rival=opp(key),jobs=schedule(key),id=key+'/'+arm
  const candidate=/^pass(\d+)-(\w+)$/.exec(arm)
  const model=candidate&&json('fit/pass-'+candidate[1])
  const hash=candidate?sha(digest(arm)+JSON.stringify(model)+src(new URL('../games/mistvale/v136-policy.js',file))):digest(arm)
  const {M}=await import(arm==='base'?'./mistvale-v135-runtime.mjs':arm==='final'?'./mistvale-v136-runtime.mjs':'./mistvale-v136-trials.mjs')
  if(candidate){
    assert.equal(key,'advanced')
    assert.ok(model.candidates[candidate[2]])
    await import('../games/mistvale/v136-policy.js')
  }
  const play=job=>{
    const actions={}
    const track=key=>actions[key]=(actions[key]??0)+1
    const api=Object.assign(Object.create(M),{
      v12dTurn:s=>rival==='v124'?M.v12dTurn(s):M.v131Turn(s),
      v13Turn:s=>arm==='base'?M.v135Turn(s):arm==='final'?M.v136Turn(s,{...M.v136Model,track}):
        candidate?M.v136Turn(s,{...M.v136Model,weights:model.weights,policy:model.candidates[candidate[2]],track}):
        M.v136Trial(s,arm,track)
    })
    return {...match(job,{M:api,playFFA}),actions}
  }
  const data=process.argv.includes('--summary')?read(id):await batch(file,'arena136/'+id+'/'+n+'/'+hash,jobs,play,n)
  if(!data)return
  assert.equal(data.length,jobs.length)
  const terrain=new Set()
  for(const [j,t] of data.entries()){
    const {i,config,seat,result:r}=t
    assert.deepEqual({i,config,seat},jobs[j])
    if(seat){
      assert.equal(t.terrainHash,data[j-seat].terrainHash)
      assert.equal(t.openingHash,data[j-seat].openingHash)
    }else{
      assert.ok(!terrain.has(t.terrainHash))
      terrain.add(t.terrainHash)
    }
    if(r.winner===null)assert.equal(r.reason,'timeout')
    else assert.ok(r.reason==='expedition'&&r.city[r.winner].complete&&r.outAt.every((x,k)=>(x===null)===(k===r.winner)))
  }
  const text=lines(data)
  const meta={id,rival,digest:hash,sha:sha(text),games:data.length,maps:terrain.size,wins:data.filter(won).length,
    timeouts:data.filter(timeout).length,active:data.filter(t=>Object.keys(t.actions).length).length}
  output(path(id+'.jsonl'),text)
  write(id,meta)
  console.log(meta)
}
if(worker||import.meta.main)await main()
