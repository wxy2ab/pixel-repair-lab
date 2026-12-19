import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import test from 'node:test'
import {M} from '../scripts/mistvale-v13-auto-search.mjs'
import {digest,read} from '../scripts/mistvale-v13-auto-jobs.mjs'
import {label,location} from '../scripts/mistvale-evolution-reactive-source.mjs'
import {home} from '../scripts/mistvale-evolution-campaign-trials.mjs'
import {polishInput} from '../scripts/mistvale-evolution-polish-input.mjs'

const league=join(location,'league/until-8.json'),campaign=join(home,'evolution/round-9.json')
const options={skip:existsSync(campaign)&&existsSync(league)?false:'Historical first-win studies unavailable'}
const ids=['4-36','4-21','4-83','4-72','5-107','5-70']
const hash='91e1bfdce4590f774d2c7407d9784c32817c43a3a6a17f1fe5c3adc30819a147'

test('All six first-win proofs match their archived programs and all-seat command hashes',options,t=>{
  t.mock.method(M,'v1313Turn',()=>assert.fail('Input checks must not run matches'))
  const first=read(league),later=read(campaign)
  const input=polishInput()
  assert.equal(input.hash,hash)
  assert.deepEqual(input.tasks.map(label),ids)
  const proofs=input.tasks.map((task,i)=>{
    const proof=input.load(task)
    assert.deepEqual(Object.keys(proof).sort(),['hash','pool','program','row'])
    const {row,pool,program,hash}=proof
    assert.equal(digest(row),task.origin)
    assert.equal(row.i,task.i)
    assert.equal(row.root.win,false)
    assert.equal(row.split??'search','search')
    assert.equal(pool.previous.stage,task.stage-1)
    const {history}=(i<3?first:later).games.find(g=>g.id===label(task))
    assert.ok(history.slice(0,-1).every(t=>!t.win))
    const winner=history.at(-1)
    assert.ok(winner.win)
    assert.equal(hash,winner.hash)
    assert.notEqual(hash,row.root.hash)
    if(i<3){
      assert.deepEqual(winner.genome,[1,1,1,1])
      assert.deepEqual(program,{base:'forcePlan'})
    }else assert.deepEqual(program,winner.program)
    return {program,hash}
  })
  assert.equal(digest(proofs),'2a5167bf954aff84fd23d16d3c05f179379ed3868204d9cf2c32dcfee67f46ed')
})

test('Worker loads are isolated from callers and reject swapped origins or extra maps',options,()=>{
  const input=polishInput({worker:true})
  assert.equal(input.hash,hash)
  assert.deepEqual(input.tasks.map(label),ids)
  for(const i of [0,3,5]){
    const task={...input.tasks[i]},before=input.load(task)
    const expected=digest(before)
    before.program.base='bad'
    before.pool.previous.stage=0
    before.row.trace.length=0
    input.tasks[i].origin='changed'
    assert.equal(digest(input.load(task)),expected)
    for(const patch of [{stage:6},{i:999},{i:String(task.i)},{origin:input.tasks[2].origin}]){
      assert.throws(()=>input.load({...task,...patch}),/Outside first-win panel/)
    }
  }
})
