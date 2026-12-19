// Diagnostic replay only. This script never imports or reads development
// trajectories. Enemy events below must not be features of the player.
import {join} from 'node:path'
import assert from 'node:assert/strict'
import {isMainThread,workerData} from 'node:worker_threads'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {batch} from './mistvale-parallel.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {table} from './mistvale-evolution-toll-archive.mjs'
import {native,sources} from './mistvale-evolution-toll-eval-control.mjs'
import {get,verified} from './mistvale-evolution-cairn-arena.mjs'
import {metrics} from './mistvale-evolution-delta-hard-observe.mjs'
import {setup} from './mistvale-evolution-estuary-rescue.mjs'

const url=new URL(import.meta.url),revision=version([...sources('mistvale-evolution-estuary-failures.mjs')])
const tag='estuary-failures/'+revision
export function diagnosis(attempts){
  if(attempts.some(t=>t.won))throw Error('Expected pending seat')
  if(attempts.some(t=>t.timeout&&!t.removed))return 'timeout-alive'
  if(attempts.some(t=>t.kills))return 'after-kill'
  if(attempts.some(t=>t.own.length))return 'hit'
  return 'no-hit'
}
if(!isMainThread&&workerData===tag){
  const {plan,key,dir}=setup(),M=native()
  batch(url,tag,null,t=>{
    const {map,seat}=plan.tasks[t.idx]
    assert.ok(map.i===t.i&&seat===t.seat&&!t.best)
    const attempts=[],seen=new Set()
    for(const a of t.paid){
      const {one,link}=verified(dir,key,map,seat,a.arm)
      assert.equal(a.link,link)
      if(seen.has(a.result.hash))continue
      seen.add(a.result.hash)
      const z=metrics(M,map,one.data,seat,a.arm)
      assert.equal(z.hash,a.result.hash)
      attempts.push({n:a.n,...z})
    }
    return {index:t.index,i:t.i,seat,players:t.players,fog:map.config.fog,mode:map.config.mode,
      reason:diagnosis(attempts),attempts}
  })
}
export async function audit(max,verify=false){
  const {key,dir}=setup(),base=join(dir,'budget-'+max)
  const s=get(base,'summary'),seats=get(base,'rows')
  assert.deepEqual([s.key,s.max,s.hash],[key,max,digest(seats)])
  const input={key,revision,max,source:s.hash}
  const id=digest(input),out=join(dir,'failures',id)
  write(out,'plan',input,verify)
  const rows=await batch(url,tag,seats.filter(t=>!t.best),null,Number(process.env.ESTUARY_THREADS||4))
  assert.equal(rows.length,s.pending)
  const csv=[['batch','map','seat','players','fog','mode','progress','unique','bestKills','lowestEnemyHPAfterHit','lastAlive']]
  for(const r of rows){
    const a=r.attempts,hp=a.flatMap(t=>t.own.map(x=>x.left))
    csv.push([r.index,r.i,r.seat,r.players,r.fog,r.mode,r.reason,a.length,Math.max(...a.map(t=>t.kills)),
      hp.length?Math.min(...hp):'',
      Math.max(...a.map(t=>t.alive))])
  }
  const dist=k=>Object.fromEntries([...Map.groupBy(rows,r=>r[k])].map(([v,t])=>[v,t.length]))
  const summary={id,n:rows.length,players:dist('players'),reason:dist('reason'),fog:dist('fog'),
    unique:rows.flatMap(t=>t.attempts).length,hash:digest(rows),csv:table(out,'pending',csv,verify)}
  write(out,'rows',rows,verify);write(out,'summary',summary,verify)
  console.log(JSON.stringify(summary))
}
if(import.meta.main&&isMainThread)await audit(+process.argv[2],process.argv.includes('--verify'))
