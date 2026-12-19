import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {parseArgs} from 'node:util'
import {isMainThread,workerData} from 'node:worker_threads'
import {lock} from './train-mistvale-v13-auto.mjs'
import {read,digest} from './mistvale-v13-auto-jobs.mjs'
import {batch} from './mistvale-parallel.mjs'
import {packed,compress,version} from './mistvale-evolution-jobs.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {installRankCache} from './mistvale-evolution-rank-cache.mjs'
import {label} from './mistvale-evolution-reactive-source.mjs'
import {traceHash} from './mistvale-evolution-rescue.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {playRules} from './mistvale-evolution-reactive-play.mjs'
import {adaptiveInput} from './mistvale-evolution-adaptive-input.mjs'
import {campaign,matchesPath} from './mistvale-evolution-campaign-policy.mjs'
import {core,home,quality} from './mistvale-evolution-campaign-trials.mjs'
import {train,propose,mark} from './mistvale-evolution-campaign-evolve.mjs'
import {idOf,hashCode,distinct} from './mistvale-evolution-campaign-variants.mjs'

const tag='campaign-frontier/'
const folder=stage=>join(home,'frontier','stage-'+stage)
const slot=(stage,t,k)=>join(folder(stage),'games',t.i+'-'+k+'.json.gz')
const study='377d02c5ee3e879b2a5baac99e4abc02f1979883fec3d8996f931fc9a9c226fa'
function setup(){
  const {source,shared}=core()
  return {shared,id:digest([source,shared,version(['frontier','variants','evolve','policy'].map(
    n=>'mistvale-evolution-campaign-'+n+'.mjs'))])}
}
function library(){
  const book=read(join(home,'evolution','round-9.json'))
  assert.equal(digest(book),study)
  return book.games.filter(g=>g.history.at(-1).win).map(g=>g.history.at(-1).program)
}
function summaryOf(g){
  const {events,...data}=g
  return {...data,offers:events.length,signature:digest(events)}
}
function transferScore(examples,program,position,task,step){
  const key=idOf(program),observed=examples.get(key)??[]
  // Rank transfer by mean win return with shrinkage and exploration.
  // Decay repeated losses. The tie break affects search allocation only.
  const n=observed.length,total=observed.reduce((s,t)=>s+Number(t.win)-.12*Number(t.timeout)-
    .3*Number(t.duplicate),0)
  return (1+total)/(5+n)+.17/Math.sqrt(1+n)+.065*hashCode([task.i,step,position].join('/'))
}
export function allocate(row,i,task,step,model,seeds,examples){
  if(!step)return {program:{base:'shared'},parent:-1,origin:'anchor'}
  if(incumbent(row).win&&step%2===0){
    const best=incumbent(row),parent=row.indexOf(best)
    const local=propose([best],task.i,step,{...model,wins:[],restart:false})
    if(local.program&&distinct(row,local.program))return {...local,parent,origin:'refine'}
  }
  // Within a generation every worker gets the same immutable evidence.
  const unique=new Map(seeds.map(p=>[idOf(p),p]))
  for(const win of model.wins)unique.set(idOf(win.program),win.program)
  const proposals=[]
  for(const [j,program] of [...unique.values()].entries()){
    if(!distinct(row,program))continue
    proposals.push({program,score:transferScore(examples,program,j,task,step)})
  }
  if(proposals.length&&!model.restart&&step%4!==0){
    proposals.sort((a,b)=>b.score-a.score)
    return {...proposals[0],parent:0,origin:'library'}
  }
  return propose(row,i,step,model)
}
function take(key,job,proof){
  const {stage,task,step,move}=job
  const {data,hash}=packed(slot(stage,task,step))
  assert.equal(digest([key,job,data]),hash)
  assert.equal(data.hash,traceHash(data.trace))
  assert.equal(data.terrain,proof.row.terrain)
  assert.equal(data.win,data.result.winner===proof.row.seat)
  assert.ok(matchesPath(move.program,data.events))
  return {hash:data.hash,link:hash,program:move.program,events:data.events,
    actions:data.trace.length,win:data.win,rounds:data.result.rounds,losses:data.result.losses[proof.row.seat],timeout:data.result.reason==='timeout',
    changes:data.events.filter(t=>t.choice).length,...quality(data.result,data.trace,proof.row.seat)}
}
if(workerData?.startsWith?.(tag)){
  const {shared,id}=setup(),[,fingerprint,key]=workerData.split('/')
  assert.equal(fingerprint,id)
  const M=runtime()
  installKnownForts(M)
  installRankCache(M)
  await batch(new URL(import.meta.url),workerData,null,({job,proof})=>{
    const {task,stage,step,move}=job
    assert.equal(proof.row.i,task.i)
    assert.equal(digest(proof),job.input)
    const events=[]
    const {hash,win,result,terrain,trace}=playRules(proof,0,campaign(shared,move.program,events))
    const data={hash,win,result,terrain,trace,events}
    assert.ok(!existsSync(slot(stage,task,step)))
    compress(slot(stage,task,step),{hash:digest([key,job,data]),data})
    return hash
  })
}

// Victories remain in the population. Compare them by the completed round,
// then surviving force and the number of total orders. A loss never replaces
// a victory, even if the loss has a higher proxy score.
export function improves(t,prior){
  if(!prior)return true
  if(t.win!==prior.win)return t.win
  if(!t.win)return t.reward>prior.reward
  if(t.rounds!==prior.rounds)return t.rounds<prior.rounds
  if(t.losses!==prior.losses)return t.losses<prior.losses
  return t.actions<prior.actions
}
export function incumbent(row){
  let best
  for(const t of row)if(improves(t,best))best=t
  return best
}
export async function frontier({stage=7,until=2,threads=10,verify=false}={}){
  assert.ok(Number.isSafeInteger(stage)&&stage>=7&&Number.isSafeInteger(until)&&until>=0)
  const panel=adaptiveInput('river-'+stage),{id}=setup()
  const seeds=library(),dir=folder(stage),tasks=panel.tasks
  const config={stage,id,study,seeds,archive:panel.hash,tasks},key=digest(config)
  const inputs=tasks.map(t=>{
    const {row,pool}=panel.load(t)
    const {config,seat,rival,terrain,i}=row
    return {proof:{row:{i,config,seat,rival,terrain},pool},hash:row.root.hash,length:row.trace.length}
  })
  const rows=tasks.map(()=>[]),examples=new Map()
  const unlock=verify?()=>{}:lock(dir)
  let parent=key,summary
  try{
    write(dir,'config',config,verify)
    for(let step=0;step<=until;step++){
      const model=train(rows,step)
      const moves=tasks.map((t,i)=>allocate(rows[i],i,t,step,model,seeds,examples))
      const selection={parent,step,model,moves}
      write(dir,'plan-'+step,selection,verify)
      const work=[]
      const jobs=tasks.map((task,i)=>{
        const move=moves[i]
        if(!move.program)return
        const {proof,length}=inputs[i]
        const job={stage,task,step,move,input:digest(proof),plan:digest(selection)}
        if(!existsSync(slot(stage,task,step)))work.push({job,proof,length})
        return job
      })
      if(work.length){
        assert.ok(!verify&&!existsSync(join(dir,'round-'+step+'.json')))
        await batch(new URL(import.meta.url),tag+id+'/'+key,work.sort((a,b)=>b.length-a.length),null,threads)
      }
      for(const [i,job] of jobs.entries())if(job){
        const row=rows[i],prior=inputs[i],t=take(key,job,prior.proof)
        const old=incumbent(row)
        const item=step?mark(row,new Set([prior.hash]),t,job.move):
          {...t,reward:0,parent:-1,origin:'anchor',duplicate:t.hash===prior.hash}
        item.step=step
        item.improved=improves(item,old)
        item.afterWin=!!old?.win
        row.push(item)
        const name=idOf(item.program)
        if(!examples.has(name))examples.set(name,[])
        examples.get(name).push(item)
      }
      const all=rows.flat(),wins=rows.map(incumbent).filter(t=>t.win)
      const saved=rows.flatMap((row,i)=>{
        const best=incumbent(row)
        return best.win?[{i:tasks[i].i,first:row.find(t=>t.win).rounds,rounds:best.rounds,
          better:row.filter(t=>t.improved&&t.afterWin).length}]:[]
      })
      summary={key,stage,step,maps:tasks.length,wins:wins.length,uniqueWins:all.filter(t=>t.win&&!t.duplicate).length,
        postWinTrials:all.filter(t=>t.afterWin).length,postWinGains:all.filter(t=>t.afterWin&&t.improved).length,
        faster:saved.filter(t=>t.rounds<t.first).length,roundsSaved:saved.reduce((n,t)=>n+t.first-t.rounds,0),
        attempts:all.length,duplicates:all.filter(t=>t.duplicate).length,actions:all.reduce((n,t)=>n+t.actions,0)}
      const book={...summary,plan:digest(selection),saved,games:rows.map((row,i)=>({
        i:tasks[i].i,history:row.map(summaryOf),best:incumbent(row).step}))}
      write(dir,'round-'+step,book,verify)
      parent=digest(book)
      if(work.length||step===until)console.log(JSON.stringify(summary))
    }
    return {summary,rows,inputs,tasks,hash:parent}
  }finally{unlock()}
}
if(isMainThread&&import.meta.main){
  const {values:v}=parseArgs({options:{threads:{type:'string'},until:{type:'string'},
    stage:{type:'string'},verify:{type:'boolean'}}})
  for(const k of ['stage','threads','until'])if(v[k])v[k]=Number(v[k])
  console.log('Completed', (await frontier(v)).hash)
}
