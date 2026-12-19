// Replay the full hidden game in a separate labeling pass. For held-out
// teams the predictor must commit outputs for ALL frames before this pass.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {isMainThread,workerData} from 'node:worker_threads'
import {parseArgs} from 'node:util'
import {digest,read} from './mistvale-v13-auto-jobs.mjs'
import {version,packed,compress} from './mistvale-evolution-jobs.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {batch} from './mistvale-parallel.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {roster,frames} from './mistvale-evolution-rendezvous-observe.mjs'
import {clashes,nextClash} from './mistvale-evolution-rendezvous-labels.mjs'

const revision=version([import.meta.url,'mistvale-evolution-rendezvous-labels.mjs'])
if(workerData===revision){
  const M=runtime()
  await batch(new URL(import.meta.url),revision,null,r=>clashes(M,r))
}
export function first(rows,all){
  assert.equal(rows.length,all.length)
  const set=[]
  for(const [j,r] of rows.entries()){
    const {seat}=r,events=all[j]
    const first=events.find(t=>t.actor===seat||t.defender===seat)
    const decisions=[]
    for(const {offset,observation:{round}} of r.frames){
      if(first&&offset>first.offset)break
      const actual=nextClash(events,seat,offset,round)
      if(actual)assert.equal(actual.offset,first.offset)
      decisions.push({offset,round,actual})
    }
    set.push({id:r.id,decisions})
  }
  return set
}
export function outcomes(data){
  const dir=join(data.dir,'outcomes',revision)
  const events=packed(join(dir,'events.json.gz'))
  const set=first(data.rows,events)
  const seal={source:digest(data.seal),events:digest(events),targets:digest(set)}
  assert.deepEqual(seal,read(join(dir,'summary.json')))
  return {dir,set,seal}
}
export async function score(group,{threads=4,verify=false,prediction}={}){
  const data=frames(group)
  if(group!=='train'){
    assert.ok(prediction?.rows&&prediction.source===digest(data.seal))
    assert.equal(prediction.rows.length,data.seal.frames)
    const seal=read(join(prediction.dir,'predictions.json'))
    assert.equal(seal.data,digest(prediction.rows))
    assert.equal(seal.source,prediction.source)
  }
  const dir=join(data.dir,'outcomes',revision)
  const path=join(dir,'events.json.gz')
  const locked=verify||existsSync(join(dir,'summary.json'))
  const release=locked?()=>{}:lock(dir)
  try{
    if(!existsSync(path)||verify){
      if(locked)assert.ok(existsSync(path))
      const db=roster(group)
      assert.deepEqual(db.plan,data.plan)
      const events=await batch(new URL(import.meta.url),revision,db.rows,null,threads)
      if(!locked&&!existsSync(path))compress(path,events)
      assert.equal(digest(packed(path)),digest(events))
    }
    const events=packed(path),set=first(data.rows,events)
    write(dir,'summary',{source:digest(data.seal),events:digest(events),targets:digest(set)},locked)
    console.log(JSON.stringify({dir,frames:set.reduce((n,t)=>n+t.decisions.length,0),...outcomes(data).seal}))
  }finally{release()}
}
if(isMainThread&&import.meta.main){
  const {values:v}=parseArgs({options:{threads:{type:'string',default:'5'},verify:{type:'boolean'}}})
  await score('train',{threads:Number(v.threads),verify:v.verify})
}
