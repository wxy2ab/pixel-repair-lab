// The parent league verifies the initial combat stream inside combine(),
// then omits it from rows.json. Restore it from the signed control, never
// from an alternative trajectory. Read-only on all native game files.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {isMainThread,workerData} from 'node:worker_threads'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {version,packed} from './mistvale-evolution-jobs.mjs'
import {batch} from './mistvale-parallel.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {get} from './mistvale-evolution-pivot-source.mjs'
import {native,check} from './mistvale-evolution-toll-eval-control.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {encounter} from './mistvale-evolution-harbor-contact.mjs'
import {setup,merge} from './mistvale-evolution-harbor-family.mjs'
import {home} from './mistvale-evolution-harbor-games.mjs'

const url=new URL(import.meta.url)
const revision=version([url.href,'mistvale-evolution-harbor-family.mjs',
  'mistvale-evolution-harbor-contact.mjs','mistvale-evolution-harbor-league.mjs'])
const tag='harbor-recover/'+revision
function read(file,request){
  const t=packed(file)
  assert.equal(t.request,request)
  assert.equal(t.link,digest([request,t.one,t.receipt]))
  return t
}
export function restore(rows,dir,source,maps,weights){
  const controls=new Map()
  for(const map of maps){
    const job={map,arm:'base',seat:null}
    const record=read(join(dir,'base',map.i+'-all.json.gz'),digest([source,job,weights]))
    controls.set(map.i,record)
  }
  return rows.map(t=>{
    const {one,link}=controls.get(t.i)
    assert.equal(link,t.links.base)
    assert.deepEqual(terminal(one.data,t.seat),t.results.base)
    return {...t,combat:one.data.combat}
  })
}
if(!isMainThread&&workerData===tag){
  const M=native()
  installKnownForts(M)
  await batch(url,tag,null,({dir,key,job,verify})=>{
    const {map,name,seat}=job,{index,i,config}=map
    // The family key already includes the weights digest. Only the older
    // league protocol adds it a second time to the individual request.
    const req=digest([key,job])
    const {one,receipt,link}=read(join(dir,name,i+'-'+seat+'.json.gz'),req)
    const data=one.data
    if(verify)assert.deepEqual(check(M,map,one,seat),receipt)
    const contact=encounter(M,{proof:{row:{config,seat}}},data)
    return {index,i,seat,name,combat:data.combat,link,score:terminal(data,seat),contact,
      repairs:data.repairs.filter(t=>t.seat===seat).length}
  })
}

export async function run(verify=false,readyOnly=false){
  const {dir,key,jobs,plan,rows:old}=setup()
  assert.deepEqual(get(dir,'plan'),plan)
  assert.equal(digest(plan),key)
  assert.equal(digest(get(dir,'weights')),plan.weights)
  const parent=join(home,'league',plan.source)
  const p=get(parent,'plan')
  assert.equal(digest(p),plan.source)
  assert.equal(digest(old),plan.controls)
  assert.equal(p.weights,plan.weights)
  const controls=restore(old,parent,plan.source,p.maps,p.weights)
  const saved=join(dir,'recheck',revision),all=[]
  for(const [index,group] of Map.groupBy(jobs,t=>t.map.index)){
    const file='batch-'+index
    if(readyOnly&&!group.every(({map,seat,name})=>existsSync(join(dir,name,map.i+'-'+seat+'.json.gz'))))break
    let row
    if(!verify&&existsSync(join(saved,file+'.json'))){
      row=get(saved,file)
      assert.equal(row.key,key)
      assert.equal(row.hash,digest(row.results))
      for(const [j,job] of group.entries()){
        const t=read(join(dir,job.name,job.map.i+'-'+job.seat+'.json.gz'),digest([key,job]))
        assert.equal(t.link,row.results[j].link)
      }
    }else{
      const results=await batch(url,tag,group.map(job=>({job,key,dir,verify})),
        null,Number(process.env.HARBOR_WORKERS||2))
      row={key,hash:digest(results),results}
      write(saved,file,row,verify)
    }
    all.push(...row.results)
    console.log(JSON.stringify({index,through:all.length,hash:row.hash}))
  }
  if(readyOnly)return
  assert.equal(all.length,jobs.length)
  const rows=merge(controls,all)
  const summary={key,revision,hash:digest(rows),controls:digest(controls),n:all.length,
    repairs:all.reduce((n,t)=>n+t.repairs,0)}
  write(dir,'rows',rows,verify)
  write(dir,'summary',summary,verify)
  console.log(JSON.stringify(summary))
}
if(isMainThread&&import.meta.main)await run(process.argv.includes('--verify'),process.argv.includes('--ready'))
