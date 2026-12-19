// Offline post-game features. Do not import into the deployed policy.
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {isMainThread,workerData} from 'node:worker_threads'
import {batch} from './mistvale-parallel.mjs'
import {get} from './mistvale-evolution-pivot-source.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {native} from './mistvale-evolution-toll-eval-control.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {home,names} from './mistvale-evolution-bay-complete.mjs'
import {encounter} from './mistvale-evolution-harbor-contact.mjs'
import {data,load} from './mistvale-evolution-bay-data.mjs'
const url=new URL(import.meta.url)
const revision=version([url.href,'mistvale-evolution-harbor-contact.mjs','mistvale-evolution-bay-data.mjs'])
const tag='bay-contact/'+revision
const dir=join(home,'contacts',revision)
export function records(index){
  const b=load(index),d=get(dir,'batch-'+index)
  assert.deepEqual([d.index,d.revision,d.source,d.hash],[index,revision,b.hash,digest(d.contact)])
  assert.equal(b.rows.length,d.contact.length)
  return b.rows.map((t,j)=>{
    const {i,seat,contact}=d.contact[j]
    assert.deepEqual([i,seat],[t.i,t.seat])
    return {...t,contact}
  })
}
if(!isMainThread&&workerData===tag){
  const M=native()
  installKnownForts(M)
  await batch(url,tag,null,({index,verify})=>{
    const source=load(index),db=data(index)
    const label='batch-'+index
    if(verify||!existsSync(join(dir,label+'.json'))){
      const contact=source.rows.map(({i,seat,links,results})=>{
        const map=db.maps.find(m=>m.i===i)
        const src={proof:{row:{config:map.config,seat}}},contact={},cache=new Map()
        for(const a of ['base',...names]){
          const g=db.load(map,a==='base'?null:seat,a)
          const d=g.one.data
          assert.deepEqual([g.link,d.hash],[links[a],results[a].hash])
          if(!cache.has(d.hash))cache.set(d.hash,encounter(M,src,d))
          contact[a]=cache.get(d.hash)
        }
        return {i,seat,contact}
      })
      write(dir,label,{revision,index,source:source.hash,hash:digest(contact),contact},verify)
    }
    return {index,hash:digest(records(index).map(r=>r.contact))}
  })
}
if(import.meta.main&&isMainThread){
  const verify=process.argv.includes('--verify')
  const jobs=Array.from({length:21},(_,i)=>({index:i+43,verify}))
  const results=await batch(url,tag,jobs,null,Number(process.env.HARBOR_WORKERS||2))
  write(dir,'summary',{revision,results},verify)
  console.log(JSON.stringify({revision,n:results.length}))
}
