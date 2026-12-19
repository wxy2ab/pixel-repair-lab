// Change the initial combat stream, not the map or hidden observations.
// Both players choose their actions from scratch, including whether an edit
// is available at all. Stream zero is a provenance check, excluded from rates.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {isMainThread,workerData} from 'node:worker_threads'
import {parseArgs} from 'node:util'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {batch} from './mistvale-parallel.mjs'
import {packed,compress,version} from './mistvale-evolution-jobs.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {arms,block,setup,direct,home} from './mistvale-evolution-horizon-games.mjs'

const revision=version([import.meta.url]),tag='horizon-streams/'+revision
const dest=(dir,stream,arm)=>join(dir,stream+'-'+arm+'.json.gz')
if(workerData===tag){
  const env=setup(true),M=runtime()
  installKnownForts(M)
  await batch(new URL(import.meta.url),tag,null,({task,arm,stream,dir,key})=>{
    const data=direct(M,env.get(task).proof,{version:4,tree:{arm}},stream)
    const file=dest(dir,stream,arm)
    assert.ok(!existsSync(file))
    compress(file,{data,link:digest([key,stream,arm,data])})
    return data.hash
  })
}

export async function audit({i,seat,arm,streams=8,threads=2,verify=false}){
  assert.ok(arms.includes(arm)&&[i,seat,streams,threads].every(Number.isSafeInteger))
  assert.ok(i>=0&&i<72&&seat>=0&&streams>=1&&streams<=128&&threads>0&&threads<=16)
  const env=setup(),j=Math.floor(i/3)
  const control=block(j,env)
  const task=env.plan.tasks.find(t=>t.i===i&&t.seat===seat)
  assert.ok(task)
  const ref=control.rows.find(r=>r.i===i&&r.seat===seat)
  const {base}=env.get(task)
  const config={revision,source:env.key,control:control.hash,task,arm}
  const dir=join(home,'streams',revision,i+'-'+seat+'-'+arm)
  const key=digest(config)
  const release=verify?()=>{}:lock(dir)
  try{
    write(dir,'plan',config,verify)
    const todo=[]
    for(let stream=0;stream<=streams;stream++)for(const name of ['keep',arm]){
      if(!existsSync(dest(dir,stream,name)))todo.push({dir,key,task,arm:name,stream})
    }
    if(todo.length){
      assert.ok(!verify&&!existsSync(join(dir,'through-'+streams+'.json')))
      await batch(new URL(import.meta.url),tag,todo,null,threads)
    }
    const pairs=Array.from({length:streams+1},(_,stream)=>{
      const read=name=>{
        const {link,data}=packed(dest(dir,stream,name))
        assert.equal(link,digest([key,stream,name,data]))
        assert.equal(data.combat,(base.combat+Math.imul(stream,0x9e3779b9))>>>0)
        assert.equal(data.terrain,ref.terrain)
        const edits=data.events.filter(t=>t.kind==='edit')
        assert.ok(edits.length<=3)
        for(const e of edits)assert.deepEqual(data.trace[e.offset],[seat,e.round,e.action])
        const result=terminal(data,seat)
        if(!stream)assert.equal(result.hash,name==='keep'?ref.original.hash:ref.results[arm].hash)
        return {link,...result,edits}
      }
      const original=read('keep'),treatment=read(arm)
      const stop=treatment.edits[0]?.offset
      if(stop===undefined)assert.equal(original.hash,treatment.hash)
      else{
        const a=packed(dest(dir,stream,'keep')).data.trace,b=packed(dest(dir,stream,arm)).data.trace
        assert.deepEqual(a.slice(0,stop),b.slice(0,stop))
        assert.deepEqual(a[stop],[seat,treatment.edits[0].round,treatment.edits[0].original])
      }
      return {stream,original,treatment}
    })
    const fresh=pairs.slice(1),count=f=>fresh.filter(f).length
    const totals={streams,base:count(r=>r.original.win),changed:count(r=>r.treatment.win),
      gained:count(r=>r.treatment.win&&!r.original.win),lost:count(r=>!r.treatment.win&&r.original.win),
      activated:count(r=>r.treatment.edits.length),repeated:count(r=>r.treatment.edits.length>=2)}
    write(dir,'through-'+streams,{key,pairs,totals},verify)
    console.log(JSON.stringify({dir,totals}))
    return totals
  }finally{release()}
}
if(isMainThread&&import.meta.main){
  const {values:v}=parseArgs({options:{i:{type:'string'},seat:{type:'string'},arm:{type:'string'},
    streams:{type:'string'},threads:{type:'string'},verify:{type:'boolean'}}})
  for(const k of ['i','seat','streams','threads'])if(k in v)v[k]=Number(v[k])
  await audit(v)
}
