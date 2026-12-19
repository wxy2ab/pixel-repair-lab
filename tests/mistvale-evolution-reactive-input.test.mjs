import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {registerHooks} from 'node:module'
import {join} from 'node:path'
import test from 'node:test'
import {M} from '../scripts/mistvale-v13-auto-search.mjs'
import {digest,read} from '../scripts/mistvale-v13-auto-jobs.mjs'
import {root,packed} from '../scripts/mistvale-evolution-jobs.mjs'
import {reactiveInput} from '../scripts/mistvale-evolution-reactive-input.mjs'

const base=join(root,'training/mistvale/evolution/adaptive')
const file=(panel,name)=>join(base,panel,'games/5-68',name+'.json.gz')
const river='river-6-vs-hard-6-budget-4'
const available=existsSync(file('hard/restart-12','14'))&&existsSync(join(base,river,'until-4.json'))
const options={skip:available?false:'Missing historical adaptive training archives'}
const id=t=>t.stage+'-'+t.i

test('Each eligible map contributes one verified, in-budget witness without simulating games',options,t=>{
  t.mock.method(M,'v1313Turn',()=>assert.fail('Unexpected simulation'))
  const input=reactiveInput()
  assert.equal(input.hash,'d9897ee9f71a8573b770538ea2d537d54b3e276fc364ceb229e8688e30c127f4')
  assert.equal(input.tasks.length,26)
  const proofs=[],terrain=new Set(),seeds=new Set(),winners=new Map()
  for(const task of input.tasks){
    const {row,pool,edits,outcome,arm}=input.load(task)
    assert.equal(digest(row),task.origin)
    assert.equal(row.i,task.i)
    assert.equal(row.split??'search','search')
    assert.ok(row.config.seed>0&&row.config.seed<0x80000000)
    terrain.add(row.terrain)
    seeds.add(row.config.seed)
    assert.equal(pool.previous.stage,task.stage-1)
    assert.equal(row.root.win,false)
    assert.equal(outcome.win,true)
    assert.equal(outcome.winner,row.seat)
    assert.ok(edits.length&&edits.every((e,k)=>e.kind.startsWith('edit-')&&e.choice!==e.naturalIndex&&
      (!k||e.at>edits[k-1].at)))
    proofs.push({edits,outcome,arm})
    winners.set(id(task),arm)
  }
  assert.equal(terrain.size,26)
  assert.equal(seeds.size,26)
  assert.equal(winners.size,26)
  assert.equal(digest(proofs),'34b1df3426bc96200610fa8e06c899212e3e9414dd423194fc614008735a9fae')
  assert.equal(proofs.filter(p=>p.edits.length===2).length,7)
  assert.equal(winners.get('5-68'),'restart')
  assert.equal(winners.get('6-85'),'plain','The earlier success takes precedence')
  assert.equal(winners.get('6-124'),'guided','Tied attempts and lengths favor guided')
  const book=read(join(base,river,'until-4.json'))
  const union=new Set()
  for(const g of book.games){
    for(const arm of [g.plain,g.guided]){
      if(arm.replayed&&arm.spent<=3*g.root)union.add(id(g))
      if(g.i===14)assert.ok(arm.replayed&&arm.spent>3*g.root)
    }
  }
  assert.equal(union.size,18)
  assert.deepEqual(input.tasks.filter(t=>t.stage===6).map(id),[...union])
  assert.equal(winners.has('6-14'),false)
  for(const patch of [{stage:6,i:14},{origin:'bad'},{stage:'4'},{i:'93'}]){
    assert.throws(()=>input.load({...input.tasks[0],...patch}),/outside reactive/)
  }
})

// Substitute only the compressed archive reader for a private module
// instance. All simulated corruptions stay in memory.
async function fixture(){
  const url=new URL('../scripts/mistvale-evolution-reactive-input.mjs?proof-test',import.meta.url)
  const jobs=JSON.stringify(new URL('./mistvale-evolution-jobs.mjs',url).href)
  const storage='data:text/javascript,'+encodeURIComponent(
    'import {packed as read} from '+jobs+';export {root,version} from '+jobs+';'+
    'export const files=new Map(),packed=f=>files.has(f)?structuredClone(files.get(f)):read(f)')
  const {files}=await import(storage)
  const hook=registerHooks({resolve(name,context,next){
    if(context.parentURL===url.href&&name==='./mistvale-evolution-jobs.mjs')return {shortCircuit:true,url:storage}
    return next(name,context)
  }})
  try{return {files,...await import(url)}}finally{hook.deregister()}
}

test('Worker mode validates the old prefix, restart boundary and terminal proof on every load',options,async()=>{
  const storage=await fixture(),input=storage.reactiveInput({worker:true})
  assert.equal(input.hash,'d9897ee9f71a8573b770538ea2d537d54b3e276fc364ceb229e8688e30c127f4')
  const task=input.tasks.find(t=>id(t)==='5-68')
  const proof=input.load(task)
  assert.deepEqual(proof.edits.map(t=>[t.round,t.a.name]),[[1,'redirect'],[35,'levelHero']])
  const old=file('hard','plain-12'),first=file('hard/restart-12','13'),last=file('hard/restart-12','14')
  for(const path of [old,first,last]){
    storage.files.clear()
    storage.files.set(path,{...packed(path),prev:'invalid'})
    assert.throws(()=>input.load(task),/Broken parent link/)
  }
  const forged=packed(last)
  forged.data.edit.prefix='changed'
  storage.files.set(last,forged)
  assert.throws(()=>input.load(task),/Corrupt search node/)
  forged.hash=digest([forged.prev,forged.data,forged.cost])
  assert.throws(()=>input.load(task),assert.AssertionError)
  storage.files.clear()
  assert.equal(digest(input.load(task)),digest(proof))
})
