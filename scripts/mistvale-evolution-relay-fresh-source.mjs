// Resolve the original *search* assignment without opening any stage's
// mixed training/evaluation summary. The first job commits both policies,
// the planner and the challenger. A promotion can only select last stage's
// proposal or retain the incumbent. Check that commitment on every row.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {join} from 'node:path'
import {digest,read,stagePath} from './mistvale-v13-auto-jobs.mjs'
import {schedule} from './mistvale-v13-auto-search.mjs'
import {root,packed} from './mistvale-evolution-jobs.mjs'
import {selectProbes} from './mistvale-evolution-search.mjs'
import {traceHash,signatures} from './mistvale-evolution-rescue.mjs'
import {describe} from './mistvale-evolution-relay-games.mjs'

export const home=join(root,'training/mistvale/evolution/relay')
const river=join(home,'../river')
const version='f455379e5dbaf780ccc2458d9bc548c03cbd779f826fe812ba9cadda08bdbd13'
// engine() in relay-games, including the training-only Shared controller.
const engine='082ba8d58c6d0f518d1623b8e9d57cdf21dbae96008b1cc30ad85affeb3414a5'
export const label=t=>t.stage+'-'+t.i
export function groupOf(stage){
  assert.ok(Number.isSafeInteger(stage)&&stage>=9,'Only river search stages 9+')
  return 'river-'+stage
}
export function validateRow(row,job){
  assert.ok(Number.isSafeInteger(row.config.seed)&&row.config.seed>0&&row.config.seed<0x80000000)
  for(const path of [row,row.probe])if(path){
    assert.ok(path.split===undefined||path.split==='search','Wrong split')
    for(const k of Object.keys(job))assert.deepEqual(path[k],job[k])
    assert.equal(path.terrain,row.terrain)
    assert.deepEqual(path.root,row.root)
    assert.equal(traceHash(path.trace),row.root.hash)
    assert.equal(path.rootCost.actions,path.trace.length)
    assert.equal(path.root.win,path.root.winner===row.seat)
    assert.equal(path.trials.length,row.trials.length)
    for(const t of path.trials)assert.equal(t.after.win,t.after.winner===row.seat)
  }
}

export function sources(){
  const cfg=read(join(river,'config.json'))
  assert.equal(digest(cfg),'a7ae249c68b8d2fbd728b8037ba87a59647a10b8bb20876f2f711f8152d12410')
  assert.equal(read(join(river,'upgrade-v3.json')).current,version)
  const models=new Map([[0,cfg.baseline]]),planners=new Map([[0,undefined]])
  function artifact(cache,k,name){
    if(!cache.has(k)){
      const m=read(join(stagePath(river,k),name+'.json'))
      if(m)assert.equal(m.stage,k)
      cache.set(k,m??undefined)
    }
    return cache.get(k)
  }
  return (stage,hint)=>{
    const panel=groupOf(stage),tasks=[],proofs=[],seeds=new Set(),terrains=new Set()
    const jobs=schedule(cfg,stage+8192,'search'),probes=selectProbes(jobs,stage)
    const total=createHash('sha256').update('[')
    const previous=artifact(models,stage-1,'model'),challenger=artifact(planners,stage,'planner')
    function identify(assignment){
      const options=k=>hint?[...new Set([hint[k],stage-1])]:Array.from({length:stage},(_,i)=>i)
      for(const champion of options('champion'))for(const planner of options('planner')){
        assert.ok([champion,planner].every(n=>Number.isSafeInteger(n)&&n>=0&&n<stage))
        const pool={champion:artifact(models,champion,'model'),previous}
        const id=digest({source:version,pool:{...pool,planner:artifact(planners,planner,'planner'),challenger}})
        if(assignment(id))return {id,pool,choice:{champion,planner}}
      }
      assert.fail('Unrecognized training assignment at '+stage)
    }
    let selected
    for(const job of jobs){
      const {i}=job,probe=probes.has(i)
      const {key,hash,row}=packed(join(stagePath(river,stage),'search',i+'.json.gz'))
      const matches=id=>key===digest([id,'search',{...job,probe},undefined,cfg.budget])
      selected??=identify(matches)
      assert.ok(matches(selected.id),'Changed search job')
      const json=JSON.stringify(row)
      assert.equal(hash,digest(json))
      validateRow(row,job)
      assert.equal(!!row.probe,!!challenger&&probe)
      assert.ok(row.trials.length<=cfg.budget)
      assert.ok(!seeds.has(row.config.seed)&&!terrains.has(row.terrain),'Repeated training map')
      seeds.add(row.config.seed)
      terrains.add(row.terrain)
      total.update((i?',':'')+json)
      if(signatures(row).best.outcome.win)continue
      tasks.push({stage,i,origin:hash})
      const {config,seat,rival,terrain}=row
      proofs.push({row:{i,config,seat,rival,terrain},pool:selected.pool,hash:row.root.hash})
    }
    const archive=total.update(']').digest('hex')
    const source=digest({panel,archive,sources:[selected.id],tasks})
    const inputs=proofs.map(digest),db=digest([engine,source,inputs])
    function load(index,program){
      const job={engine,input:inputs[index],task:tasks[index],program,stream:0}
      const path=join('games',label(job.task),digest(job)+'.json.gz')
      const {data,link}=packed(join(home,path))
      const {events,...g}=describe(job,proofs[index],data,link)
      return {game:{...g,offers:events.length},path:path.replaceAll('\\','/')}
    }
    return {db,archive,choice:selected.choice,tasks,proofs,load}
  }
}
