// Independent check for every discordant outcome, with no historical pivot
// tracker in the control. Both controllers run from turn one. No selection
// or recommendation is derived from this retrospective check.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {parseArgs} from 'node:util'
import {isMainThread,workerData} from 'node:worker_threads'
import {batch} from './mistvale-parallel.mjs'
import {digest,read} from './mistvale-v13-auto-jobs.mjs'
import {root,version,packed} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {match} from './mistvale-evolution-rendezvous-play.mjs'
import {parent} from './mistvale-evolution-council-games.mjs'
import {boards} from './mistvale-evolution-rank-boards.mjs'
import {checked} from './mistvale-evolution-beacon-orders.mjs'
import {staged} from './mistvale-evolution-maneuver-stage.mjs'
import {finish} from './mistvale-evolution-detach-policy.mjs'
import {masked} from './mistvale-evolution-relief-mask.mjs'
import {deploy} from './mistvale-evolution-wardpair-learn.mjs'
import {setup,compare,stats} from './mistvale-evolution-crossfire-eval-run.mjs'

const revision=version([import.meta.url,'mistvale-evolution-crossfire-eval-run.mjs'])
const tag='crossfire-proof/'+revision,url=new URL(import.meta.url)
if(!isMainThread&&workerData===tag){
  const M=runtime(),sets=new Map()
  installKnownForts(M)
  await batch(url,tag,null,({dir,key,prior,t,original,candidate,wHash})=>{
    if(!sets.has(t.index))sets.set(t.index,boards(t.index,{worker:true}))
    const proof=sets.get(t.index).load(t),{row}=proof
    assert.deepEqual([row.split,row.terrain,row.rival,row.config.victory],['dev',t.terrain,'v1312','leaders'])
    const weights=read(join(dir,'weights.json'))
    assert.equal(digest(weights),wHash)
    const {intent,player,shared}=weights
    const repairs=[],salvo=[],fix=[],choices=[]
    const base=match(M,proof,ctx=>{
      const team=parent(ctx,shared)
      const normal=staged(masked(M),team,intent,'both')
      return checked(M,team,finish(M,team,normal,e=>salvo.push(e)),e=>repairs.push(e))
    })
    const data=match(M,proof,ctx=>{
      let round
      const start=deploy(M,parent(ctx,shared),intent,player,
        event=>choices.push({round,...event}),event=>fix.push(event))
      return live=>{round=live.round;return start(live)}
    })
    const name=t.i+'-'+t.seat+'.json.gz'
    const old=packed(join(root,'training/mistvale/evolution/pivot/arena',prior,'stay',name))
    const test=packed(join(dir,'games',name))
    assert.equal(old.link,original)
    assert.equal(old.link,digest([old.request,old.game]))
    assert.equal(test.request,digest([key,t,proof,wHash]))
    assert.equal(test.link,candidate)
    assert.equal(test.link,digest([test.request,test.game]))
    assert.deepEqual(base,old.game.data)
    assert.deepEqual(salvo,old.game.log.salvo)
    assert.deepEqual(repairs,old.game.log.repairs)
    assert.deepEqual({data,choices,repairs:fix},test.game)
    const change=compare(base,test.game,t.seat,player)
    assert.ok(change)
    return {i:t.i,seat:t.seat,original,candidate,staged:base.hash,learned:data.hash,offset:change.offset}
  })
}
export async function proof({threads=3,verify=false}={}){
  assert.doesNotMatch([process.env.NODE_OPTIONS,...process.execArgv].join(' '),/mistvale-v13-fast/)
  assert.ok(Number.isInteger(threads)&&threads>=1&&threads<=3)
  const {key,dir,plan,tasks,source}=setup()
  write(dir,'plan',plan,true)
  const summary=read(join(dir,'summary.json')),rows=read(join(dir,'rows.json'))
  assert.equal(summary.key,key)
  assert.equal(summary.hash,digest(rows))
  assert.equal(tasks.length,rows.length)
  const {play,gained,lost}=stats(rows)
  assert.deepEqual([summary.play,summary.gained,summary.lost],[play,gained,lost])
  const jobs=[]
  for(const [j,t] of tasks.entries()){
    const r=rows[j],ref=source.get(t.i+'/'+t.seat)
    for(const k of Object.keys(t))assert.deepEqual(t[k],r[k])
    assert.deepEqual([r.original,r.results.staged],[ref.link,ref.score])
    if(r.results.staged.win!==r.results.learned.win||r.repairs||r.controlRepairs)
      jobs.push({dir,key,prior:plan.prior,t,original:r.original,candidate:r.link,wHash:plan.weights})
  }
  const reruns=await batch(url,tag,jobs,null,threads)
  const record={revision,key,summary:digest(summary),gained,lost,reruns}
  write(dir,'proof',record,verify)
  console.log(JSON.stringify({proof:digest(record),reruns:reruns.length,gained,lost}))
  return record
}
if(isMainThread&&import.meta.main){
  const {values}=parseArgs({options:{verify:{type:'boolean'},threads:{type:'string'}}})
  await proof({...values,threads:Number(values.threads??3)})
}
