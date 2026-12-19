// Confirm the additional first victories in campaign rounds 10 through 16.
// Stream zero must reproduce both original command sequences. The other
// four streams are matched comparisons on the same training maps.
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {parseArgs} from 'node:util'
import {isMainThread,workerData} from 'node:worker_threads'
import {lock} from './train-mistvale-v13-auto.mjs'
import {read,digest} from './mistvale-v13-auto-jobs.mjs'
import {batch} from './mistvale-parallel.mjs'
import {packed,compress,version} from './mistvale-evolution-jobs.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {traceHash} from './mistvale-evolution-rescue.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {playRules} from './mistvale-evolution-reactive-play.mjs'
import {label} from './mistvale-evolution-reactive-source.mjs'
import {campaign,matchesPath} from './mistvale-evolution-campaign-policy.mjs'
import {evolve} from './mistvale-evolution-campaign-search.mjs'
import {core,home} from './mistvale-evolution-campaign-trials.mjs'

const tag='relay-confirm/'
const dir=join(home,'confirm','10-16')
const file=job=>join(dir,'games',label(job.task)+'-'+job.stream+'.json.gz')
const round=k=>join(home,'evolution','round-'+k+'.json')
const previous='377d02c5ee3e879b2a5baac99e4abc02f1979883fec3d8996f931fc9a9c226fa'
const completed='aa757e4dda4db532dfa11f399401cc60d22560804997de758a61d00f395880f2'
const ordinary={base:'keep'}

function setup(){
  const {source,shared}=core()
  return {id:digest([source,shared,version([import.meta.url])]),shared}
}

async function select(){
  for(let k=1;k<=16;k++)assert.ok(existsSync(round(k)),'Incomplete campaign round '+k)
  const prior=read(round(9))
  assert.equal(digest(prior),previous)
  const {rows,study,hash}=await evolve({until:16,verify:true})
  assert.equal(hash,completed,'Changed campaign archive')
  const first=new Map()
  for(let k=10;k<=16;k++)for(const id of read(round(k)).solved)
    if(!prior.solved.includes(id)&&!first.has(id))first.set(id,k)
  assert.equal(first.size,3)
  const proofs=new Map(),jobs=[]
  for(const [i,task] of study.tasks.entries()){
    const id=label(task),winner=rows[i].at(-1)
    assert.equal(first.has(id),winner.win&&!prior.solved.includes(id))
    if(!first.has(id))continue
    assert.ok(rows[i].slice(0,-1).every(g=>!g.win))
    const {row,pool}=study.proofs[i],{config,seat,rival,terrain}=row
    assert.equal(row.root.win,false)
    const proof={row:{i:row.i,config,seat,rival,terrain},pool}
    proofs.set(id,proof)
    const record={task,first:first.get(id),input:digest(proof),program:winner.program,
      baseline:row.root.hash,winning:winner.hash,origin:winner.link}
    for(let stream=0;stream<=4;stream++)jobs.push({...record,stream})
  }
  assert.equal(jobs.length,15)
  const config={source:setup().id,previous,completed,study:study.key,ordinary,jobs}
  return {proofs,config,key:digest(config)}
}

function play(shared,proof,stream,program){
  const events=[]
  const {result,trace,win,hash,terrain,combat}=playRules(proof,stream,campaign(shared,program,events))
  return {result,trace,win,hash,terrain,events,combat}
}
function check(study,job,proof,pair){
  const {task,stream,program}=job,{row}=proof
  assert.equal(job.input,digest(proof))
  assert.equal(row.i,task.i)
  const {base,winner}=pair
  assert.equal(base.combat,winner.combat)
  assert.ok(Number.isSafeInteger(base.combat))
  for(const game of [base,winner]){
    assert.equal(game.terrain,row.terrain)
    assert.equal(game.hash,traceHash(game.trace))
    assert.equal(game.win,game.result.winner===row.seat)
    assert.ok(matchesPath(game===base?ordinary:program,game.events))
  }
  assert.ok(base.events.every(e=>e.choice===0))
  if(stream===0){
    assert.equal(base.hash,job.baseline,'Original baseline changed')
    assert.equal(base.win,false)
    assert.equal(winner.hash,job.winning,'Winning trace changed')
    assert.equal(winner.win,true)
    // Rebuild the source campaign trial's exact envelope, including every
    // seat's losses, rounds, terminal outcome and observed decisions.
    const {result,trace,win,hash,terrain,events}=winner
    assert.equal(digest([study,{task,program},{result,trace,win,hash,terrain,events}]),job.origin)
  }
}
if(!isMainThread&&workerData?.startsWith?.(tag)){
  const {id,shared}=setup(),config=read(join(dir,'config.json')),key=digest(config)
  assert.equal(config.source,id)
  const allowed=new Set(config.jobs.map(digest))
  installKnownForts(runtime())
  await batch(new URL(import.meta.url),tag+key,null,({job,proof})=>{
    assert.ok(allowed.has(digest(job)))
    assert.equal(digest(proof),job.input)
    const pair={base:play(shared,proof,job.stream,ordinary),winner:play(shared,proof,job.stream,job.program)}
    check(config.study,job,proof,pair)
    const link=digest([key,job,pair])
    assert.ok(!existsSync(file(job)))
    compress(file(job),{link,pair})
    return link
  })
}

function stats(games){
  const count=f=>games.filter(f).length
  return {pairs:games.length,base:count(g=>g.base.win),winner:count(g=>g.winner.win),
    gained:count(g=>!g.base.win&&g.winner.win),lost:count(g=>g.base.win&&!g.winner.win),
    baseTimeouts:count(g=>g.base.timeout),winnerTimeouts:count(g=>g.winner.timeout)}
}
export async function confirm({threads=5,verify=false}={}){
  assert.ok(isMainThread&&Number.isSafeInteger(threads)&&threads>=1&&threads<=16)
  const {proofs,config,key}=await select()
  const unlock=verify?()=>{}:lock(dir)
  try{
    write(dir,'config',config,verify)
    const missing=config.jobs.filter(j=>!existsSync(file(j)))
    if(missing.length){
      assert.ok(!verify&&!existsSync(join(dir,'summary.json')),'Missing archived confirmation')
      const work=missing.map(job=>({job,proof:proofs.get(label(job.task))}))
      await batch(new URL(import.meta.url),tag+key,work,null,threads)
    }
    const games=config.jobs.map(job=>{
      const id=label(job.task),proof=proofs.get(id),{seat,rival}=proof.row
      const {pair,link}=packed(file(job))
      assert.equal(link,digest([key,job,pair]))
      check(config.study,job,proof,pair)
      const describe=({hash,win,result,trace})=>({hash,win,winner:result.winner,
        timeout:result.reason==='timeout',actions:trace.length,rounds:result.rounds,losses:result.losses[seat]})
      return {id,seat,rival,first:job.first,stream:job.stream,combat:pair.base.combat,link,
        base:describe(pair.base),winner:describe(pair.winner)}
    })
    const results={}
    for(const [id,group] of Map.groupBy(games,g=>g.id)){
      assert.equal(new Set(group.map(t=>t.combat)).size,5)
      results[id]={first:group[0].first,...stats(group.slice(1))}
    }
    const summary={key,actions:games.reduce((s,g)=>s+g.base.actions+g.winner.actions,0),
      original:stats(games.filter(g=>!g.stream)),fresh:stats(games.filter(g=>g.stream)),results}
    write(dir,'summary',{...summary,games},verify)
    return summary
  }finally{unlock()}
}
if(isMainThread&&import.meta.main){
  const {values:v}=parseArgs({options:{threads:{type:'string'},verify:{type:'boolean'}}})
  if(v.threads!==undefined)v.threads=Number(v.threads)
  console.log(JSON.stringify(await confirm(v)))
}
