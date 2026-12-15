// Versioned large-map play. A job runs the complete native rules from its
// original opening. Do not allow a seat or a model to see a rival's orders.
import {batch,rows,src,sha,output} from './mistvale-parallel.mjs'
import {maps} from './mistvale-v131-maps.mjs'
import {match} from './arena-mistvale-v13.mjs'
import {playFFA} from './mistvale-free-for-all.mjs'
import {workerData} from 'node:worker_threads'
import assert from 'node:assert/strict'
const file=new URL(import.meta.url)
export const dir=new URL('../training/mistvale/q-v134/',file)
const prefix='v134/'
const worker=workerData?.startsWith(prefix)
const [split,arm,n]=worker?workerData.split('/').slice(1):process.argv.slice(2)
const source=(s)=>new URL('../../q-v133/'+s+'/final.jsonl',new URL('x/',dir))
export function schedule(group){
  if(group==='replay')return rows(source('head')).map(({config,i,seat})=>({config,i,seat}))
  if(group==='dev')return rows(new URL('../q-v133/dev/surge.jsonl',dir)).map(({config,i,seat})=>({config,i,seat}))
  const id={league:1110,war:1150,head:1190,check:1230}[group]
  assert.ok(id)
  let jobs=[]
  for(const sides of [2,3,4]){
    const count=group==='war'?(sides===2?108:60):group==='head'?36:group==='check'?24:36
    for(const [i,base] of maps('dev',sides,count,id*12).entries()){
      const seed=id*1e6+(sides-2)*1e7+(i*3243511+5017123)%1e7
      const config={...base,seed}
      if(config.townLimits?.actions===1&&Math.floor(i/6)%3===1)config.fog=i%6===2?'off':'partial'
      for(let seat=0;seat<sides;seat++){
        if(group==='league'&&seat!==Math.floor(i/6)%sides)continue
        jobs.push({config,i,seat})
      }
    }
  }
  return jobs
}
const v131=k=>['head','league','replay'].includes(k)
async function run(){
  const jobs=schedule(split)
  const summary=process.argv.includes('--summary')
  const prior=['v131','v133'].includes(arm)
  const {M}=await import(prior?'./mistvale-v133-runtime.mjs':'./mistvale-v134-runtime.mjs')
  const play=job=>{
    let interventions=0,attacks=0
    const model=prior?null:{...M.v134Model,...(arm==='final'?{}:{force:arm}),
      track(a){interventions++;attacks+=Number(a.kind==='attack')}}
    const api=Object.assign(Object.create(M),{v13Turn:s=>prior?M[arm+'Turn'](s):M.v134Turn(s,model),
      ...(v131(split)?{v12dTurn:s=>M.v131Turn(s)}:{})})
    return {...match(job,{M:api,playFFA}),interventions,attacks}
  }
  const tag=split+'/'+arm
  const path=ext=>new URL(tag+'.'+ext,dir)
  const data=summary?rows(path('jsonl')):await batch(file,prefix+tag+'/'+n,jobs,play,n)
  if(!data)return
  assert.equal(data.length,jobs.length)
  if(summary)assert.equal(process.argv.at(-1),'--verify')
  const terrain=new Set()
  for(const [j,t] of data.entries()){
    const {i,config,seat,result:r}=t
    assert.deepEqual({i,config,seat},jobs[j])
    if(data[j-1]?.config.seed===config.seed)assert.equal(t.openingHash,data[j-1].openingHash)
    else {assert.ok(!terrain.has(t.terrainHash));terrain.add(t.terrainHash)}
    assert.equal(r.winner===null,['draw','timeout'].includes(r.reason))
    if(r.winner!==null)assert.ok(r.reason==='expedition'&&r.city[r.winner].complete)
  }
  const encoded=data.map(g=>JSON.stringify(g)+'\n').join('')
  const meta={tag,opponent:v131(split)?'v131':'v124',maps:terrain.size,games:data.length,
    wins:data.filter(g=>g.result.winner===g.seat).length,timeouts:data.filter(g=>g.result.reason==='timeout').length,
    affected:data.filter(g=>g.interventions>0).length,sha:sha(encoded)}
  output(path('jsonl'),encoded)
  output(path('json'),JSON.stringify(meta,null,2)+'\n')
  console.log(JSON.stringify(meta))
}
if(import.meta.main||worker)await run()
