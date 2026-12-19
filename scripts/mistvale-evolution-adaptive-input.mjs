// Read training searches only. A complete search batch is identifiable
// before the trainer commits that stage's model and evaluation summary.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {existsSync,readdirSync} from 'node:fs'
import {join} from 'node:path'
import {read,digest,stagePath} from './mistvale-v13-auto-jobs.mjs'
import {schedule} from './mistvale-v13-auto-search.mjs'
import {environment,version,packed} from './mistvale-evolution-jobs.mjs'
import {simulation} from './mistvale-evolution-workers.mjs'
import {selectProbes} from './mistvale-evolution-search.mjs'
import {traceHash,signatures} from './mistvale-evolution-rescue.mjs'
import {base,unresolved} from './mistvale-evolution-residual-input.mjs'

const river=join(base,'river')
const file=(stage,name)=>join(stagePath(river,stage),name+'.json')
const label=t=>t.stage+'-'+t.i

// Match the two generations used by stages 4 and 5+ exactly. A worker
// simulation hash alone does not include the trainer and planner code.
function versions(){
  const config=read(join(river,'config.json')),old=read(join(river,'upgrade.json'))
  const revision=read(join(river,'upgrade-v3.json'))
  const v2=digest([environment(),version(['../training/mistvale/evolution/v2/train-mistvale-evolution.txt',
    ...['fit','pilot','strategy','search','support','transfer','panels','budget'].map(n=>'mistvale-evolution-'+n+'.mjs'),
    ...['planner','jobs','gate'].map(n=>'mistvale-v13-auto-'+n+'.mjs')])])
  const v3=digest([v2,simulation(),version(['train-mistvale-evolution.mjs','mistvale-evolution-adapt.mjs'])])
  assert.equal(old.previous,config.source)
  assert.equal(old.current,v2)
  assert.equal(revision.previous,v2)
  assert.equal(revision.current,v3,'Training source changed')
  return {config,first:revision.first,v2,v3}
}

function training(stage,{config,first,v2,v3}){
  const source=stage>=first?v3:v2,old=read(file(stage-1,'summary'))
  assert.equal(old.stage,stage-1)
  assert.equal(old.source,stage-1>=first?v3:v2)
  function artifact(k,name,field){
    const data=read(file(k,name))
    assert.equal(digest(data),read(file(k,'summary')).hashes[field],'Changed '+name+' at '+k)
    return data
  }
  const champion=old.champion?artifact(old.champion,'model','model'):config.baseline
  const previous=artifact(stage-1,'model','model')
  const planner=old.planner.active?artifact(old.planner.active,'planner','proposal'):undefined
  const challenger=read(file(stage,'planner'))??undefined
  const pool={champion,previous},id=digest({source,pool:{...pool,planner,challenger}})
  const jobs=schedule(config,stage+8192,'search'),probes=selectProbes(jobs,stage)
  const dir=join(stagePath(river,stage),'search')
  function load(i){
    const job={...jobs[i],probe:probes.has(i)}
    const {key,hash,row}=packed(join(dir,i+'.json.gz'))
    assert.equal(key,digest([id,'search',job,undefined,config.budget]),'Wrong training assignment')
    const json=JSON.stringify(row)
    assert.equal(hash,digest(json),'Changed search record')
    assert.ok(row.config.seed>0&&row.config.seed<0x80000000)
    assert.equal(!!row.probe,!!challenger&&job.probe)
    for(const path of [row,row.probe])if(path){
      assert.ok(path.split===undefined||path.split==='search')
      for(const k of Object.keys(jobs[i]))assert.deepEqual(path[k],jobs[i][k])
      assert.equal(path.terrain,row.terrain)
      assert.deepEqual(path.root,row.root)
      assert.equal(traceHash(path.trace),row.root.hash)
      assert.equal(path.rootCost.actions,path.trace.length)
      assert.ok(path.trials.length===row.trials.length&&path.trials.length<=config.budget)
      assert.equal(path.root.win,path.root.winner===row.seat)
      for(const t of path.trials)assert.equal(t.after.win,t.after.winner===row.seat)
    }
    return {row,json,origin:hash}
  }
  function batch(){
    assert.deepEqual(readdirSync(dir).filter(n=>n.endsWith('.json.gz')).sort(),
      jobs.map(j=>j.i+'.json.gz').sort(),'Incomplete training search batch')
    // Stream the exact digest(rows) bytes to avoid holding all trajectories
    // in each worker. Freeze order by job index, independent of finish time.
    const total=createHash('sha256').update('['),tasks=[],terrains=new Set(),seeds=new Set()
    for(const {i} of jobs){
      const {row,json,origin}=load(i)
      assert.ok(!terrains.has(row.terrain)&&!seeds.has(row.config.seed),'Repeated search map')
      terrains.add(row.terrain)
      seeds.add(row.config.seed)
      if(i)total.update(',')
      total.update(json)
      if(!signatures(row).best.outcome.win)tasks.push({stage,i,origin})
    }
    const archive=total.update(']').digest('hex')
    if(existsSync(file(stage,'summary'))){
      const book=read(file(stage,'summary'))
      assert.equal(book.source,source)
      assert.equal(book.hashes.prev,digest(old))
      assert.equal(book.hashes.proposal,digest(challenger??null))
      assert.equal(book.hashes.search,archive)
    }
    return {archive,tasks}
  }
  return {id,pool,load,batch}
}

// The hard panel stops at the immutable eight-attempt cross experiment.
// Follow its input links back to the two original training row digests.
function hard(stages){
  const dir=join(base,'cross/river-45'),cfg=read(join(dir,'config.json')),book=read(join(dir,'until-8.json'))
  assert.equal(book.key,digest(cfg))
  // This specific completed snapshot commits the cross source fingerprint,
  // both prior study hashes, and the terminal links of every search chain.
  const archive=digest(book)
  assert.equal(archive,'890eb34f6132c07ddcd3764d6c6cfe1b254166abc690571d9dd8950ed8b39ca5',
    'Changed river-45 cross snapshot')
  assert.equal(book.until,8)
  assert.deepEqual(book.games.map(label),cfg.jobs.map(label))
  assert.deepEqual(book.games.filter(t=>t.win).map(label),book.solved)
  const inputs={4:unresolved(4),5:unresolved(5)},singles=new Set()
  for(const [arm,n,hash] of [['recruit',2,cfg.a],['residual',4,cfg.b]]){
    const folder=join(base,arm,'river-45')
    const config=read(join(folder,'config.json')),summary=read(join(folder,'until-'+n+'.json'))
    assert.equal(digest(summary),hash)
    assert.equal(digest(config),summary.key)
    assert.deepEqual(config.inputs,{4:inputs[4].hash,5:inputs[5].hash})
    assert.deepEqual(config.jobs,inputs[4].tasks.concat(inputs[5].tasks))
    for(const pair of summary.solved)singles.add(pair.join('-'))
  }
  assert.deepEqual(cfg.jobs,inputs[4].tasks.concat(inputs[5].tasks).filter(t=>!singles.has(label(t))))
  const origins=new Map()
  for(const [stage,path] of [[4,'expeditions/river-4-12'],[5,'deepening/river-5-4']]){
    const config=read(join(base,path,'config.json'))
    assert.deepEqual(config.pool,stages.get(stage).pool)
    for(const {i,origin} of config.jobs)origins.set(label({stage,i}),origin)
  }
  const tasks=book.games.filter(t=>!t.win).map(({stage,i})=>{
    const origin=origins.get(label({stage,i}))
    assert.match(origin??'',/^[a-f0-9]{64}$/)
    return {stage,i,origin}
  })
  assert.equal(tasks.length,31)
  return {archive,tasks}
}

export function adaptiveInput(panel){
  assert.ok(panel==='hard'||typeof panel==='string'&&/^river-[1-9]\d*$/.test(panel),'Unknown search panel')
  const revision=versions(),ids=panel==='hard'?[4,5]:[Number(panel.slice(6))]
  if(panel!=='hard')assert.ok(Number.isSafeInteger(ids[0])&&ids[0]>=revision.first,'Expected a v3 search batch')
  const stages=new Map(ids.map(k=>[k,training(k,revision)]))
  const {archive,tasks}=panel==='hard'?hard(stages):stages.get(ids[0]).batch()
  const hash=digest({panel,archive,sources:ids.map(k=>stages.get(k).id),tasks})
  const allowed=new Map(tasks.map(t=>[label(t),t.origin]))
  assert.equal(allowed.size,tasks.length,'Repeated task')
  function load({stage,i,origin}){
    assert.ok(stages.has(stage)&&Number.isSafeInteger(i)&&typeof origin==='string'&&
      allowed.get(label({stage,i}))===origin,'Task outside frozen panel')
    const input=stages.get(stage),item=input.load(i)
    assert.equal(item.origin,origin,'Changed frozen training row')
    assert.ok(!signatures(item.row).best.outcome.win,'Already solved')
    return {row:item.row,pool:structuredClone(input.pool)}
  }
  return {tasks,hash,load}
}
