// Generate and seal new training generations only. The dev arena
// contributes geometry exclusions, never policy decisions or scores.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {trainingBoards} from './mistvale-evolution-routing-boards.mjs'
import {home,get} from './mistvale-evolution-pivot-source.mjs'
import {audit} from './mistvale-evolution-detach-forward.mjs'
import {run as cycle} from './mistvale-evolution-detach-cycle.mjs'
const evaluation='b8cf7f9dc70ca364e66068cfd845b24ba7383f2b5e770e443359bd1d387d54ff'
const revision=version([import.meta.url,'mistvale-evolution-routing-boards.mjs',
  'mistvale-evolution-detach-forward.mjs','mistvale-evolution-detach-cycle.mjs'])
export function allocate(through){
  assert.ok(Number.isSafeInteger(through)&&through>=37&&through<16384)
  const dir=join(home,'arena',evaluation)
  const plan=get(dir,'plan'),blocked=get(dir,'blocked')
  assert.equal(digest(plan),evaluation)
  assert.equal(digest(blocked),plan.blocked)
  const seen=new Set([...blocked,...plan.maps.map(t=>t.terrain)]),batches=[]
  assert.equal(seen.size,12084)
  for(let index=37;index<=through;index++){
    const db=trainingBoards(index),maps=[]
    for(const t of db.tasks.filter(t=>t.seat===0)){
      const {split,terrain,config}=db.load(t).row
      assert.equal(split,'search')
      assert.ok(!seen.has(terrain),'Repeated terrain')
      seen.add(terrain)
      maps.push({i:t.i,terrain,victory:config.victory})
    }
    assert.equal(maps.length,36)
    batches.push({index,maps})
  }
  return {revision,evaluation,through,batches}
}
export async function generate(through,threads){
  const plan=allocate(through)
  const key=digest(plan),dir=join(home,'generate',key)
  console.log(JSON.stringify({key,through}))
  write(dir,'plan',plan)
  await cycle(through,threads)
  audit(through)
}
if(import.meta.main)await generate(Number(process.argv[2]),Number(process.env.PIVOT_WORKERS||3))
