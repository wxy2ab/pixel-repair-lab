// Freeze the whole stage-seven search batch, without consulting a fitted
// player, a later stage summary, or the outcomes to select maps.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readdirSync} from 'node:fs'
import {registerHooks} from 'node:module'
import {join} from 'node:path'
import {getEnvironmentData,setEnvironmentData} from 'node:worker_threads'
import {digest,stagePath} from './mistvale-v13-auto-jobs.mjs'
import {root} from './mistvale-evolution-jobs.mjs'

// As in the search kernel, expose the frozen module's existing validators
// in a private instance. Its public adaptiveInput filters solved positions,
// so use the per-row loader only, never the filtered batch.
const url=new URL('./mistvale-evolution-adaptive-input.mjs?river-transfer',import.meta.url).href
const hook=registerHooks({load(id,context,next){
  const mod=next(id,context)
  if(id===url){
    const text=mod.source.toString()
    assert.equal(digest(text.replaceAll('\r\n','\n')),
      'fb6b2faaa7bf2cd0df9d3990abbf18b570e87f29b33066894969c470a099cd01','Training loader changed')
    mod.source=text+'\nexport {versions,training}\n'
  }
  return mod
}})
let api
try{api=await import(url)}finally{hook.deregister()}

const stage=7,count=128
const dir=join(stagePath(join(root,'training/mistvale/evolution/river'),stage),'search')
const archive='dc0ab3565715458a793d23f765909600c50fa30a7d3c11c732ce523b494a8861'
const frozen='bfe83f7e0e4eb376e9d20f584551a138a6716b1aec192050790098ed0affb194'
const cacheKey=import.meta.url+'#'+frozen

function collect(search){
  const tasks=[],seeds=new Set(),terrain=new Set()
  const hash=createHash('sha256').update('[')
  for(let i=0;i<count;i++){
    const {row,json,origin}=search.load(i)
    assert.ok(!seeds.has(row.config.seed)&&!terrain.has(row.terrain),'Repeated search map')
    seeds.add(row.config.seed)
    terrain.add(row.terrain)
    if(i)hash.update(',')
    hash.update(json)
    tasks.push({stage,i,origin})
  }
  assert.equal(hash.update(']').digest('hex'),archive,'Changed stage-seven search batch')
  return tasks
}

export function transferInput({worker=false}={}){
  const revision=api.versions()
  assert.equal(revision.config.maps,count)
  assert.ok(stage>=revision.first)
  const search=api.training(stage,revision)
  assert.deepEqual(readdirSync(dir).filter(n=>n.endsWith('.json.gz')).sort(),
    Array.from({length:count},(_,i)=>i+'.json.gz').sort(),'Incomplete stage-seven search batch')
  // Workers inherit just the task manifest. Check its complete identity and
  // revalidate each assigned row on disk. Standalone workers rescan as needed.
  const tasks=(worker?structuredClone(getEnvironmentData(cacheKey)):undefined)??collect(search)
  const hash=digest({source:search.id,archive,tasks})
  assert.equal(hash,frozen,'Changed stage-seven training input')
  if(!worker)setEnvironmentData(cacheKey,structuredClone(tasks))
  function load({stage:k,i,origin}){
    assert.ok(k===stage&&Number.isSafeInteger(i)&&i>=0&&i<count&&origin===tasks[i].origin,
      'Task outside frozen transfer panel')
    const item=search.load(i)
    assert.equal(item.origin,origin,'Changed training row')
    return {row:item.row,pool:structuredClone(search.pool)}
  }
  return {tasks:structuredClone(tasks),hash,load}
}
