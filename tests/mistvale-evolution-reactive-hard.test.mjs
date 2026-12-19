import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {registerHooks} from 'node:module'
import {join} from 'node:path'
import test from 'node:test'
import {M} from '../scripts/mistvale-v13-auto-search.mjs'
import {digest,read} from '../scripts/mistvale-v13-auto-jobs.mjs'
import {root} from '../scripts/mistvale-evolution-jobs.mjs'
import {traceHash} from '../scripts/mistvale-evolution-rescue.mjs'
import {hardBank} from '../scripts/mistvale-evolution-reactive-hard.mjs'

const base=join(root,'training/mistvale/evolution/adaptive/hard')
const restart=join(base,'restart-12')
const options={skip:existsSync(join(restart,'until-15.json'))?false:'Missing hard training archive'}
const label=t=>t.stage+'-'+t.i
const hash='fda681d03a0e8e938fdf15c49d377f79bead16a3a0df0078477bb91086745d35'

test('The 23 original losses retain their exact training traces, outcomes and pools',options,t=>{
  t.mock.method(M,'v1313Turn',()=>assert.fail('Unexpected simulation'))
  const bank=hardBank(),seeds=new Set(),terrain=new Set()
  assert.equal(bank.hash,hash)
  assert.equal(bank.tasks.length,23)
  assert.equal(bank.tasks.filter(t=>t.stage===4).length,12)
  assert.equal(bank.tasks.filter(t=>t.stage===5).length,11)
  const full=read(join(base,'config.json')).tasks
  const solved=new Set(['4-93','4-45','4-75','4-125','5-22','5-21','5-5','5-68'])
  assert.deepEqual(bank.tasks,full.filter(t=>!solved.has(label(t))))
  for(const task of full.filter(t=>solved.has(label(t))))
    assert.throws(()=>bank.load(task),/outside unsolved/)
  for(const task of bank.tasks){
    const input=bank.load(task),{row,pool}=input
    assert.deepEqual(Object.keys(input).sort(),['pool','row'])
    assert.equal(digest(row),task.origin)
    assert.equal(row.i,task.i)
    assert.equal(row.split??'search','search')
    assert.equal(row.root.win,false)
    assert.notEqual(row.root.winner,row.seat)
    assert.equal(traceHash(row.trace),row.root.hash)
    assert.equal(pool.previous.stage,task.stage-1)
    seeds.add(row.config.seed)
    terrain.add(row.terrain)
  }
  assert.equal(seeds.size,23)
  assert.equal(terrain.size,23)
})

test('Worker selection is identical and exposed tasks cannot rewrite the allowlist',options,()=>{
  const bank=hardBank({worker:true})
  assert.equal(bank.hash,hash)
  const task={...bank.tasks[0]}
  for(const patch of [{i:String(task.i)},{stage:String(task.stage)},{stage:6},{origin:'bad'}]){
    assert.throws(()=>bank.load({...task,...patch}),/outside unsolved/)
  }
  bank.tasks[0].origin='bad'
  assert.throws(()=>bank.load(bank.tasks[0]),/outside unsolved/)
  const {pool}=bank.load(task)
  pool.previous.stage=999
  assert.equal(bank.load(task).pool.previous.stage,task.stage-1)
})

test('A changed summary or restart boundary is rejected before any training row loads',options,async()=>{
  // Local module substitution only. No training files are changed.
  const url=new URL('../scripts/mistvale-evolution-reactive-hard.mjs?archive-test',import.meta.url)
  const jobs=JSON.stringify(new URL('./mistvale-v13-auto-jobs.mjs',url).href)
  const storage='data:text/javascript,'+encodeURIComponent(
    'import {read as original} from '+jobs+';export {digest} from '+jobs+';'+
    'export const files=new Map(),read=f=>files.get(f)??original(f)')
  const {files}=await import(storage)
  const hook=registerHooks({resolve(name,context,next){
    if(context.parentURL===url.href&&name==='./mistvale-v13-auto-jobs.mjs')return {shortCircuit:true,url:storage}
    return next(name,context)
  }})
  try{
    const {hardBank:build}=await import(url)
    for(const path of [join(base,'until-12.json'),join(restart,'until-15.json')]){
      const book=read(path)
      book.games.pop()
      files.set(path,book)
      assert.throws(()=>build({worker:true}),/Changed hard training archive/)
      files.clear()
    }
    const config=join(restart,'config.json'),data=read(config)
    data.jobs[0].link='bad'
    files.set(config,data)
    assert.throws(()=>build({worker:true}),/Changed hard training configuration/)
  }finally{hook.deregister()}
})
