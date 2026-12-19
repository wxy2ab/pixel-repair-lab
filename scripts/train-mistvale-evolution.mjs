// Policy iteration with whole-game strategy experiments and an independent,
// equal-budget search league. Older V13 runs stay readable and resumable.
import assert from 'node:assert/strict'
import {existsSync,unlinkSync,statfsSync} from 'node:fs'
import {join} from 'node:path'
import {parseArgs} from 'node:util'
import {lock,runDir} from './train-mistvale-v13-auto.mjs'
import {empty,schedule} from './mistvale-v13-auto-search.mjs'
import {digest,read,save,stagePath,fingerprint} from './mistvale-v13-auto-jobs.mjs'
import {evaluate} from './mistvale-v13-auto-gate.mjs'
import {observations,evolve} from './mistvale-v13-auto-planner.mjs'
import {render} from './mistvale-evolution-report.mjs'
import {exportOffline} from './mistvale-v13-auto-export.mjs'
import {examples,fit,windowLength} from './mistvale-evolution-fit.mjs'
import {selectProbes,learnRedundancy} from './mistvale-evolution-search.mjs'
import {diagnose,mutations,learnProgram,plannerGate,failureAnalysis} from './mistvale-evolution-strategy.mjs'
import {root,batch,version,archived,environment,packed,compress} from './mistvale-evolution-jobs.mjs'
import {pilot,history as original} from './mistvale-evolution-pilot.mjs'
import {guardedFit} from './mistvale-evolution-transfer.mjs'
import {opponents,forkSeed} from './mistvale-evolution-panels.mjs'
import {simulation,extendedBatch} from './mistvale-evolution-workers.mjs'
import {identity,validatePlayer} from './mistvale-evolution-runtime.mjs'
import {nextExperiment,compareExperiment} from './mistvale-evolution-adapt.mjs'

const originalSource=legacy=>digest([environment(legacy),version([
  legacy?archived('train-mistvale-evolution'):'../training/mistvale/evolution/v2/train-mistvale-evolution.txt',
  ...['fit','pilot','strategy'].map(n=>'mistvale-evolution-'+n+'.mjs'),
  ...(legacy?[archived('mistvale-evolution-search')]:
    ['search','support','transfer','panels','budget'].map(n=>'mistvale-evolution-'+n+'.mjs')),
  ...['planner','jobs','gate'].map(n=>'mistvale-v13-auto-'+n+'.mjs')])])
const source=()=>digest([originalSource(false),simulation(),version([import.meta.url,'mistvale-evolution-adapt.mjs'])])
const basePath=join(root,'training/mistvale/evolution')
const path=(dir,k,f)=>join(stagePath(dir,k),f)
const defaults={seed:1313,maps:128,evalMaps:64,budget:4,patience:3,warm:true}
export function options(args){
  const numbers={threads:16,stages:65535,seed:2147483646,maps:16384,'eval-maps':16384,budget:64,patience:100}
  const {values:v}=parseArgs({args,options:Object.fromEntries([
    ...['name','from',...Object.keys(numbers)].map(k=>[k,{type:'string'}]),
    ...['pause','resume','status','verify','cold','no-export','upgrade'].map(k=>[k,{type:'boolean'}])])})
  for(const [k,limit] of Object.entries(numbers))if(v[k]!=null){
    const n=Number(v[k])
    assert.ok(Number.isSafeInteger(n)&&n>0&&n<=limit,'Invalid --'+k)
    v[k]=n
  }
  const name=v.name??'river'
  assert.match(name,/^[a-zA-Z0-9][a-zA-Z0-9_-]{0,47}$/)
  assert.ok(!['pilot','warmup','v1','v2','support','targeted','transfer','control-wind','control-heads',
    'trials','slices','replication','budget-audit','final-panels'].includes(name.toLowerCase()))
  assert.ok([v.status,v.pause,v.resume,v.verify].filter(Boolean).length<=1)
  if(v.upgrade)assert.ok(v.resume,'Use --upgrade together with --resume')
  const settings={}
  for(const key of ['maps','seed','budget','patience'])if(v[key])settings[key]=v[key]
  if(v['eval-maps'])settings.evalMaps=v['eval-maps']
  if(v.cold)settings.warm=false
  return {...v,settings,name,dir:join(basePath,name),threads:v.threads??8,stages:v.stages??Infinity}
}
function configuration(o){
  const file=join(o.dir,'config.json')
  if(!existsSync(file)){
    assert.ok(!o.verify&&!o.upgrade,'No training run')
    const initial=validatePlayer(o.from?read(o.from):empty())
    // Fork any previously archived player into a separate, immutable run.
    const baseline={...initial,stage:0}
    const origin=digest(initial)
    save(file,{...defaults,seed:o.from?forkSeed(origin):defaults.seed,...o.settings,source:source(),baseline,origin})
  }
  const c=read(file)
  for(const [k,v] of Object.entries(o.settings))assert.equal(c[k],v,'Use a new --name to change '+k)
  if(o.from)assert.equal(c.origin,digest(read(o.from)))
  assert.ok([source(),originalSource(false),originalSource(true)].includes(c.source),
    'Training code changed. Fork the champion into a new --name.')
  return c
}
// Keep both earlier generations addressable. A started stage always retains
// its original source, player selection, worker keys and planner test.
function upgrade(o,c){
  const current=source(),v2=originalSource(false)
  if(c.source===current)return {current,v2,first:1,extended:1}
  const earlier=join(o.dir,'upgrade.json'),latest=join(o.dir,'upgrade-v3.json')
  let first=c.source===v2?1:Infinity
  if(existsSync(earlier)){
    const old=read(earlier)
    assert.equal(old.previous,c.source)
    assert.equal(old.current,v2)
    assert.ok(Number.isSafeInteger(old.first)&&old.first>0)
    first=old.first
  }
  if(!existsSync(latest)){
    if(o.verify)return {current,v2,first,extended:Infinity}
    assert.ok(o.upgrade,'Use --resume --upgrade for the next training generation')
    let next=1
    while(existsSync(path(o.dir,next,'plan.json'))||existsSync(path(o.dir,next,'planner.json')))next++
    save(latest,{first:next,previous:Number.isFinite(first)?v2:c.source,current})
  }
  const record=read(latest)
  assert.equal(record.previous,Number.isFinite(first)?v2:c.source)
  assert.equal(record.current,current,'Upgraded training code changed')
  assert.ok(Number.isSafeInteger(record.first)&&record.first>0&&(!Number.isFinite(first)||record.first>=first))
  return {current,v2,first:Math.min(first,record.first),extended:record.first}
}
export function samples(rows){
  const paths=rows.flatMap(r=>r.probe?[r,r.probe]:[r])
  const searcher=[],seen=new Set()
  for(const r of paths){
    const obs=observations([r])
    for(const [i,t] of r.trials.entries()){
      const key=[r.config.seed,r.seat,r.trials[t.parent]?.after.hash??r.root.hash,t.at,t.choice].join('/')
      if(seen.has(key))continue
      seen.add(key)
      searcher.push(obs[i])
    }
  }
  return {player:examples(paths),searcher,redundancy:learnRedundancy(rows)}
}
function manifest(config,seen){
  const batches=[]
  if(config.warm){
    assert.equal(fingerprint(),read(join(runDir('main'),'config.json')).source)
    for(let k=1;k<=5;k++){
      const rows=original(k)
      remember(rows,seen)
      batches.push(samples(rows))
    }
  }
  return batches
}
function remember(records,seen){
  for(const r of records){
    const {seed}=r.config
    assert.ok(!seen.has(seed)&&!seen.has(r.terrain),'Duplicate map '+seed)
    seen.add(seed);seen.add(r.terrain)
  }
}
const indexRows=rows=>rows.map(({config:{seed},terrain})=>({config:{seed},terrain}))
const same=(a,b,label)=>assert.equal(digest(a),digest(b),label)
const legacyEffective=m=>digest([m.heads,m.program??null,m.strategyLimit??null])
export const effective=m=>digest(identity(m))
function programTrials(rows,plans,played){
  return plans.map((program,j)=>({program,pairs:rows.map((r,i)=>{
    const t=played[i*plans.length+j]
    assert.equal(t.terrain,r.terrain)
    assert.equal(t.seed,r.config.seed)
    return {seed:t.seed,context:t.context,seat:r.seat,base:r.root,candidate:t.outcome}
  })}))
}
function scorecard(rows,gate,test,planner,fitted){
  const final=rows.map(t=>t.best<0?t.root:t.trials[t.best].after)
  const sides=[gate.base,gate.candidate]
  const work={rounds:0,turns:0,actions:0,branches:0}
  for(const r of rows)for(const cost of [r.rootCost,r.cost,r.probe?.cost]){
    if(cost)for(const k in work)work[k]+=cost[k]??0
  }
  return {work,maps:rows.length,improved:rows.filter(t=>t.best>=0).length,
    branches:rows.reduce((n,r)=>n+r.trials.length,0),examples:fitted.examples,
    originalWins:rows.filter(t=>t.root.win).length,revisedWins:final.filter(t=>t.win).length,
    evalMaps:gate.maps,wins:sides.map(t=>t.wins),timeouts:sides.map(t=>t.timeouts),
    attacks:sides.map(t=>t.attacksPerTurn),score:sides.map(t=>t.score),
    delta:gate.delta,scoreDelta:gate.scoreDelta,deltaCI:gate.deltaCI,reason:gate.reason,
    promote:gate.promote,planner:{active:planner?.stage??0,test},gate}
}
export async function execute(o){
  const {dir,name,verify}=o
  const stop=join(dir,'pause'),status=join(dir,'status.json')
  if(o.status){
    const {history,...state}=read(status)
    console.log({...state,completed:history.length})
    return
  }
  if(o.pause){
    assert.ok(existsSync(join(dir,'config.json')))
    save(stop,'pause')
    return
  }
  const unlock=verify?()=>{}:lock(dir)
  let interrupted=false
  const interrupt=()=>{interrupted=true}
  const paused=()=>!verify&&(interrupted||existsSync(stop))
  process.on('SIGINT',interrupt);process.on('SIGTERM',interrupt)
  try{
    const c=configuration(o),history=[],seen=new Set()
    const revision=upgrade(o,c)
    if(o.resume&&existsSync(stop))unlinkSync(stop)
    const batches=manifest(c,seen)
    const forked=c.origin!==digest(empty())
    const initial=c.warm?(await pilot(1,true)).map(g=>({program:g.program,gate:g.result})):[]
    let champion=c.baseline,previous=champion,planner,chain=digest([c,batches,initial])
    let stage=1,added=0,phase='ready',done=0,total=0
    const push=data=>{batches.push(data);if(batches.length>windowLength)batches.shift()}
    const persist=(state,reason='running')=>{
      if(verify)return
      const diagnosis=diagnose(history,c.patience)
      const row={name,stage,forked,champion:champion.stage,stale:diagnosis.stale,patience:c.patience,
        diagnosis,phase:state,reason,done,total,history:history.map(r=>{
          const {hashes,training,gate,strategy,...rest}=r
          return rest
        })}
      save(status,row)
      save(join(dir,'index.html'),render(row))
    }
    function publish(){
      if(verify)return
      save(join(dir,'champion.json'),champion)
      if(!o['no-export']){
        const output=join(root,'release','Mistvale-Evolution-'+name+'.html')
        if(!exportOffline(champion,output))console.warn('Offline template unavailable')
      }
    }
    const apply=(summary,model,proposal,data)=>{
      assert.equal(summary.stage,stage)
      assert.equal(summary.source,stage>=revision.extended?revision.current:
        stage>=revision.first?revision.v2:undefined,'Changed algorithm boundary')
      assert.equal(summary.champion,summary.promote?stage:champion.stage)
      assert.equal(summary.hashes.prev,chain)
      assert.equal(digest(model),summary.hashes.model)
      assert.equal(digest(data),summary.hashes.data)
      assert.equal(digest(proposal),summary.hashes.proposal)
      if(summary.promote)champion=model
      if(summary.planner.test?.promote)planner=proposal
      assert.equal(summary.planner.active,planner?.stage??0)
      chain=digest(summary)
      history.push(summary)
      previous=model
      push(data)
      stage++
    }
    const file=f=>path(dir,stage,f)
    // The summary commits a stage. A half-written stage is recovered by
    // checking every existing job against the exact model that created it.
    if(!verify)while(existsSync(file('summary.json'))){
      const summary=read(file('summary.json')),maps=read(file('maps.json'))
      assert.equal(summary.hashes.maps,digest(maps))
      if(stage>=revision.extended)assert.equal(summary.hashes.fit,digest(read(file('fit.json'))))
      remember(maps,seen)
      apply(summary,read(file('model.json')),read(file('planner.json')),packed(file('examples.json.gz')))
    }
    publish()
    for(;;){
      if(verify&&!existsSync(file('summary.json'))){
        assert.ok(history.length>0,'No committed stage')
        same(champion,read(join(dir,'champion.json')),'champion')
        return history
      }
      if(paused()||added===o.stages){
        persist('paused',paused()?'manual':'stage-limit')
        return history
      }
      if(!verify){
        const disk=statfsSync(dir)
        if(disk.bavail*disk.bsize<5*1024**3){persist('paused','disk-space');return history}
      }
      assert.equal(source(),revision.current,'Training source changed during run')
      const modern=stage>=revision.first,extended=stage>=revision.extended
      const workerSource=extended?revision.current:modern?revision.v2:c.source
      const diagnosis=diagnose(history,c.patience)
      const challenger=evolve(stage,batches.map(b=>b.searcher),planner)
      if(challenger)Object.assign(challenger,{profile:diagnosis.search,redundancy:batches.at(-1).redundancy})
      if(modern&&challenger)challenger.budgetAware=true
      const experiment=extended?nextExperiment(history,champion,diagnosis,c.seed):null
      const plans=mutations(history,experiment?{...diagnosis,variants:diagnosis.variants-1}:diagnosis,c.seed,initial)
      const pool={champion,previous}
      const record=(name,value)=>{
        if(!verify)save(file(name),value)
        else same(value,read(file(name)),name)
      }
      record('planner.json',challenger??null)
      record('plan.json',{diagnosis,plans,...(extended?{experiment}:{})})
      const collect=async(label,tasks,weights=pool)=>{
        phase=label
        const progress=(n,m)=>{
          done=n;total=m
          if(!verify&&(n===m||n%4===0)){
            console.log(name,stage,phase,n+'/'+m)
            persist(phase)
          }
        }
        const run=extended?extendedBatch:batch
        const result=await run({tasks,pool:weights,threads:o.threads,source:workerSource,paused,progress,verify})
        if(!result)persist('paused','manual')
        return result
      }
      // Reserve high stage numbers in the old bijection for these new maps.
      const train=schedule(c,stage+8192,'search')
      const probes=selectProbes(train,stage)
      const rows=await collect('search',train.map(job=>({type:'search',budget:c.budget,
        job:{...job,probe:probes.has(job.i)},file:file('search/'+job.i+'.json.gz')})),
        {...pool,planner,challenger})
      if(!rows)return history
      remember(rows,seen)
      const data=samples(rows)
      const game=(job,weights,filename)=>({type:'play',job,weights,file:file(filename+'.json.gz')})
      const programs=train.flatMap(job=>plans.map((program,j)=>
        game(job,{...champion,program},'program/'+job.i+'-'+j)))
      const testsOfEdit=experiment?train.map(job=>
        game(job,{...champion,...experiment.patch},'program/'+job.i+'-experiment')):[]
      const played=await collect('program',[...programs,...testsOfEdit])
      if(!played)return history
      const groups=programTrials(rows,plans,played)
      data.programs=groups
      const comparison=experiment?compareExperiment(experiment,rows,played.slice(programs.length)):null
      if(comparison)data.experiment=comparison
      if(verify)same(data,packed(file('examples.json.gz')),'examples')
      else compress(file('examples.json.gz'),data)
      persist('fit')
      const strict=diagnosis.profile==='strict'
      const strategy=learnProgram(groups,champion.program??null,strict)
      const trainPlayer=modern?guardedFit:fit
      const fitted=trainPlayer(stage,[...batches,data].slice(-windowLength).map(b=>b.player),champion,diagnosis.profile)
      const candidate=comparison?.selected?{...champion,...comparison.patch,stage}:fitted.model
      const useProgram=strategy.accept&&!comparison?.selected
      if(useProgram)candidate.program=strategy.program
      const key=extended?effective:legacyEffective
      const unchanged=key(champion)===key(candidate)
      if(extended)record('fit.json',{model:fitted.model,program:strategy.program})
      record('model.json',candidate)
      const panel=schedule(c,stage+8192,'arena')
      const tests=modern?opponents(panel,stage):panel.map(job=>({...job,rival:job.i%2?'v1312':'champion'}))
      const arena=await collect('arena',tests.flatMap(job=>{
        const base=game(job,champion,'arena/'+job.i+'-base')
        return unchanged?[base]:[base,game(job,candidate,'arena/'+job.i+'-candidate')]
      }))
      if(!arena)return history
      const pairs=tests.map((job,i)=>{
        const a=arena[i*(unchanged?1:2)],b=unchanged?a:arena[i*2+1]
        assert.equal(a.terrain,b.terrain)
        return {...job,seed:job.config.seed,terrain:a.terrain,base:a.outcome,candidate:b.outcome}
      })
      remember(pairs,seen)
      const gate=evaluate(pairs),test=plannerGate(rows,c.budget)
      const maps=indexRows([...rows,...pairs])
      const summary={stage,champion:gate.promote?stage:champion.stage,diagnosis,unchanged,
        programAccepted:useProgram,forked,
        ...scorecard(rows,gate,test,test?.promote?challenger:planner,fitted),
        failure:failureAnalysis(pairs),training:fitted.stats,strategy,
        hashes:{prev:chain,model:digest(candidate),data:digest(data),proposal:digest(challenger??null),
          search:digest(rows),program:digest(played),arena:digest(arena),maps:digest(maps)}}
      if(modern)summary.source=workerSource
      if(extended){
        summary.experiment=comparison
        summary.hashes.fit=digest({model:fitted.model,program:strategy.program})
      }
      assert.equal(source(),revision.current,'Refusing to commit mixed versions')
      record('maps.json',maps)
      record('summary.json',summary)
      console.log(verify?'Verified':'Completed',stage,'wins',summary.wins,'timeouts',summary.timeouts,
        gate.reason,'planner',test?.reason,'next',diagnose([...history,summary],c.patience))
      apply(summary,candidate,challenger??null,data)
      if(gate.promote)publish()
      done=total=0
      added++
      persist('ready',gate.reason)
    }
  }catch(e){
    if(!verify&&existsSync(status)){
      const state={...read(status),phase:'error',reason:'error'}
      save(status,state);save(join(dir,'index.html'),render(state))
    }
    throw e
  }finally{
    process.off('SIGINT',interrupt);process.off('SIGTERM',interrupt)
    unlock()
  }
}
if(import.meta.main)await execute(options(process.argv.slice(2)))
