import assert from 'node:assert/strict'
import {join} from 'node:path'
import {home,get,digest} from './mistvale-evolution-inlet-purse-data.mjs'

export const origin=Object.freeze({
  series:'11cb4c1737b1e69c0150e172c943ce4e2807347555144849c8def4f9e00247ef',
  hash:'674c6a91d259d7d1b94899e1be294929782c9de2b0ac704c0529440d7a53adab',
  choices:'5ab0605edbf94109cbe14207f6332b6cd3a8d702ec8bee5f3f02a7a76422ebd8',
  split:'search',trainEnd:200,selectEnd:204
})
const dir=join(home,'pivot-fit',origin.series)
const keys=obj=>Object.keys(obj).sort()
export function validate(m){
  assert.deepEqual(keys(m),['draft','margin','open'])
  assert.ok(Number.isFinite(m.margin)&&m.margin>=0)
  for(const [k,n,arms] of [['draft',134,['guild','line']],['open',58,['caravan','foundry']]]){
    assert.deepEqual(keys(m[k]),['arms'])
    assert.deepEqual(keys(m[k].arms),arms)
    for(const a of arms){
      const head=m[k].arms[a]
      assert.deepEqual(keys(head),['delta'])
      assert.ok(Array.isArray(head.delta)&&head.delta.length===n&&head.delta.every(Number.isFinite))
    }
  }
}
export function readModel(){
  const model=get(dir,'player'),plan=get(dir,'plan'),s=get(dir,'summary')
  assert.deepEqual([plan.revision,plan.split,plan.trainEnd,plan.selectEnd,s.plan,s.player,digest(model)],
    [origin.series,origin.split,origin.trainEnd,origin.selectEnd,digest(plan),origin.hash,origin.hash])
  validate(model)
  return model
}
export function expected(){
  const choices=get(dir,'choices')
  assert.equal(digest(choices),origin.choices)
  return choices.map(({i,seat,arm})=>({i,seat,arm}))
}
