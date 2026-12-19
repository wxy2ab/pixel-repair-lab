// Independent engine verification, without the fast compiler or rank cache.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {workerData,isMainThread} from 'node:worker_threads'
import {existsSync} from 'node:fs'
import {digest,read} from './mistvale-v13-auto-jobs.mjs'
import {batch} from './mistvale-parallel.mjs'
import {root,packed} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {source} from './mistvale-evolution-intent-transfer.mjs'
import {core} from './mistvale-evolution-campaign-trials.mjs'
import {frozen} from './mistvale-evolution-maneuver-intent-fit.mjs'
import {paired,run} from './mistvale-evolution-maneuver-shift.mjs'

const url=new URL(import.meta.url),tag='maneuver-shift-check'
if(workerData===tag){
  const M=runtime(),policy=core().shared,model=frozen().model.x
  installKnownForts(M)
  await batch(url,tag,null,t=>{
    const link=digest([t.key,paired(M,policy,model,t)])
    assert.equal(link,t.link)
    return link
  })
}
export function summarize(rows,near){
  // With only one opponent, first-attacker side is predetermined.
  const a=rows.filter(t=>t.changed&&t.near===near&&t.a.length>1)
  const n=k=>a.reduce((s,t)=>s+Number(t[k]),0)
  return {n:a.length,any:n('any'),both:n('both'),sameSide:n('sameSide'),samePair:n('samePair'),
    sameSideRankedFirst:n('rankMatch'),pressBoth:n('pressBoth'),pressEither:n('pressEither')}
}
if(import.meta.main&&isMainThread){
  assert.doesNotMatch([process.env.NODE_OPTIONS,...process.execArgv].join(' '),/mistvale-v13-fast/)
  const summary=await run(true),dir=join(root,'training/mistvale/evolution/maneuver-shift',summary.key)
  const plan=read(join(dir,'plan.json')),rows=read(join(dir,'rows.json'))
  const tasks=source().games.map((game,j)=>({game,seat:plan.seats[j],key:digest([summary.key,j]),
    link:packed(join(dir,'plays',j+'.json.gz')).link}))
  const links=await batch(url,tag,tasks,null,3)
  assert.equal(digest(links),summary.links)
  const proof={parent:digest(summary),links:summary.links,maps:tasks.length,
    distant:summarize(rows,false),nearby:summarize(rows,true)}
  write(dir,'verified',proof,existsSync(join(dir,'verified.json')))
  console.log(JSON.stringify(proof))
}
