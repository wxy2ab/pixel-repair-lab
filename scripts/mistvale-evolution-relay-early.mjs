// Frozen, training-only inventory. Count every recorded win, including a
// candidate discarded by its trainer. Never read the arena or run a match.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {join} from 'node:path'
import {getEnvironmentData,setEnvironmentData} from 'node:worker_threads'
import {read,digest,stagePath} from './mistvale-v13-auto-jobs.mjs'
import {schedule} from './mistvale-v13-auto-search.mjs'
import {root,environment,version,archived,packed} from './mistvale-evolution-jobs.mjs'
import {selectProbes} from './mistvale-evolution-search.mjs'
import {traceHash} from './mistvale-evolution-rescue.mjs'
import {inspectTable,project} from './mistvale-evolution-sortie-table.mjs'

const home=join(root,'training/mistvale/evolution'),river=join(home,'river')
const json=(dir,name)=>read(join(dir,name+'.json'))
const game=(dir,i)=>packed(join(dir,'games',i+'.json.gz'))
const periods=[1,2,3]
const end='bc6c935b5108c11f41880c63939e930faa4a6ce29657a176022b3bb3ae888577'
const evidence='e586b3d68de2e4dfda25b7bca24132e4c4e1d5d2992359aa8b748a00f93aa516'
const trials=['academy-1-64','orders-1-64','orders-2-128','pace-1-64','school-1-64','screen-1-64','shield-1-64']
const sortie='sortie/river-1-all'
const panels=[...trials.map(n=>'trials/'+n),'recruit/ironwall-123',sortie,sortie+'/fair',sortie+'/fair/replay']
const label=({stage,i})=>stage+'-'+i

function training(){
  const settings=json(river,'config'),v2=json(river,'upgrade')
  const source=legacy=>digest([environment(legacy),version([
    legacy?archived('train-mistvale-evolution'):'../training/mistvale/evolution/v2/train-mistvale-evolution.txt',
    ...['fit','pilot','strategy'].map(n=>'mistvale-evolution-'+n+'.mjs'),
    ...(legacy?[archived('mistvale-evolution-search')]:
      ['search','support','transfer','panels','budget'].map(n=>'mistvale-evolution-'+n+'.mjs')),
    ...['planner','jobs','gate'].map(n=>'mistvale-v13-auto-'+n+'.mjs')])])
  assert.equal(digest(settings),'a7ae249c68b8d2fbd728b8037ba87a59647a10b8bb20876f2f711f8152d12410')
  assert.equal(settings.source,source(true))
  assert.deepEqual(v2,{first:3,previous:settings.source,current:source(false)})
  const champion=settings.baseline,stages={}
  for(const stage of periods){
    const dir=stagePath(river,stage),book=json(dir,'summary'),old=stages[stage-1]
    const revision=stage<v2.first?settings.source:v2.current
    const model=json(dir,'model'),planner=json(dir,'planner')
    assert.equal(book.stage,stage)
    assert.equal(book.champion,0)
    if(old)assert.equal(book.hashes.prev,digest(old.book))
    if(stage>=v2.first)assert.equal(book.source,revision)
    assert.equal(book.hashes.model,digest(model))
    assert.equal(book.hashes.proposal,digest(planner))
    const pool={champion,previous:old?.model??champion}
    const active=old?.book.planner.active
    const id=digest({source:revision,pool:{...pool,planner:active?stages[active].planner:undefined,challenger:planner??undefined}})
    const jobs=schedule(settings,stage+8192,'search'),probes=selectProbes(jobs,stage)
    const plans=json(dir,'plan').plans
    assert.equal(jobs.length,128)
    assert.equal(plans.length,1)
    const player=digest({source:revision,pool}),weights={...champion,program:plans[0]}
    function load(i){
      const {key,hash,row}=packed(join(dir,'search',i+'.json.gz'))
      const job=jobs[i],probe=probes.has(i)
      assert.equal(key,digest([id,'search',{...job,probe},undefined,settings.budget]))
      const bytes=JSON.stringify(row)
      assert.equal(hash,digest(bytes))
      assert.equal(!!row.probe,probe)
      assert.ok(row.config.seed>0&&row.config.seed<0x80000000)
      for(const path of [row,row.probe])if(path){
        for(const k of Object.keys(job))assert.deepEqual(path[k],job[k])
        assert.equal(path.terrain,row.terrain)
        assert.deepEqual(path.root,row.root)
        assert.equal(traceHash(path.trace),row.root.hash)
        assert.equal(path.rootCost.actions,path.trace.length)
        assert.ok(path.trials.length===row.trials.length&&path.trials.length<=settings.budget)
      }
      return {row,bytes,task:{stage,i,origin:hash}}
    }
    function program(i){
      const {key,hash,row}=packed(join(dir,'program',i+'-0.json.gz'))
      assert.equal(key,digest([player,'play',jobs[i],weights,undefined]))
      assert.equal(hash,digest(row))
      return row
    }
    stages[stage]={model,planner,pool,id,book,jobs,load,program}
  }
  assert.equal(digest(stages[3].book),end)
  return stages
}

function outcome(item,source,result){
  assert.equal(result.win,result.winner===item.seat)
  if(result.win&&!item.win)item.win={...item.task,source,hash:result.hash}
}

function branches(item,row){
  outcome(item,'root',row.root)
  for(const [key,path] of [['main',row],['probe',row.probe]])if(path){
    const traces=[]
    for(const [i,t] of path.trials.entries()){
      assert.ok(t.parent>=-1&&t.parent<i)
      const prefix=(t.parent===-1?row.trace:traces[t.parent]).slice(0,t.offset)
      assert.equal(traceHash(prefix),t.prefix)
      const trace=prefix.concat(t.suffix)
      assert.equal(traceHash(trace),t.after.hash)
      assert.equal(trace.length-t.replayFrom,t.cost.actions)
      outcome(item,key+'/'+i,t.after)
      traces.push(trace)
    }
  }
}

function played(item,source,row){
  for(const k of ['terrain','config','seat','rival'])assert.deepEqual(row[k],item[k])
  assert.equal(row.i,item.task.i)
  assert.equal(traceHash(row.trace),row.outcome.hash)
  assert.equal(row.outcome.winner,row.result.winner)
  outcome(item,source,row.outcome)
}

function auxiliary(stages){
  const archives=panels.map(name=>{
    const dir=join(home,name),cfg=json(dir,'config'),book=json(dir,'summary')
    assert.equal(digest(cfg),book.key)
    if(cfg.pool)assert.deepEqual(cfg.pool,stages[cfg.stage??1].pool)
    return {name,dir,cfg,book}
  })
  assert.equal(digest(archives.map(a=>a.book)),evidence)
  const [iron,grid,fair,replay]=archives.slice(trials.length)
  assert.deepEqual(iron.cfg.batches,periods.map(n=>stages[n].book.hashes.search))
  for(const n of periods)assert.deepEqual(iron.cfg.pools[n],stages[n].pool)
  assert.equal(grid.cfg.archive,stages[1].book.hashes.search)
  assert.equal(fair.cfg.archive,digest(grid.book))
  return {arms:archives.slice(0,trials.length),iron,grid,fair,replay}
}

function otherTrials(stages,items,{arms,iron}){
  for(const {cfg,book,dir,name} of arms){
    assert.equal(cfg.archive,stages[cfg.stage].book.hashes.search)
    const hashes=[]
    for(let i=0;i<cfg.maps;i++){
      const item=items.get(label({stage:cfg.stage,i}))
      const {key,origin,hash,trial}=game(dir,i)
      assert.equal(key,book.key)
      assert.equal(origin,item.task.origin)
      assert.equal(hash,digest(trial))
      played(item,name,trial)
      hashes.push(hash)
    }
    assert.equal(digest(hashes),book.games)
  }
  for(const [j,job] of iron.cfg.jobs.entries()){
    const item=items.get(label(job)),ref=iron.book.games[j]
    assert.deepEqual(job,item.task)
    const data=game(iron.dir,label(job)),[a,b]=data.pair
    assert.deepEqual(data.job,job)
    assert.equal(data.key,iron.book.key)
    assert.equal(data.hash,digest([data.key,job,data.pair]))
    assert.equal(data.hash,ref.hash)
    assert.equal(label(ref),label(job))
    assert.deepEqual(a.outcome,item.root)
    for(const t of [a,b]){
      assert.equal(t.terrain,item.terrain)
      assert.equal(traceHash(t.trace),t.outcome.hash)
    }
    assert.equal(b.outcome.win,ref.win)
    outcome(item,iron.name,b.outcome)
  }
}

// The historical sortie table was later rechecked with corrected fog.
// Verify both archives and the independent full replay of its chosen arm.
function sorties(stage,items,{grid,fair,replay}){
  const raw=[],corrected=[],actual=[]
  assert.deepEqual(grid.cfg.tasks.map(t=>t.i).sort((a,b)=>a-b),stage.jobs.map(j=>j.i))
  for(const [j,{i,origin}] of grid.cfg.tasks.entries()){
    const item=items.get('1-'+i),{row}=stage.load(i)
    const {key,origin:id,hash,table}=game(grid.dir,i)
    assert.equal(key,grid.book.key)
    assert.equal(id,origin)
    assert.equal(origin,item.task.origin)
    assert.equal(hash,digest(table))
    inspectTable(row,table,grid.cfg.names)
    raw[i]=hash
    const task=fair.cfg.tasks[j],data=game(fair.dir,i),c=data.correction
    assert.deepEqual(task,{i,origin,redo:!!c})
    assert.equal(data.hash,digest([fair.book.key,task,c]))
    const fresh=c?{...row,trace:c.trace,root:c.outcome,rootCost:{actions:c.trace.length}}:row
    const t=c?.table??table
    if(c){
      assert.equal(traceHash(c.trace),row.root.hash)
      inspectTable(fresh,t,grid.cfg.names)
    }
    corrected[i]=digest(t)
    assert.equal(corrected[i],raw[i],'Historical sortie result changed under corrected fog')
    for(const [k,a] of t.attempts.entries())outcome(item,fair.name+'/'+k,a.outcome)
    const check=game(replay.dir,i),r=check.result
    assert.deepEqual(replay.cfg.assignments[i],{seat:row.seat,rival:row.rival,config:row.config})
    assert.deepEqual(replay.cfg.tasks[j],{i,origin:digest(fresh),reference:corrected[i]})
    assert.equal(check.key,replay.book.key)
    assert.equal(check.origin,replay.cfg.tasks[j].origin)
    assert.equal(check.reference,corrected[i])
    assert.equal(check.hash,digest(r))
    assert.equal(r.i,i)
    assert.equal(r.terrain,row.terrain)
    assert.equal(traceHash(r.trace),r.outcome.hash)
    assert.deepEqual(r.outcome,project(t,replay.cfg.model.sortie))
    actual.push(check.hash)
  }
  assert.equal(digest(raw),grid.book.records)
  assert.equal(digest(corrected),fair.book.records)
  assert.equal(digest(actual),replay.book.records)
}

function inventory(stages){
  const extra=auxiliary(stages),items=new Map(),seeds=new Set(),terrains=new Set()
  for(const stage of periods){
    const search=stages[stage],batch=createHash('sha256').update('['),program=createHash('sha256').update('[')
    for(const {i} of search.jobs){
      const {row,task,bytes}=search.load(i),{seat,config,rival,terrain,root}=row
      const item={task,seat,config,rival,terrain,root}
      items.set(label(task),item)
      assert.ok(!seeds.has(config.seed)&&!terrains.has(terrain))
      seeds.add(config.seed)
      terrains.add(terrain)
      branches(item,row)
      const test=search.program(i)
      played(item,'program',test)
      batch.update(i?',':'').update(bytes)
      program.update(i?',':'').update(JSON.stringify(test))
    }
    assert.equal(batch.update(']').digest('hex'),search.book.hashes.search)
    assert.equal(program.update(']').digest('hex'),search.book.hashes.program)
  }
  otherTrials(stages,items,extra)
  sorties(stages[1],items,extra)
  const records=[...items.values()]
  const tasks=records.filter(item=>!item.win).map(item=>item.task)
  const wins=records.flatMap(item=>item.win?[item.win]:[])
  assert.equal(items.size,384)
  return {tasks,wins}
}

export function earlyInput(group='123',{worker=false}={}){
  assert.equal(group,'123','Unknown early training group')
  const stages=training(),sources=periods.map(n=>stages[n].id)
  const key='mistvale-early/'+digest({group,stream:0,end,evidence,sources})
  const manifest=worker&&getEnvironmentData(key)||inventory(stages)
  const hash=digest([key,manifest])
  assert.equal(hash,'de1cc571d69a55b6fe42283c425fbfdb153730e6b553b3a04a77c90d58a2f321',
    'Changed early training inventory')
  if(!worker)setEnvironmentData(key,structuredClone(manifest))
  const {tasks,wins}=structuredClone(manifest)
  const index=new Map(manifest.tasks.map(t=>[label(t),t]))
  const summary=periods.map(stage=>{
    const resolved=wins.filter(t=>t.stage===stage)
    const count=re=>resolved.filter(t=>re.test(t.source)).length
    return {stage,maps:128,search:count(/^(root|main|probe)/),program:count(/^program/),
      trials:count(/^trials/),ironwall:count(/^recruit/),sortie:count(/^sortie/),
      won:resolved.length,remaining:128-resolved.length}
  })
  function load({stage,i,origin,stream=0}){
    const task=index.get(label({stage,i}))
    assert.ok(task&&task.stage===stage&&task.i===i&&task.origin===origin&&stream===0,'Outside early training panel')
    const search=stages[stage],item=search.load(i),{row}=item
    assert.deepEqual(item.task,task)
    assert.ok(!row.root.win&&[row,row.probe].every(p=>!p||p.trials.every(t=>!t.after.win)))
    return {row,pool:structuredClone(search.pool),hash:row.root.hash}
  }
  return {hash,tasks,load,summary,wins}
}
