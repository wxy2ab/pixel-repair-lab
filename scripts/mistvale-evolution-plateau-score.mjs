import assert from 'node:assert/strict'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {anchor,prefixOf,traceHash,divergence} from './mistvale-evolution-plateau-fork.mjs'

export function value(root,attempts,cap=Infinity){
  let best=root
  for(const t of attempts){
    if(t.cost.actions>cap)break
    cap-=t.cost.actions
    if(t.after.score>best.score)best=t.after
  }
  return best
}
export function audit(task,row,result){
  const {stage,i}=task,id=stage+'-'+i
  const {prefix,root,seat}=prefixOf(row)
  assert.equal(task.prefix,digest(prefixOf(row)))
  assert.equal(traceHash(row.trace),root.hash)
  const parent=anchor(root,prefix)
  assert.equal(task.anchor,parent)
  assert.equal(!!result,parent>=0)
  const greedy=value(root,row.trials)
  assert.deepEqual(greedy,row.best<0?root:row.trials[row.best].after)
  const branch=result?.game?.edit
  if(result){
    assert.equal(result.link,digest([task,result.game]))
    assert.equal(parent,result.game.parent)
    const old=prefix[parent],trace=row.trace.slice(0,old.offset).concat(old.suffix)
    assert.equal(traceHash(trace),old.after.hash)
    const split=divergence(row.trace,trace)
    assert.equal(split,result.game.split)
    if(branch){
      const {offset,at,after,suffix,replayFrom}=branch
      assert.ok(offset>split&&at>old.at&&offset<trace.length)
      const before=trace.slice(0,offset)
      assert.equal(traceHash(before),branch.prefix)
      assert.equal(traceHash(before.concat(suffix)),after.hash)
      assert.equal(after.win,after.winner===seat)
      assert.equal(offset+suffix.length-replayFrom,branch.cost.actions)
    }
  }
  const attempts=branch?[...prefix,branch]:row.trials
  assert.equal(attempts.length,4)
  const cap=Math.ceil(row.rootCost.actions*3),trial=value(root,attempts)
  const counts=([row.trials,attempts]).map(ts=>ts.reduce((a,b)=>a+b.cost.actions,0))
  assert.equal(counts[0],row.cost.actions)
  return {id,stage,i,seat,sides:row.config.sides,root,greedy,trial,anchor:parent,forked:!!branch,
    distinct:!!branch&&!prefix.some(t=>t.after.hash===branch.after.hash)&&branch.after.hash!==root.hash,
    link:result?.link??null,cost:counts,cap,capped:[row.trials,attempts].map(ts=>value(root,ts,cap).win)}
}
