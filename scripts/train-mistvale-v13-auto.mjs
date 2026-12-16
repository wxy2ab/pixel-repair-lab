// Unattended, checkpointed policy iteration. Every stage commits its model,
// including failed challengers. The league alone can move the champion.
import assert from 'node:assert/strict'
import {existsSync,readFileSync,mkdirSync,writeFileSync,unlinkSync} from 'node:fs'
import {gzipSync,gunzipSync} from 'node:zlib'
import {availableParallelism} from 'node:os'
import {join} from 'node:path'
import {fileURLToPath} from 'node:url'
import {parseArgs} from 'node:util'
import {evaluate,stagnation} from './mistvale-v13-auto-gate.mjs'
import {search,arena,empty} from './mistvale-v13-auto-search.mjs'
import {fit,examples,windowLength} from './mistvale-v13-auto-fit.mjs'
import {observations,evolve,contest} from './mistvale-v13-auto-planner.mjs'
import {stagePath,digest,fingerprint,read,save,collect,archive} from './mistvale-v13-auto-jobs.mjs'
import {render} from './mistvale-v13-auto-report.mjs'
const root=fileURLToPath(new URL('../',import.meta.url))
const defaults={seed:1313,maps:128,evalMaps:64,budget:4,patience:5}
const packed=file=>JSON.parse(gunzipSync(readFileSync(file)))
const version=()=>digest(['fit','gate','jobs','planner'].map(n=>readFileSync(new URL('mistvale-v13-auto-'+n+'.mjs',import.meta.url),'utf8').replaceAll('\r\n','\n')))
export const runDir=name=>{
  assert.match(name,/^[a-zA-Z0-9][a-zA-Z0-9_-]{0,47}$/)
  return join(root,'training/mistvale/q-v13-auto',name)
}
export function options(args){
  const names=['name','seed','maps','eval-maps','budget','patience','threads','stages']
  const flags=['pause','resume','status','verify','replay','help','no-export']
  const {values:v}=parseArgs({args,options:Object.fromEntries([
    ...names.map(k=>[k,{type:'string'}]),...flags.map(k=>[k,{type:'boolean'}])])})
  const number=(k,min,max,fallback)=>{
    if(v[k]==null)return fallback
    const n=Number(v[k])
    assert.ok(Number.isSafeInteger(n)&&n>=min&&n<=max,'Invalid --'+k)
    return n
  }
  const name=v.name??'main',dir=runDir(name)
  const input={seed:number('seed',1,2147483646),maps:number('maps',1,16384),evalMaps:number('eval-maps',1,16384),
    budget:number('budget',1,64),patience:number('patience',2,100)}
  const settings=Object.fromEntries(Object.entries(input).filter(([,v])=>v!=null))
  assert.ok([v.status,v.pause,v.resume,v.verify||v.replay].filter(Boolean).length<=1,'Conflicting modes')
  return {...v,name,dir,settings,verify:!!(v.verify||v.replay),
    threads:number('threads',1,16,Math.max(1,Math.min(10,availableParallelism()-2))),
    stages:number('stages',1,65535,Infinity)}
}
export function lock(dir){
  mkdirSync(dir,{recursive:true})
  const path=join(dir,'trainer.pid')
  const create=()=>writeFileSync(path,String(process.pid),{flag:'wx'})
  try{create()}catch(e){
    if(e.code!=='EEXIST')throw e
    const pid=Number(readFileSync(path,'utf8'))
    assert.ok(Number.isSafeInteger(pid)&&pid>0,'Invalid lock file')
    try{process.kill(pid,0);throw Error('Trainer already active, PID '+pid)}
    catch(err){if(err.code!=='ESRCH')throw err}
    unlinkSync(path)
    create()
  }
  return ()=>{if(readFileSync(path,'utf8')===String(process.pid))unlinkSync(path)}
}
function settings(o){
  const file=join(o.dir,'config.json')
  const bootstrap=join(stagePath(o.dir,1),'initial-search.txt')
  if(!existsSync(file)){
    assert.ok(!o.verify,'Missing training run')
    const initial=existsSync(bootstrap)?{initialSource:fingerprint(bootstrap)}:{}
    save(file,{...defaults,...o.settings,...initial,source:fingerprint(),algorithm:version()})
  }
  const config=read(file)
  for(const [k,v] of Object.entries(o.settings))
    assert.equal(config[k],v,'A running experiment has fixed settings. Use another --name to change '+k)
  assert.equal(config.source,fingerprint(),'Simulation changed. Start another --name.')
  if(config.initialSource)assert.equal(config.initialSource,fingerprint(bootstrap))
  assert.equal(config.algorithm,version(),'Training code changed. Start another --name.')
  return config
}
function book(rows,gate,stage,champion,model,fitted,replay,league,prev,planner){
  const improved=rows.filter(t=>t.best>=0)
  const wins=a=>a.filter(t=>t.win).length
  const best=rows.map(t=>t.best<0?t.root:t.trials[t.best].after)
  const attempts=rows.flatMap(t=>t.trials)
  const sides=[gate.base,gate.candidate]
  return {stage,champion,promote:gate.promote,reason:gate.reason,planner,
    maps:rows.length,examples:fitted.examples,branches:attempts.length,improved:improved.length,
    originalWins:wins(rows.map(t=>t.root)),revisedWins:wins(best),
    changed:attempts.filter(t=>t.changed).length,
    evalMaps:league.length,wins:sides.map(t=>t.wins),timeouts:sides.map(t=>t.timeouts),
    attacks:sides.map(t=>t.attacksPerTurn),score:sides.map(t=>t.score),
    delta:gate.delta,deltaCI:gate.deltaCI,scoreDelta:gate.scoreDelta,gate,training:fitted.stats,
    hashes:{prev,model:digest(model),replay:digest(replay),search:digest(rows),arena:digest(league)}}
}
const same=(a,b,label)=>assert.equal(digest(a),digest(b),label)
function distinct(seen,data){
  for(const r of data){
    const {seed}=r.config
    assert.ok(!seen.has(seed)&&!seen.has(r.terrain),'Duplicate seed or terrain '+seed)
    seen.add(seed);seen.add(r.terrain)
  }
}
function trainSamples(rows){
  const paths=rows.flatMap(t=>t.probe?[t,t.probe]:[t])
  return {player:examples(paths),searcher:observations(paths)}
}
function plannerRecord(pool,rows,budget){
  const result=contest(rows,budget)
  const active=result?.promote?pool.challenger:pool.planner
  return {active:active?.stage??0,test:result,hash:digest(pool.challenger??null)}
}
const progressHistory=history=>history.map(t=>t.planner.test?.promote?{...t,promote:true}:t)
export async function execute(o){
  const {dir,name}=o,statusFile=join(dir,'status.json'),pauseFile=join(dir,'pause')
  if(o.help){
    console.log('node --import ./scripts/mistvale-v13-fast.mjs scripts/train-mistvale-v13-auto.mjs [--name main] [--threads 10] [--stages N] [--maps 128] [--eval-maps 64] [--budget 4] [--patience 5] [--seed 1313] [--no-export] [--status|--pause|--resume|--verify|--replay]')
    return
  }
  if(o.status){
    const {history,...s}=read(statusFile)
    console.log({...s,completed:history.length})
    return
  }
  if(o.pause){
    assert.ok(existsSync(join(dir,'config.json')),'Unknown run')
    save(pauseFile,'pause')
    console.log('Pause requested. In-flight games will finish.')
    return
  }
  const unlock=o.verify?()=>{}:lock(dir)
  let interrupt=false,update
  const stop=()=>{interrupt=true}
  process.on('SIGINT',stop);process.on('SIGTERM',stop)
  try{
    const config=settings(o),history=[],seen=new Set(),buffer=[]
    const {patience}=config
    let champion=empty(),previous=empty(),chain=digest(config),reset=0,planner
    const stageFile=(k,f)=>join(stagePath(dir,k),f)
    const modelAt=k=>read(stageFile(k,'model.json'))
    const persist=(phase,reason,stage,done=0,total=0)=>{
      if(o.verify)return
      const state={name,phase,stage,done,total,champion:champion.stage,patience,reason,
        stale:stagnation(progressHistory(history.slice(reset)),patience).stale,history}
      save(statusFile,state)
      save(join(dir,'index.html'),render(state))
    }
    const publish=async()=>{
      save(join(dir,'champion.json'),champion)
      if(o['no-export'])return
      const {exportOffline}=await import('./mistvale-v13-auto-export.mjs')
      const destination=join(root,'release','Mistvale-Auto-'+name+'.html')
      await exportOffline(champion,destination)
    }
    const replayPool=batch=>{
      buffer.push(batch)
      if(buffer.length>windowLength)buffer.shift()
    }
    const accept=(record,model,challenger)=>{
      history.push(record)
      chain=digest(record)
      previous=model
      if(record.promote)champion=model
      if(record.planner.test?.promote)planner=challenger
    }
    const pool=()=>({champion,previous})
    const trainers=k=>k===1?pool():{...pool(),planner,
      challenger:evolve(k,buffer.map(t=>t.searcher),planner)}
    const resumeFile=join(dir,'resets.json')
    const resets=existsSync(resumeFile)?read(resumeFile):[]
    for(let k=1;existsSync(stageFile(k,'summary.json'));k++){
      const t=read(stageFile(k,'summary.json')),model=modelAt(k)
      assert.ok(t.stage===k&&model.stage===k&&t.hashes.prev===chain&&t.hashes.model===digest(model))
      assert.equal(t.champion,t.promote?k:champion.stage)
      const replay=packed(stageFile(k,'examples.json.gz'))
      assert.equal(t.hashes.replay,digest(replay))
      const proposal=read(stageFile(k,'planner.json'))
      assert.equal(t.planner.hash,digest(proposal))
      const training=o.verify?trainers(k):null
      replayPool(replay)
      if(o.verify){
        same(training.challenger??null,proposal,'searcher')
        const rows=archive(dir,config,k,'search',training)
        const league=archive(dir,config,k,'arena',{...pool(),candidate:model})
        distinct(seen,rows);distinct(seen,league)
        same(trainSamples(rows),replay,'labels')
        const trained=fit(k,buffer.map(b=>b.player))
        same(trained.model,model,'weights')
        same(book(rows,evaluate(league),k,t.champion,model,trained,replay,league,chain,
          plannerRecord(training,rows,config.budget)),t,'stage record')
        if(o.replay){
          const a=rows.find(t=>t.probe)??rows.find(t=>t.best>=0)??rows[0],b=league.find(t=>t.changed)??league[0]
          const job=({i,config,seat,rival})=>({i,config,seat,rival})
          same(search(job(a),training,config.budget),a,'counterfactual replay')
          same(arena(job(b),{...pool(),candidate:model},true),b,'paired replay')
        }
        console.log('Verified stage',k)
      }else{
        const inventory=read(stageFile(k,'maps.json'))
        distinct(seen,inventory)
      }
      accept(t,model,proposal)
      if(resets.includes(k))reset=k
    }
    if(o.verify){
      assert.ok(history.length,'No completed stage')
      same(champion,read(join(dir,'champion.json')),'champion')
      return
    }
    if(o.resume&&existsSync(pauseFile))unlinkSync(pauseFile)
    const paused=()=>interrupt||existsSync(pauseFile)
    let current=history.length+1
    const progress=phase=>(done,total)=>{
      update={phase,stage:current,done,total}
      if(done===total||done%4===0){
        persist(phase,'running',current,done,total)
        console.log(name,current,phase,done+'/'+total)
      }
    }
    await publish()
    if(o.resume&&stagnation(progressHistory(history.slice(reset)),patience).stop){
      reset=history.length
      save(resumeFile,[...resets,reset])
    }
    for(let n=0;;n++){
      const state=stagnation(progressHistory(history.slice(reset)),patience)
      if(state.stop){
        persist('stopped',state.reason,current-1)
        console.log('Stopped',state.reason,'champion',champion.stage)
        return
      }
      if(paused()||n===o.stages){
        persist('paused',paused()?'manual':'stage-limit',current)
        return
      }
      const training=trainers(current)
      save(stageFile(current,'planner.json'),training.challenger??null)
      const rows=await collect(dir,config,current,'search',training,o.threads,progress('search'),paused)
      if(!rows||paused())break
      distinct(seen,rows)
      persist('fit','running',current)
      const replay=trainSamples(rows)
      replayPool(replay)
      const trained=fit(current,buffer.map(b=>b.player)),candidate=trained.model
      save(stageFile(current,'examples.json.gz'),gzipSync(JSON.stringify(replay)))
      save(stageFile(current,'model.json'),candidate)
      const league=await collect(dir,config,current,'arena',{...pool(),candidate},o.threads,progress('arena'),paused)
      if(!league||paused())break
      distinct(seen,league)
      const gate=evaluate(league),winner=gate.promote?current:champion.stage
      const summary=book(rows,gate,current,winner,candidate,trained,replay,league,chain,
        plannerRecord(training,rows,config.budget))
      save(stageFile(current,'maps.json'),[...rows,...league].map(({config:{seed},terrain})=>({config:{seed},terrain})))
      // Atomic commit. The disposable dashboard and champion can be rebuilt
      // from this chain even if the process stops before publication.
      save(stageFile(current,'summary.json'),summary)
      accept(summary,candidate,training.challenger)
      if(gate.promote)await publish()
      persist('ready',gate.reason,current)
      console.log('Stage',current,'search wins',summary.originalWins,summary.revisedWins,
        'arena',summary.wins,'timeouts',summary.timeouts,gate.reason,'champion',champion.stage)
      current++
    }
    persist('paused','manual',current,update?.done,update?.total)
  }catch(e){
    if(!o.verify&&update&&existsSync(statusFile)){
      const status={...read(statusFile),phase:'error',reason:'error'}
      save(statusFile,status);save(join(dir,'index.html'),render(status))
    }
    throw e
  }finally{
    process.off('SIGINT',stop);process.off('SIGTERM',stop)
    unlock()
  }
}
if(import.meta.main)await execute(options(process.argv.slice(2)))
