// Inspect the existing River journal. Nothing in this module publishes a
// model or asks the trainer to write. Deep checks reconstruct all in-flight
// task identities. A real restart separately invokes the trainer's verifier.
import assert from 'node:assert/strict'
import {readFileSync,existsSync,readdirSync,statSync} from 'node:fs'
import {join} from 'node:path'
import {gunzipSync} from 'node:zlib'
import {createHash} from 'node:crypto'

export const digest=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex')
export const read=path=>JSON.parse(readFileSync(path,'utf8'))
const packed=path=>JSON.parse(gunzipSync(readFileSync(path)))
const pos=(n,max)=>Number.isSafeInteger(n)&&n>0&&n<=max
const stageDir=(dir,k)=>join(dir,'stage-'+String(k).padStart(6,'0'))
const latest=p=>existsSync(p)?statSync(p).mtimeMs:0
const rounds=['search','program','arena']
export function progress(dir){
  const file=join(dir,'status.json')
  const s=read(file)
  assert.equal(s.name,'river')
  assert.ok(pos(s.stage,65535)&&s.history?.length===s.stage-1,'Inconsistent history')
  assert.ok([...rounds,'fit','ready','error','paused'].includes(s.phase))
  const stage=stageDir(dir,s.stage)
  const counts={},times=[]
  for(const name of rounds){
    const path=join(stage,name)
    const files=existsSync(path)?readdirSync(path).filter(f=>f.endsWith('.json.gz')):[]
    counts[name]=files.length
    for(const f of files)times.push(latest(join(path,f)))
  }
  const last=Math.max(0,...times,latest(join(stage,'plan.json')),latest(join(stage,'model.json')),
    latest(join(stageDir(dir,s.stage-1),'summary.json')))
  return {stage:s.stage,phase:s.phase,reason:s.reason,done:s.done,total:s.total,counts,last,
    pause:existsSync(join(dir,'pause')),statusModified:latest(file)}
}

// Summaries are paired, but samples across stages are different. A warning
// is descriptive. Never promote, stop or restart on this signal.
export function trends(rows,patience){
  const end=rows.at(-1)
  assert.ok(end&&pos(patience,100))
  const window=Math.max(3,patience)
  function metrics(xs){
    const sum=f=>xs.reduce((n,t)=>n+f(t),0)
    const seen=xs.filter(t=>t.experiment)
    const pair=(f,k)=>sum(t=>f(t)?.[k]??0)
    const trainingWins=sum(t=>t.revisedWins-t.originalWins)
    const trainingMaps=sum(t=>t.maps)
    return {stages:xs.map(t=>t.stage),trainingMaps,trainingWins,
      repairedFraction:trainingWins/Math.max(1,trainingMaps-sum(t=>t.originalWins)),
      arenaMaps:sum(t=>t.evalMaps),arenaNet:sum(t=>t.wins[1]-t.wins[0]),
      extraTimeouts:sum(t=>t.timeouts[1]-t.timeouts[0]),
      arenaGained:pair(t=>t.gate,'gained'),arenaLost:pair(t=>t.gate,'lost'),
      confidenceLower:xs.map(t=>t.gate?.deltaCI?.[0]??null),
      plannerMaps:pair(t=>t.planner.test,'maps'),
      plannerGained:pair(t=>t.planner.test,'gained'),plannerLost:pair(t=>t.planner.test,'lost'),
      plannerBaseActions:pair(t=>t.planner.test?.work,'baseUsed'),
      plannerCandidateActions:pair(t=>t.planner.test?.work,'candidateUsed'),
      plannerNet:sum(t=>(t.planner.test?.gained??0)-(t.planner.test?.lost??0)),
      experiments:seen.map(t=>({stage:t.stage,family:t.experiment.family,changed:t.experiment.changed,
        maps:t.maps,selected:!!t.experiment.selected})),
      reasons:xs.map(t=>t.reason)}
  }
  const recent=metrics(rows.slice(-window)),prior=metrics(rows.slice(-2*window,-window))
  const modelStale=end.stage-end.champion,plannerStale=end.stage-end.planner.active
  const warnings=[]
  if(modelStale>=patience)warnings.push('model-plateau')
  if(plannerStale>=patience)warnings.push('planner-plateau')
  if(recent.plannerNet<0&&recent.plannerMaps>0)warnings.push('negative-planner-pairs')
  if(recent.arenaNet<0&&recent.arenaMaps>0)warnings.push('negative-arena-pairs')
  if(recent.extraTimeouts>0)warnings.push('extra-timeouts')
  if(prior.stages.length===window&&recent.repairedFraction+.05<prior.repairedFraction)warnings.push('fewer-search-repairs')
  return {champion:end.champion,planner:end.planner.active,modelStale,plannerStale,recent,prior,warnings}
}
function sameHash(path,expected,compressed=false){
  const x=compressed?packed(path):read(path)
  assert.equal(digest(x),expected,'Checkpoint mismatch '+path)
  return x
}
export function committed(dir){
  const config=read(join(dir,'config.json')),status=read(join(dir,'status.json'))
  assert.ok(pos(config.maps,16384)&&pos(config.evalMaps,16384))
  assert.ok(status.name==='river'&&pos(status.stage,65535)&&status.history.length===status.stage-1)
  const ids=readdirSync(dir).filter(n=>/^stage-\d{6}$/.test(n)).map(n=>+n.slice(6)).sort((a,b)=>a-b)
  assert.ok(ids.length>=status.stage-1&&ids.every((k,i)=>k===i+1&&k<=status.stage),'Stage gap')
  let source=config.source,champion=config.baseline,previous=champion,planner
  const boundaries=[]
  for(const file of ['upgrade.json','upgrade-v3.json']){
    const path=join(dir,file)
    if(!existsSync(path))continue
    const change=read(path)
    assert.equal(change.previous,source)
    assert.ok(pos(change.first,status.stage)&&change.first>=(boundaries.at(-1)?.first??1))
    boundaries.push(change)
    source=change.current
  }
  const rows=[],policies=new Map()
  let chain
  for(const [i,projection] of status.history.entries()){
    const k=i+1,stage=stageDir(dir,k)
    const raw=read(join(stage,'summary.json')),{hashes,training,gate,strategy,...visible}=raw
    assert.deepEqual(visible,projection,'Status diverged at '+k)
    assert.equal(raw.stage,k)
    assert.equal(raw.maps,config.maps)
    if(chain)assert.equal(hashes.prev,chain,'Broken chain at '+k)
    if(raw.source)assert.equal(raw.source,boundaries.findLast(t=>t.first<=k)?.current??config.source)
    assert.equal(raw.champion,raw.promote?k:champion.stage)
    previous=sameHash(join(stage,'model.json'),hashes.model)
    if(raw.promote)champion=previous
    const proposal=sameHash(join(stage,'planner.json'),hashes.proposal)
    if(raw.planner.test?.promote)planner=proposal
    assert.equal(raw.planner.active,planner?.stage??0)
    sameHash(join(stage,'maps.json'),hashes.maps)
    sameHash(join(stage,'examples.json.gz'),hashes.data,true)
    if(hashes.fit)sameHash(join(stage,'fit.json'),hashes.fit)
    const {stage:_,schema,note,...policy}=previous
    const key=digest(policy)
    if(!policies.has(key))policies.set(key,[])
    policies.get(key).push(k)
    rows.push(raw)
    chain=digest(raw)
  }
  assert.ok(chain,'No committed checkpoint')
  assert.ok(!existsSync(join(stageDir(dir,status.stage),'summary.json')),'Concurrent commit, resample')
  assert.equal(status.champion,champion.stage)
  sameHash(join(dir,'champion.json'),digest(champion))
  const signals=trends(rows,config.patience)
  signals.repeatedPolicies=[...policies.values()].filter(xs=>xs.length>1)
  return {source,chain,config,status,signals,champion,previous,planner,boundaries}
}

// Command-line --deep is observational. Keys must match the exact pool,
// source, menu, probe membership and assigned map, not just a valid gzip.
export async function inFlight(dir,c){
  const {config,status:{stage,phase,done},champion,previous,planner,source}=c
  const folder=stageDir(dir,stage),planFile=join(folder,'plan.json')
  if(!existsSync(planFile)){
    assert.ok(phase==='ready'||phase==='paused')
    assert.ok(!rounds.some(k=>existsSync(join(folder,k))))
    return {records:0,hash:digest([])}
  }
  const plan=read(planFile),challenger=read(join(folder,'planner.json'))
  const {schedule}=await import('./mistvale-v13-auto-search.mjs')
  const {selectProbes}=await import('./mistvale-evolution-search.mjs')
  const {opponents}=await import('./mistvale-evolution-panels.mjs')
  const {effective}=await import('./train-mistvale-evolution.mjs')
  const jobs=schedule(config,stage+8192,'search'),probes=selectProbes(jobs,stage)
  const search=digest({source,pool:{champion,previous,planner,challenger}})
  const play=digest({source,pool:{champion,previous}})
  const sets={search:new Map(),program:new Map(),arena:new Map()}
  for(const job of jobs){
    sets.search.set(String(job.i),{id:search,type:'search',job:{...job,probe:probes.has(job.i)},budget:config.budget})
    for(const [j,program]of plan.plans.entries())
      sets.program.set(job.i+'-'+j,{id:play,type:'play',job,weights:{...champion,program}})
    if(plan.experiment)sets.program.set(job.i+'-experiment',{id:play,type:'play',job,
      weights:{...champion,...plan.experiment.patch}})
  }
  const modelFile=join(folder,'model.json')
  if(existsSync(modelFile)){
    const model=read(modelFile)
    for(const job of opponents(schedule(config,stage+8192,'arena'),stage)){
      sets.arena.set(job.i+'-base',{id:play,type:'play',job,weights:champion})
      if(effective(model)!==effective(champion))sets.arena.set(job.i+'-candidate',{id:play,type:'play',job,weights:model})
    }
  }
  const hashes=[]
  for(const [k,name] of rounds.entries()){
    const p=join(folder,name),set=sets[name]
    const files=existsSync(p)?readdirSync(p).filter(f=>f.endsWith('.json.gz')).sort():[]
    // fit has no work directory. The trainer enters it after saving
    // examples and before publishing the model or starting the arena.
    if(k<rounds.indexOf(phase==='fit'?'arena':phase))
      assert.equal(files.length,set.size,'Incomplete earlier phase '+name)
    if(name===phase)assert.ok(files.length>=done&&done<=set.size,'Missing reported jobs')
    for(const f of files){
      const expected=set.get(f.slice(0,-8))
      assert.ok(expected,'Unexpected job '+name+'/'+f)
      const {id,type,job,weights,budget}=expected
      const {key,hash,row}=packed(join(p,f))
      assert.equal(key,digest([id,type,job,weights,budget]),'Foreign task '+name+'/'+f)
      assert.equal(hash,digest(row),'Damaged '+name+'/'+f)
      for(const key of ['i','seat','config','rival'])assert.deepEqual(row[key],job[key])
      hashes.push([name,f,key,hash])
    }
  }
  return {records:hashes.length,hash:digest([plan,challenger,hashes])}
}
export async function checkpoint(dir,deep=false){
  const c=committed(dir)
  const partial=deep?await inFlight(dir,c):null
  const token=digest([c.config,c.source,c.chain,c.status.stage,partial])
  return {stage:c.status.stage,committed:c.status.history.length,source:c.source,chain:c.chain,
    signals:c.signals,partial,token,deep}
}
