import assert from 'node:assert/strict'
import test from 'node:test'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {adaptiveInput} from '../scripts/mistvale-evolution-adaptive-input.mjs'
import {digest,stagePath} from '../scripts/mistvale-v13-auto-jobs.mjs'
import {base} from '../scripts/mistvale-evolution-residual-input.mjs'

const available=stage=>existsSync(join(stagePath(join(base,'river'),stage),'search/0.json.gz'))

function audit(input){
  const seeds=new Set(),maps=new Set(),counts=[0,0,0]
  let previous=0
  for(const task of input.tasks){
    const {row,pool}=input.load(task)
    assert.equal(row.i,task.i)
    assert.equal(digest(row),task.origin)
    assert.ok(row.config.seed>0&&row.config.seed<0x80000000)
    assert.equal(pool.champion.stage,0)
    assert.equal(pool.previous.stage,task.stage-1)
    if(task.stage===6)assert.deepEqual(pool.previous.scout,{radius:8})
    if(row.rival==='previous')previous++
    seeds.add(row.config.seed)
    maps.add(row.terrain)
    counts[row.config.sides-2]++
    for(const path of [row,row.probe])if(path){
      assert.equal(path.split??'search','search')
      assert.equal(path.root.win,false)
      for(const trial of path.trials)assert.equal(trial.after.win,false)
    }
  }
  assert.equal(seeds.size,input.tasks.length)
  assert.equal(maps.size,input.tasks.length)
  const first=input.tasks[0]
  const {row,pool}=input.load(first)
  row.root.win=true
  pool.previous.stage=-1
  assert.equal(input.load(first).row.root.win,false)
  assert.equal(input.load(first).pool.previous.stage,first.stage-1)
  for(const edit of [{stage:1},{i:128},{origin:input.tasks[1].origin}]){
    assert.throws(()=>input.load({...first,...edit}),/outside frozen panel/)
  }
  return {counts,previous}
}

test('Only named training batches can be selected',()=>{
  for(const name of [null,{},'river-06','river-6/arena','../river-6','final','hard/../','river-1.5']){
    assert.throws(()=>adaptiveInput(name),/Unknown search panel/)
  }
  if(available(4))assert.throws(()=>adaptiveInput('river-4'),/v3 search batch/)
})

test('Hard cases preserve the exact unsolved cross-study order and original pools',t=>{
  if(!available(4)||!available(5)||!existsSync(join(base,'cross/river-45/until-8.json'))){
    return t.skip('Missing river-45 training archive')
  }
  const input=adaptiveInput('hard')
  assert.equal(input.tasks.length,31)
  assert.equal(input.tasks.filter(t=>t.stage===4).length,16)
  assert.equal(input.tasks.filter(t=>t.stage===5).length,15)
  assert.equal(digest(input.tasks),'79b5a020c5a9b61008792539c459d2366c98b539cb5a8cd2ff459af033f4685d')
  audit(input)
})

test('All stage-six training losses survive both arms and keep the pre-summary identity',t=>{
  if(!available(6))return t.skip('Missing river-6 training archive')
  const input=adaptiveInput('river-6')
  // Captured when the 128 search records were complete, before summary.json.
  assert.equal(input.hash,'799811e06fd33245fad29e163c73e1fbc2b686b13c480f2f81be9dbbae2ca50a')
  assert.equal(input.tasks.length,61)
  assert.ok(input.tasks.every(({stage,i},k,a)=>stage===6&&(!k||i>a[k-1].i)))
  assert.equal(digest(input.tasks),'f6ee7e113119ef43d04ae1bc9a7c9ddbcc75b5637579900f960c2ce92846f383')
  assert.deepEqual(audit(input),{counts:[13,24,24],previous:11})
})
