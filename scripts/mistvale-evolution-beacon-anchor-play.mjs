// Hold the opening and opponent fixed. Intervene only after rally orders.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {isMainThread,workerData} from 'node:worker_threads'
import {parseArgs} from 'node:util'
import {digest,read} from './mistvale-v13-auto-jobs.mjs'
import {empty} from './mistvale-v13-auto-search.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {open,play} from './mistvale-v138-ffa.mjs'
import {batch} from './mistvale-parallel.mjs'
import {version,packed,compress,root} from './mistvale-evolution-jobs.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {installRankCache} from './mistvale-evolution-rank-cache.mjs'
import {traceHash} from './mistvale-evolution-rescue.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {trainingBoards} from './mistvale-evolution-routing-boards.mjs'
import {core} from './mistvale-evolution-campaign-trials.mjs'
import {selectPolicy} from './mistvale-evolution-campaign-gate.mjs'
import {adaptiveDriver} from './mistvale-evolution-adaptive-driver.mjs'
import {shared} from './mistvale-evolution-reactive-format.mjs'
import {frozen} from './mistvale-evolution-maneuver-intent-fit.mjs'
import {parent} from './mistvale-evolution-council-games.mjs'
import {dependencies} from './mistvale-evolution-compass-games.mjs'
import {anchor} from './mistvale-evolution-beacon-anchor.mjs'
import {opponent,book,proofOf} from './mistvale-evolution-beacon-transfer.mjs'

const url=new URL(import.meta.url)
const revision=version([url.href,'mistvale-v138-ffa.mjs','mistvale-v13-auto-search.mjs',
  ...[...dependencies,'beacon-transfer','beacon-anchor','compass-muster','compass-muster-games','compass-zones','council-games','routing-boards',
    'compass-games','adaptive-driver','pressure-hold','campaign-trials','campaign-gate','reactive-format']
    .map(k=>'mistvale-evolution-'+k+'.mjs')])
const tag='beacon-anchor/'+revision
function controllers(){
  const {shared:policy,source}=core(),fit=frozen()
  assert.equal(digest(policy),opponent)
  return {policy,source,intent:fit.model.x,seal:fit.seal.key}
}
export function setup(){
  const {db,summary,rows}=book()
  const plan={revision,reference:db.key,hash:digest(summary),opponent,scope:'all 54 transfer seats, unchanged when no assembly'}
  const key=digest(plan),dir=join(root,'training/mistvale/evolution/beacon/anchor',key)
  const tasks=db.tasks.map(({file,job},j)=>({source:file,file:join(dir,'games',job.i+'-'+job.seat+'.json.gz'),
    job,active:!!rows[j].moves.length,parent:rows[j].link,key:digest([key,rows[j].link])}))
  return {plan,key,dir,tasks}
}
export function playOne(M,{row,pool},{policy,intent}){
  const {config,seat}=row
  assert.equal(row.split,'search')
  assert.equal(row.rival,'shared')
  assert.equal(digest(policy),opponent)
  assert.deepEqual(pool.champion,empty())
  const game=open(config)
  try{
    const combat=game.s.rng=game.s.rng>>>0
    const terrain=digest(M.mapOf(game.view()).tiles)
    assert.equal(terrain,row.terrain)
    const trace=[],events=[],moves=[],view=game.view
    game.view=()=>{const v=view();v.config.seed=0;return v}
    const players=config.races.map((_,k)=>{
      const memory={},model={memory,weights:empty()}
      if(k!==seat){
        const choose=selectPolicy({gate:true},shared(policy))
        return v=>adaptiveDriver(M,M.v1313Turn,v,model,choose)
      }
      const fallback=(v,decide=()=>0)=>adaptiveDriver(M,M.v1313Turn,v,model,decide)
      const ctx=parent({fallback,notify:t=>events.push({offset:trace.length,...t})},policy)
      return anchor(M,ctx,intent,m=>moves.push(m))
    })
    const outcome=play(game,players,undefined,(v,k,a)=>trace.push([k,v.round,a]))
    return {terrain,combat,trace,events,moves,hash:traceHash(trace),result:outcome}
  }finally{game.dispose()}
}
function inspect(t,record){
  const {job:{seat,players,i,index},key}=t
  const source=packed(t.source),base=source.trial
  assert.equal(source.link,t.parent)
  const trial=record?.trial??base,link=record?.link??t.parent
  if(record){
    assert.equal(link,digest([key,trial]))
    assert.equal(trial.terrain,base.terrain)
    assert.equal(trial.combat,base.combat)
    assert.equal(trial.hash,traceHash(trial.trace))
    const edits=trial.events.filter(e=>e.stage==='anchor')
    assert.equal(edits.length,trial.moves.length)
    if(!edits.length)assert.equal(trial.hash,base.hash)
    for(const [j,e] of edits.entries()){
      const move=trial.moves[j]
      assert.deepEqual(trial.trace[e.offset],[seat,e.round,move.action])
      assert.ok(move.gain>=2&&move.protect.some(p=>p.to<=1&&p.from>2&&p.side!==move.side))
      if(!j){
        assert.equal(traceHash(trial.trace.slice(0,e.offset)),traceHash(base.trace.slice(0,e.offset)))
        assert.deepEqual(base.trace[e.offset],[seat,e.round,move.prior])
      }
    }
  }else assert.ok(!source.trial.moves.length)
  return {index,i,seat,players,link,original:terminal(source.base,seat),before:terminal(base,seat),
    after:terminal(trial,seat),moves:record?.trial.moves??[]}
}
if(workerData?.startsWith?.(tag)){
  const M=runtime(),weights=controllers(),sources=new Map(),repeat=workerData.endsWith('/repeat')
  installKnownForts(M)
  if(!repeat)installRankCache(M)
  await batch(url,workerData,null,task=>{
    const {file,job,key}=task
    if(!sources.has(job.index))sources.set(job.index,trainingBoards(job.index,{worker:true}))
    const proof=proofOf(sources.get(job.index),job)
    assert.equal(job.proof,digest(proof))
    const trial=playOne(M,proof,weights)
    const link=digest([key,trial]),data={trial,link}
    inspect(task,data)
    if(repeat)assert.equal(link,packed(file).link)
    else{assert.ok(!existsSync(file));compress(file,data)}
    return link
  })
}
export async function run({threads=2,repeat=false,verify=false}={}){
  assert.ok([1,2].includes(threads))
  if(repeat)assert.doesNotMatch([...process.execArgv,process.env.NODE_OPTIONS].join(' '),/mistvale-v13-fast/)
  const db=setup(),{key,dir,tasks,plan}=db
  const sealed=verify||repeat||existsSync(join(dir,'summary.json')),release=sealed?()=>{}:lock(dir)
  try{
    write(dir,'plan',plan,sealed)
    const load=t=>inspect(t,t.active?packed(t.file):null)
    const todo=tasks.filter(t=>{
      if(!t.active)return false
      if(sealed)assert.ok(existsSync(t.file))
      if(!repeat)return !existsSync(t.file)
      const r=load(t)
      return r.before.win!==r.after.win||r.i===328&&r.seat===1
    })
    console.log(JSON.stringify({key,dir,repeat,todo:todo.length}))
    const links=todo.length?await batch(url,tag+(repeat?'/repeat':'/play'),todo,null,threads):[]
    const rows=tasks.map(load),count=f=>rows.filter(f).length
    const summary={key,hash:digest(rows),n:rows.length,changed:count(t=>t.moves.length),
      old:count(t=>t.before.win),wins:count(t=>t.after.win),
      gained:count(t=>!t.before.win&&t.after.win),lost:count(t=>t.before.win&&!t.after.win),
      timeout:[count(t=>t.before.timeout),count(t=>t.after.timeout)]}
    write(dir,'rows',rows,sealed)
    write(dir,'summary',summary,sealed)
    if(repeat)write(dir,'verified',{hash:digest(summary),links})
    console.log(JSON.stringify(summary))
    return {dir,summary}
  }finally{release()}
}
if(import.meta.main&&isMainThread){
  const {values:v}=parseArgs({options:{threads:{type:'string'},repeat:{type:'boolean'},verify:{type:'boolean'}}})
  await run({...v,threads:Number(v.threads??2)})
}
