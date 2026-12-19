// Does a discovered strategy still work when the combat sequence changes?
// Stream zero reproduces the training witness. Score new streams separately.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {parseArgs} from 'node:util'
import {isMainThread,workerData} from 'node:worker_threads'
import {lock} from './train-mistvale-v13-auto.mjs'
import {batch} from './mistvale-parallel.mjs'
import {read,save,digest} from './mistvale-v13-auto-jobs.mjs'
import {packed,compress,root,version} from './mistvale-evolution-jobs.mjs'
import {M} from './mistvale-v13-auto-search.mjs'
import {open,play} from './mistvale-v138-ffa.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {simulation} from './mistvale-evolution-workers.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {confirm} from './mistvale-evolution-confirm.mjs'
import {traceHash} from './mistvale-evolution-rescue.mjs'
import {withAdaptive} from './mistvale-evolution-adaptive-menu.mjs'
import {adaptiveDriver} from './mistvale-evolution-adaptive-driver.mjs'
import {adaptiveInput} from './mistvale-evolution-adaptive-input.mjs'
import {lineage} from './mistvale-evolution-adaptive-tree.mjs'
import {recorder,executeRecipe} from './mistvale-evolution-adaptive-recipe.mjs'

const tag='adaptive-stability/',parent=join(root,'training/mistvale/evolution/adaptive/hard')
const dir=join(parent,'stability-6'),label=t=>t.stage+'-'+t.i
const source=()=>digest([simulation(),version(['known-forts','sortie','confirm','recruit-menu',
  'adaptive-town','adaptive-menu','adaptive-driver','adaptive-recipe','adaptive-input',
  'adaptive-tree','adaptive-stability'].map(k=>'mistvale-evolution-'+k+'.mjs'))])
const file=(job,k)=>join(dir,'games',label(job),k+'.json.gz')
function prepare(){
  const input=adaptiveInput('hard'),cfg=read(join(parent,'config.json')),book=read(join(parent,'until-6.json'))
  assert.equal(digest(cfg),book.key)
  assert.equal(cfg.input,input.hash)
  assert.deepEqual(cfg.tasks,input.tasks)
  assert.deepEqual(book.games.map(label),cfg.tasks.map(label))
  const jobs=cfg.tasks.filter((t,i)=>book.games[i].plain.win)
  assert.deepEqual(jobs.map(label),book.arms.plain.solved)
  return {input,book,cfg:{source:source(),training:digest(book),jobs}}
}
function witness(job,book){
  const arm=book.games.find(t=>label(t)===label(job)).plain
  const records=[]
  let link=digest([book.key,job,'plain'])
  for(let k=0;k<=arm.attempts;k++){
    const {prev,data,cost,hash}=packed(join(parent,'games',label(job),'plain-'+k+'.json.gz'))
    assert.equal(prev,link)
    link=digest([prev,data,cost])
    assert.equal(link,hash)
    records.push(data)
  }
  assert.ok(arm.win&&records.at(-1).outcome.win)
  assert.equal(link,arm.link)
  return {edits:lineage(records,records.length-1),outcome:records.at(-1).outcome}
}
function extract(row,pool,proof){
  const r=recorder()
  withAdaptive(()=>{
    const controller=M.v1313Turn
    M.v1313Turn=(v,m,...args)=>{
      if(!m?.decide)return controller(v,m,...args)
      return controller(v,{...m,decide(kind,plans,natural){
        const choice=m.decide(kind,plans,natural)
        r.record(kind,plans,natural,choice)
        return choice
      }},...args)
    }
    confirm(row,pool,proof.edits,proof.outcome)
  })
  assert.equal(r.steps.length,proof.edits.length)
  return r.steps
}

export function gameFor({seat,config,rival,terrain},pool,stream,steps){
  const game=open(config)
  try{
    const combat=game.s.rng=(game.s.rng+Math.imul(stream,0x9e3779b9))>>>0
    assert.equal(digest(M.mapOf(game.view()).tiles),terrain)
    const original=game.view
    game.view=()=>{
      const view=original()
      view.config.seed=0
      return view
    }
    const policy=executeRecipe(steps??[])
    const players=config.races.map((_,k)=>{
      const memory={}
      if(k!==seat){
        if(['champion','previous'].includes(rival))return v=>M.v1313Turn(v,{memory,weights:pool[rival]})
        return v=>M[rival+'Turn'](v,{...M[rival+'Model'],memory})
      }
      const model={memory,weights:pool.champion}
      return steps?v=>adaptiveDriver(M,M.v1313Turn,v,model,policy.decide):v=>M.v1313Turn(v,model)
    })
    const trace=[]
    const result=play(game,players,undefined,(v,k,a)=>trace.push([k,v.round,a]))
    return {combat,used:policy.used(),win:result.winner===seat,result,trace,hash:traceHash(trace)}
  }finally{game.dispose()}
}
function inspect(row,steps,proof,stream,a,b){
  assert.equal(a.combat,b.combat)
  assert.equal(a.used,0)
  assert.ok(b.used>=0&&b.used<=steps.length)
  for(const game of [a,b]){
    assert.equal(game.hash,traceHash(game.trace))
    assert.equal(game.win,game.result.winner===row.seat)
  }
  if(!b.used)assert.deepEqual(a,b)
  if(!stream){
    assert.equal(a.hash,row.root.hash)
    assert.equal(b.hash,proof.outcome.hash)
    assert.equal(b.used,steps.length)
    assert.ok(b.win&&!a.win)
  }
  return {stream,combat:a.combat,used:b.used,complete:b.used===steps.length,
    changed:a.hash!==b.hash,old:a.win,win:b.win,spent:a.trace.length+b.trace.length}
}
if(workerData?.startsWith?.(tag)){
  const {key,streams,verify}=JSON.parse(workerData.slice(tag.length))
  runtime()
  installKnownForts(M)
  const {input,book,cfg}=prepare()
  assert.equal(digest(cfg),key)
  await batch(new URL(import.meta.url),workerData,null,job=>{
    const {row,pool}=input.load(job),proof=witness(job,book)
    const steps=extract(row,pool,proof)
    const runs=[]
    for(let stream=0;stream<=streams;stream++){
      const path=file(job,stream)
      if(!existsSync(path)){
        assert.ok(!verify)
        const a=gameFor(row,pool,stream,null),b=gameFor(row,pool,stream,steps)
        inspect(row,steps,proof,stream,a,b)
        compress(path,{a,b,hash:digest([key,job,steps,stream,a,b])})
      }
      const {a,b,hash}=packed(path)
      assert.equal(digest([key,job,steps,stream,a,b]),hash)
      runs.push({hash,...inspect(row,steps,proof,stream,a,b)})
    }
    assert.equal(new Set(runs.map(t=>t.combat)).size,streams+1)
    return {id:label(job),steps,runs}
  })
}
export async function stability({threads=4,streams=3,verify=false}={}){
  assert.ok(Number.isInteger(threads)&&threads>=1&&threads<=16)
  assert.ok(Number.isInteger(streams)&&streams>=1&&streams<=16)
  const {cfg}=prepare(),key=digest(cfg)
  const unlock=verify?()=>{}:lock(dir)
  function write(name,v){
    const path=join(dir,name+'.json')
    if(verify||existsSync(path))assert.equal(digest(read(path)),digest(v))
    else save(path,v)
  }
  try{
    write('config',cfg)
    const games=await batch(new URL(import.meta.url),tag+JSON.stringify({key,streams,verify}),cfg.jobs,null,threads)
    const fresh=games.flatMap(g=>g.runs.slice(1))
    const count=f=>fresh.filter(f).length
    const report={key,streams,original:games.length,newPairs:fresh.length,changed:count(t=>t.changed),
      complete:count(t=>t.complete),base:count(t=>t.old),wins:count(t=>t.win),
      gained:count(t=>!t.old&&t.win),lost:count(t=>t.old&&!t.win),
      spent:fresh.reduce((s,t)=>s+t.spent,0)}
    write('streams-'+streams,{...report,games})
    return report
  }finally{unlock()}
}
if(isMainThread&&import.meta.main){
  const {values:v}=parseArgs({options:{streams:{type:'string'},threads:{type:'string'},verify:{type:'boolean'}}})
  for(const k of ['threads','streams'])if(v[k]!==undefined)v[k]=Number(v[k])
  console.log(await stability(v))
}
