// Recover the FIRST request from a completed Shared game. No branch file
// or decision ledger is an input to reconstruction. Subsequence decisions
// require completing a first attempt and are intentionally out of scope.
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {isMainThread,workerData} from 'node:worker_threads'
import {parseArgs} from 'node:util'
import {digest,read} from './mistvale-v13-auto-jobs.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {batch} from './mistvale-parallel.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {scan} from './mistvale-evolution-fork-source.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {staged} from './mistvale-evolution-maneuver-stage.mjs'
import {frozen} from './mistvale-evolution-maneuver-intent-fit.mjs'
import {describe} from './mistvale-evolution-council-policy.mjs'
import {input,original,home,blocks,setup as panel} from './mistvale-evolution-council-games.mjs'

const url=new URL(import.meta.url)
const revision=version([url.href,'mistvale-v138-ffa.mjs',...['council-games','council-policy',
  'maneuver-stage','maneuver-policy','maneuver-intent','maneuver-intent-fit','race-view','runtime',
  'rendezvous-sight','march-field','contact-field','pressure-hold','fork-source','fork-play',
  'routing-games','known-forts'].map(k=>'mistvale-evolution-'+k+'.mjs')])
const tag='council-opening/'+revision+'/'

function reconstruct(M,source,t,model){
  const {proof,env,task}=source,{i,seat}=task,index=env.config.index
  assert.equal(proof.row.split,'search')
  assert.deepEqual([proof.row.i,proof.row.seat,t.i,t.seat],[i,seat,i,seat])
  if(t.index!==undefined)assert.equal(t.index,index)
  if(t.players!==undefined)assert.equal(t.players,task.players)
  const {base,link}=original(source),control=terminal(base,seat)
  if(control.win)return null
  const log=[]
  let proposal=null,first=null,opening=null,turns=0
  // A null fallback never plans or consumes the parent's next action.
  // Up to the first proposal the history therefore matches an unchanged
  // game. scan() still verifies the entire original trace to terminal.
  const driver=staged(M,{notify:e=>{proposal=e},fallback:()=>({next:()=>null})},model,'both',log)
  scan({proof,base},({offset,round,view})=>{
    if(first||round>30||!view.units.some(u=>!u.side&&u.type==='leader'&&u.hp>0))return
    turns++
    const a=driver(view).next(view)
    if(!a){assert.equal(proposal,null);return}
    assert.equal(proposal?.action,a)
    assert.equal(proposal.round,round)
    assert.equal(log.at(-1).round,round)
    const fields=describe(M,view,proposal,log.at(-1).teams)
    first={kind:'adopt',round,offset,fields,proposal,accepted:true}
    // Only cost and outcome summaries from the already completed parent.
    const features={...fields,again:0,parentActions:control.actions,parentRounds:control.rounds,
      parentTimeout:+control.timeout,parentLosses:control.losses}
    assert.ok(Object.values(features).every(Number.isFinite))
    opening={i,seat,j:0,features}
  },['turn'])
  return {index,i,seat,link,control,turns,first,opening}
}

export function prospect(M,source,t,model){
  return reconstruct(M,source,t,model)?.opening??null
}

if(workerData?.startsWith?.(tag)){
  const M=runtime(),get=input(),intent=frozen()
  assert.equal(workerData,tag+intent.seal.key)
  await batch(url,workerData,null,t=>reconstruct(M,get(t),t,intent.model.x))
}

// Reconcile against the archived branch only AFTER an immutable copy of
// all recovered requests exists. Optional verification reproduces them.
async function audit(db,records){
  const {ledger,setup}=await import('./mistvale-evolution-council-response.mjs')
  const {opening}=await import('./mistvale-evolution-council-schedule.mjs')
  const reference=setup()
  assert.equal(reference.source.key,db.key)
  const {rows,summary}=ledger(reference)
  assert.equal(rows.length,records.length)
  const byBlock=blocks.map(index=>({index,seats:0,losses:0,openings:0,deploy:0,exchange:0}))
  for(const [j,r] of rows.entries()){
    const record=records[j],t=db.tasks[j],stats=byBlock.find(b=>b.index===r.index)
    assert.deepEqual([r.index,r.i,r.seat],[t.index,t.i,t.seat])
    const id=r.index+'/'+r.i+'/'+r.seat
    stats.seats++
    assert.equal(record===null,r.results.shared.win,id)
    assert.deepEqual(record?.opening??null,opening(r),id+' ranking fields')
    if(!record)continue
    stats.losses++
    assert.deepEqual([record.index,record.i,record.seat,record.link],[r.index,r.i,r.seat,r.base],id)
    assert.deepEqual(record.control,r.results.shared,id+' original')
    assert.deepEqual(record.first,r.decisions[0]??null,id+' proposal')
    if(record.first){
      const stage=record.first.proposal.stage
      assert.ok(stage==='deploy'||stage==='exchange')
      stats.openings++
      stats[stage]++
    }
  }
  return {reference:reference.key,ledger:digest(summary),byBlock}
}
export async function run({verify=false,threads=2}={}){
  assert.ok(Number.isInteger(threads)&&threads>=1&&threads<=2)
  assert.deepEqual(blocks,[4,5,6,7])
  // panel() binds only the Shared routing books, map layout and public
  // intent model. Never pass a trial path, response record or label to a worker.
  const db=panel(),intent=frozen()
  assert.equal(db.plan.model,intent.seal.key)
  const tasks=db.tasks.map(({index,i,seat,players})=>({index,i,seat,players}))
  assert.equal(tasks.length,432)
  assert.equal(new Set(tasks.map(t=>t.i+'/'+t.seat)).size,432)
  const plan={revision,source:db.key,intent:intent.seal.key,tasks}
  const key=digest(plan),dir=join(home,'opening',key)
  const sealed=verify||existsSync(join(dir,'summary.json'))
  const release=sealed?()=>{}:lock(dir)
  try{
    write(dir,'plan',plan,sealed)
    const records=await batch(url,tag+intent.seal.key,tasks,null,threads)
    const losses=records.filter(Boolean),requests=losses.filter(t=>t.opening).map(t=>t.opening)
    const receipt={key,hash:digest(records),ranking:digest(requests),seats:records.length,
      losses:losses.length,requests:requests.length,absent:losses.length-requests.length}
    write(dir,'original',records,sealed)
    write(dir,'predicted',receipt,sealed)
    const saved=read(join(dir,'original.json'))
    assert.equal(digest(saved),receipt.hash)
    assert.deepEqual(read(join(dir,'predicted.json')),receipt)
    const reference=await audit(db,saved)
    const summary={...receipt,...reference}
    write(dir,'summary',summary,sealed)
    console.log(JSON.stringify({dir,summary}))
    return {dir,summary}
  }finally{release()}
}
if(import.meta.main&&isMainThread){
  const {values:v}=parseArgs({options:{threads:{type:'string'},verify:{type:'boolean'}}})
  await run({...v,threads:Number(v.threads??2)})
}
