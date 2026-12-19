// Fixed growth policy, all seats of the original development panel.
// A complete matching shared path is a terminal certificate. A divergent
// vote always requires a fresh game with the same initial combat stream.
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
import {installRankCache} from './mistvale-evolution-rank-cache.mjs'
import {traceHash} from './mistvale-evolution-rescue.mjs'
import {core} from './mistvale-evolution-campaign-trials.mjs'
import {report} from './mistvale-evolution-campaign-stats.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {shared} from './mistvale-evolution-reactive-format.mjs'
import {playRules} from './mistvale-evolution-reactive-play.mjs'
import {player} from './mistvale-evolution-relay-policy.mjs'
import {boards} from './mistvale-evolution-rank-boards.mjs'
import {dir} from './mistvale-evolution-rank-games.mjs'

export const program=Object.freeze({base:'shared','line.growth':'spearhead'})
const tag='rank-growth/',names=['base','shared','growth']
const frozen='735a7cb50283ba7eba56ad48547c83ca9ca7d805ab0cdf1b2bdbd6d076105a03'
const origin=join(dir,'dev','batch-0'),folder=join(dir,'growth')
const file=(root,t)=>join(root,'games',t.i+'-'+t.seat+'.json.gz')

export function divergence(policy,menus){
  const votes=[],choose=player(policy,program,votes)
  for(const [at,m] of menus.entries()){
    const to=choose(m.kind,m.plans,0),vote=votes[at]
    assert.equal(vote.ballots.shared,m.choice,'Invalid shared menu')
    if(to===m.choice)continue
    assert.equal(vote.mode+'.'+vote.role,'line.growth')
    return {at,kind:m.kind,round:m.round,offset:m.offset,from:m.choice,to}
  }
  return null
}

export function checkPrefix(reference,game,edit){
  assert.equal(game.terrain,reference.terrain)
  assert.equal(game.combat,reference.combat)
  const {at,offset,from,to}=edit
  assert.notEqual(from,to)
  assert.equal(reference.menus[at].offset,offset)
  assert.equal(reference.menus[at].choice,from)
  assert.equal(game.menus[at].choice,to)
  assert.equal(traceHash(reference.trace.slice(0,offset)),traceHash(game.trace.slice(0,offset)))
  assert.equal(digest(reference.menus.slice(0,at)),digest(game.menus.slice(0,at)))
  assert.equal(digest(reference.menus[at]),digest({...game.menus[at],choice:from}))
}

function check({row},game,combat,choose){
  const {seat}=row,{result,trace,menus,hash,win}=game
  assert.equal(game.terrain,row.terrain)
  assert.equal(game.combat,combat)
  assert.equal(hash,traceHash(trace))
  assert.equal(win,result.winner===seat)
  let offset=-1
  for(const m of menus){
    assert.ok(Number.isSafeInteger(m.offset)&&m.offset>=offset&&m.offset<trace.length)
    offset=m.offset
    assert.equal(trace[offset][0],seat)
    assert.equal(trace[offset][1],m.round)
    assert.equal(choose(m.kind,m.plans,0),m.choice)
    if(m.kind!=='edit-axis')assert.equal(digest(m.plans[m.choice].plan.actions),digest([trace[offset][2]]))
  }
  return {hash,win,timeout:result.reason==='timeout',actions:trace.length,
    rounds:result.rounds,losses:result.losses[seat]}
}

function setup(worker){
  const input=boards(0,{worker}),{shared:policy,source}=core()
  const cfg=read(join(origin,'config.json')),book=read(join(origin,'summary.json'))
  assert.equal(digest(book),frozen,'Changed development panel')
  assert.equal(digest(cfg),book.key)
  assert.equal(cfg.group,'rank-dev')
  assert.equal(cfg.index,0)
  assert.equal(cfg.source,source)
  assert.equal(cfg.input,input.hash)
  assert.deepEqual(cfg.policy,policy)
  assert.deepEqual(cfg.tasks,input.tasks)
  assert.equal(input.tasks.length,108)
  assert.equal(book.rows.length,input.tasks.length)
  const config={frozen,origin:book.key,program,stream:0,source:version([import.meta.url,
    ...['relay-policy','relay-tactics','rank-boards','reactive-format','reactive-play',
      'rank-cache','campaign-stats'].map(n=>'mistvale-evolution-'+n+'.mjs')])}
  const key=digest(config)
  function load(index){
    const task=input.tasks[index],proof=input.load(task),row=book.rows[index]
    const {data,link}=packed(file(origin,task))
    assert.equal(link,digest([book.key,task,data]))
    assert.equal(link,row.link)
    const {base}=data,reference=data.shared??base
    const {i,players,seat,mode,terrain}=row
    assert.deepEqual({i,players,seat},task)
    assert.equal(terrain,proof.row.terrain)
    assert.equal(mode,proof.row.config.mode)
    assert.ok(Number.isSafeInteger(base.combat))
    assert.deepEqual(check(proof,base,base.combat,()=>0),row.results.base)
    assert.deepEqual(check(proof,reference,base.combat,shared(policy)),row.results.shared)
    const edit=divergence(policy,reference.menus)
    return {task,proof,reference,edit,link,mode,terrain,results:{base:row.results.base,shared:row.results.shared}}
  }
  function inspect(t,data){
    const result=check(t.proof,data,t.reference.combat,player(policy,program))
    checkPrefix(t.reference,data,t.edit)
    return result
  }
  return {policy,config,key,input,load,inspect}
}

if(workerData?.startsWith?.(tag)){
  const study=setup(true)
  assert.equal(workerData,tag+study.key)
  const M=runtime()
  installKnownForts(M)
  installRankCache(M)
  await batch(new URL(import.meta.url),workerData,null,job=>{
    const t=study.load(job.index)
    assert.equal(t.link,job.link)
    assert.deepEqual(t.edit,job.edit)
    assert.ok(t.edit)
    const data=playRules(t.proof,0,player(study.policy,program))
    study.inspect(t,data)
    const path=file(folder,t.task),link=digest([study.key,t.link,data])
    assert.ok(!existsSync(path))
    compress(path,{link,data})
    return link
  })
}
const counts=(rows,f)=>Object.fromEntries([...Map.groupBy(rows,f)].map(([k,g])=>[k,g.length]))
export async function growth({threads=2,verify=false,scan=false}={}){
  assert.ok(isMainThread&&Number.isSafeInteger(threads)&&threads>=1&&threads<=2)
  const study=setup(false),{key,input,config}=study
  const schedule=input.tasks.map((task,index)=>{
    const {edit,link,mode,reference}=study.load(index)
    return {index,task,mode,edit,link,cost:reference.trace.length}
  })
  const needed=schedule.filter(j=>j.edit)
  const workload={seats:schedule.length,divergences:needed.length,reused:schedule.length-needed.length,
    byKind:counts(needed,j=>j.edit.kind),byPlayers:counts(needed,j=>j.task.players),byMode:counts(needed,j=>j.mode)}
  console.log(JSON.stringify(workload))
  if(scan)return workload
  const unlock=verify?()=>{}:lock(folder)
  try{
    const plan={config,key,workload,schedule}
    write(folder,'plan',plan,verify)
    const todo=needed.filter(j=>!existsSync(file(folder,j.task))).sort((a,b)=>b.cost-a.cost)
    if(todo.length){
      assert.ok(!verify&&!existsSync(join(folder,'summary.json')),'Missing committed growth game')
      await batch(new URL(import.meta.url),tag+key,todo,null,threads)
    }
    const rows=schedule.map(({index,task,edit,link})=>{
      const t=study.load(index),{terrain,mode,results}=t
      assert.equal(t.link,link)
      assert.deepEqual(t.edit,edit)
      let trial=null
      if(edit){
        const game=packed(file(folder,task))
        trial=game.link
        assert.equal(trial,digest([key,link,game.data]))
        results.growth=study.inspect(t,game.data)
      }else{
        assert.ok(!existsSync(file(folder,task)))
        results.growth=results.shared
      }
      return {...task,terrain,mode,combat:t.reference.combat,link,edit,trial,results}
    })
    const stats=report(rows,names)
    const summary={key,plan:digest(plan),program,workload,stats,
      byMode:Object.fromEntries([...Map.groupBy(rows,t=>t.mode)].map(([k,g])=>[k,report(g,names).all]))}
    write(folder,'summary',{...summary,rows},verify)
    console.log(JSON.stringify({key,workload,all:stats.all,byPlayers:stats.byPlayers}))
    return summary
  }finally{unlock()}
}
if(isMainThread&&import.meta.main){
  const {values:v}=parseArgs({options:{threads:{type:'string'},verify:{type:'boolean'},scan:{type:'boolean'}}})
  if(v.threads!==undefined)v.threads=Number(v.threads)
  await growth(v)
}
