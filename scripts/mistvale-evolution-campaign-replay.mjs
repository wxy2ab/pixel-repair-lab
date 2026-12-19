// Direct, uncached confirmation of every first victory and every later
// improvement. The frontier verifier authenticates the read-only prefix.
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {parseArgs} from 'node:util'
import {isMainThread,workerData} from 'node:worker_threads'
import {batch} from './mistvale-parallel.mjs'
import {digest,read} from './mistvale-v13-auto-jobs.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {traceHash} from './mistvale-evolution-rescue.mjs'
import {playRules} from './mistvale-evolution-reactive-play.mjs'
import {campaign} from './mistvale-evolution-campaign-policy.mjs'
import {core,home} from './mistvale-evolution-campaign-trials.mjs'
import {frontier,improves} from './mistvale-evolution-campaign-frontier.mjs'

const tag='campaign-replay/'
function setup(){
  const {source,shared}=core()
  const id=tag+digest([source,shared,version([import.meta.url,'mistvale-evolution-campaign-frontier.mjs'])])
  return {id,shared}
}

if(!isMainThread&&workerData?.startsWith?.(tag)){
  const {id,shared}=setup()
  // Install on the shared engine for all seats, without the rank cache.
  installKnownForts(runtime())
  await batch(new URL(import.meta.url),id,null,({key,job,proof,expected})=>{
    const {stage,task,step,move}=job,{seat}=proof.row
    const name=stage+'-'+task.i+' step '+step
    assert.equal(task.i,proof.row.i)
    assert.equal(digest(proof),job.input)
    const events=[]
    const {hash,win,result,terrain,trace}=playRules(proof,0,campaign(shared,move.program,events))
    assert.equal(terrain,proof.row.terrain,name+' terrain')
    assert.equal(trace.length,expected.actions,name+' actions')
    assert.equal(traceHash(trace),expected.hash,name+' command trace')
    assert.equal(hash,expected.hash,name+' game hash')
    assert.equal(win,true,name+' win')
    assert.equal(result.winner,seat,name+' winner')
    assert.equal(result.rounds,expected.rounds,name+' rounds')
    assert.equal(result.losses[seat],expected.losses,name+' losses')
    // Rebuild the exact record digest. This also checks all other seats'
    // losses, terminal state, menu choices and the original plan binding.
    const data={hash,win,result,terrain,trace,events}
    assert.equal(digest([key,job,data]),expected.link,name+' full record')
    return {i:task.i,step,afterWin:expected.afterWin,hash,actions:trace.length,
      rounds:result.rounds,losses:result.losses[seat],winner:result.winner}
  })
}

export async function replay({stage=7,until=2,threads=8}={}){
  assert.ok(stage===7||stage===8,'Expected training stage 7 or 8')
  assert.ok(Number.isSafeInteger(until)&&until>=0,'Invalid round')
  assert.ok(Number.isSafeInteger(threads)&&threads>=1&&threads<=16,'Invalid thread count')
  const dir=join(home,'frontier','stage-'+stage)
  // The atomic round manifests are commit markers. A plan or an isolated
  // game alone does not authorize reading an in-progress generation.
  for(let k=0;k<=until;k++)assert.ok(existsSync(join(dir,'round-'+k+'.json')),
    'Uncommitted frontier round '+k+' in stage '+stage)
  const {summary,rows,inputs,tasks,hash}=await frontier({stage,until,verify:true})
  const plans=new Map(),jobs=[]
  for(const [i,row] of rows.entries()){
    const task=tasks[i],{proof}=inputs[i],input=digest(proof)
    let best
    for(const t of row){
      assert.equal(t.afterWin,!!best?.win)
      assert.equal(t.improved,improves(t,best))
      if(!t.improved)continue
      best=t
      if(!t.win)continue
      const {step,actions,rounds,losses,link,afterWin}=t
      if(!plans.has(step)){
        const plan=read(join(dir,'plan-'+step+'.json'))
        assert.equal(plan.step,step)
        plans.set(step,{moves:plan.moves,hash:digest(plan)})
      }
      const plan=plans.get(step),move=plan.moves[i]
      assert.deepEqual(move.program,t.program)
      const job={stage,task,step,move,input,plan:plan.hash}
      jobs.push({key:summary.key,job,proof,expected:{hash:t.hash,actions,rounds,losses,link,afterWin}})
    }
  }
  const firstWins=jobs.filter(t=>!t.expected.afterWin).length
  assert.equal(firstWins,summary.wins)
  assert.equal(jobs.length-firstWins,summary.postWinGains)
  jobs.sort((a,b)=>b.expected.actions-a.expected.actions)
  const games=await batch(new URL(import.meta.url),setup().id,jobs,null,threads)
  games.sort((a,b)=>a.i-b.i||a.step-b.step)
  return {stage,until,archive:hash,firstWins,postWinGains:summary.postWinGains,verified:games.length,
    actions:games.reduce((n,g)=>n+g.actions,0),games}
}

if(isMainThread&&import.meta.main){
  const {values}=parseArgs({options:{stage:{type:'string'},until:{type:'string'},threads:{type:'string'}}})
  for(const key of Object.keys(values))values[key]=Number(values[key])
  console.log(JSON.stringify(await replay(values)))
}
