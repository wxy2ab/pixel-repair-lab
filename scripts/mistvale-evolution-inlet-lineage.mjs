import assert from 'node:assert/strict'
import {join} from 'node:path'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {environment,version} from './mistvale-evolution-jobs.mjs'
import {sources} from './mistvale-evolution-toll-eval-control.mjs'
import {get} from './mistvale-evolution-cairn-arena.mjs'
import {ledger,saveBook,record,initial} from './mistvale-evolution-inlet-book.mjs'
import {root,id} from './mistvale-evolution-inlet-retry.mjs'
import {opponent} from './mistvale-evolution-tideline-base.mjs'

export const late='bfc23ac17260f60bf253b2dbcf0380cac903550a2b13636d5c303aab32793e6b'
export const early='6d24e07a63e76617cce16ddc503e3d337859df0ae2beba67c07b7c2d8983119f'
export function extend(){
  const data=ledger(),pending=data.rows.filter(t=>!t.won.length)
  const previous=get(join(root,'index',initial),'rows')
  const block=join(root,'../inlet-block'),before=get(join(block,late),'plan')
  assert.deepEqual([digest(before),before.prior],[late,initial])
  const dir=join(block,'early',early),plan=get(dir,'plan'),rows=get(dir,'rows')
  const hash=digest(rows)
  assert.deepEqual([digest(plan),plan.prior,plan.split,plan.engine,plan.opponent],[early,late,'search',environment(),opponent])
  assert.equal(hash,'3434b788c7081a4ab5f1964e2bfdf7886638e6936fc8819f210901da63a98c0f')
  assert.deepEqual(rows.map(id),pending.map(id))
  const tasks=[]
  for(const [j,t] of rows.entries()){
    const k=previous.findIndex(x=>id(x)===id(t)),task=data.tasks[k]
    assert.deepEqual([task.map.i,task.seat],[t.i,t.seat])
    for(const a of t.paid)if(a.result.win){
      assert.ok([early,late].includes(a.key))
      record(pending[j],task,a,a.key===early?'inlet-block/early':'inlet-block','escort')
    }
    if(!pending[j].won.length)tasks.push({...task,options:previous[k].paid,defended:t.paid})
  }
  assert.equal(tasks.length,13)
  const revision=version([...sources('mistvale-evolution-inlet-lineage.mjs')])
  return {rows:data.rows,tasks,plan:{...data.plan,early,late,hash,lineage:revision},risk:before.risk}
}
if(import.meta.main)console.log(JSON.stringify(saveBook(extend(),process.argv.includes('--verify'))))
