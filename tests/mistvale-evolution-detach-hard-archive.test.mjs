import assert from 'node:assert/strict'
import test from 'node:test'
import {join} from 'node:path'
import {root,packed} from '../scripts/mistvale-evolution-jobs.mjs'
import {read,digest} from '../scripts/mistvale-v13-auto-jobs.mjs'
const home=join(root,'training/mistvale/evolution/detach-hard')
const path=join(home,'audit','d3aa95d0ff7337dbc99537891a6624748395c30e092751924aa3e602522dace7')
const file=tag=>read(join(path,tag+'.json'))
const plan=file('plan'),rows=file('rows')

test('Two equal direct forecasts have different continuation capacities',()=>{
  assert.equal(digest(plan),file('summary').key)
  assert.equal(digest(rows),file('summary').hash)
  for(const row of rows)assert.equal(row.hash,digest(file(row.arm)))
  const after=file('output').menus[1]
  const candidates=after.scores.filter(t=>t.id===after.action.id)
  assert.equal(candidates.length,2)
  assert.equal(candidates[0].out,candidates[1].out)
  assert.deepEqual(candidates.map(t=>t.total),[3,2])
  assert.deepEqual(file('archer').menus.slice(-1).map(t=>t.total),[0])
  assert.deepEqual(file('output').shots.map(t=>t.after),[21,11,0])
  assert.deepEqual(file('weak').shots.map(t=>t.after),[36,30,20,12])
})
test('Identical runs count once and all successful trials have native proofs',()=>{
  const hashes=[]
  for(const source of plan.sources){
    const dir=join(home,source.key)
    const trials=read(join(dir,'rows.json'))
    assert.equal(digest(trials),source.hash)
    for(const t of trials.filter(t=>t.actual.result.win)){
      const {data,log,link}=packed(join(dir,t.arm,t.id+'.json.gz'))
      assert.deepEqual(read(join(dir,'proof-'+t.arm+'-'+t.id+'.json')),{key:t.key,link})
      assert.equal(digest([t.key,data,log]),link)
      assert.equal(link,file(t.arm).link)
      hashes.push(data.hash)
    }
  }
  assert.equal(hashes.length,4)
  assert.equal(new Set(hashes).size,3)
  assert.equal(file('narrow').commands,file('reach').commands)
})
test('The recovery index adds only the shortest lower-loss 2-80 trajectory to the fixed cohort',()=>{
  const key='c335d181c0cc48cf22a903667e2d59e51ce4903063296688970afd7e37191c21'
  const receipt=read(join(home,'recovery',key,'receipt.json'))
  const {key:saved,...index}=read(join(root,receipt.index))
  assert.equal(saved,key)
  assert.equal(digest(index),key)
  assert.deepEqual(index.training,{total:1024,before:1012,after:1013})
  assert.equal(index.remaining.length,11)
  assert.deepEqual(index.remaining,receipt.remaining)
  assert.deepEqual(index.added,['2-80'])
  assert.equal(index.extra.length,3)
  assert.equal(index.attempts.length,5)
  assert.equal(receipt.winner.result.hash,file('output').commands)
  assert.deepEqual(index.best.find(w=>w.id==='2-80'),receipt.winner)
  for(const a of receipt.attempts.filter(t=>t.proof)){
    assert.deepEqual(read(join(root,a.proof)),{key:a.key,link:a.link})
  }
})
