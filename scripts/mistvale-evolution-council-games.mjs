// Paired, complete training episodes. The controller sees its seat only.
// Baseline commands are used for verification after a match, not for play.
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {isMainThread,workerData} from 'node:worker_threads'
import {parseArgs} from 'node:util'
import {digest,read} from './mistvale-v13-auto-jobs.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {batch} from './mistvale-parallel.mjs'
import {packed,compress,version,root} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {readPanel,setup as board,load} from './mistvale-evolution-routing-games.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {installRankCache} from './mistvale-evolution-rank-cache.mjs'
import {traceHash} from './mistvale-evolution-rescue.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {match,check} from './mistvale-evolution-rendezvous-play.mjs'
import {shared} from './mistvale-evolution-reactive-format.mjs'
import {staged} from './mistvale-evolution-maneuver-stage.mjs'
import {frozen} from './mistvale-evolution-maneuver-intent-fit.mjs'

const url=new URL(import.meta.url)
export const home=join(root,'training/mistvale/evolution/council')
const revision=version([url.href,'mistvale-v138-ffa.mjs',...['maneuver-stage','maneuver-policy','maneuver-intent',
  'maneuver-intent-fit','contact-field','pressure-hold','rendezvous-play','rendezvous-sight','march-field',
  'reactive-format','routing-games','adaptive-driver','known-forts','rank-cache','runtime'].map(k=>'mistvale-evolution-'+k+'.mjs')])
const tag='council-training/'+revision
export const blocks=[4,5,6,7]
export function setup(indices=blocks){
  const fit=frozen(),used=new Set(fit.plan.terrains)
  const sources=indices.map(index=>{
    assert.ok(Number.isInteger(index)&&index>=3)
    const {env,book}=readPanel('search',index)
    const maps=[...new Set(book.rows.map(r=>r.terrain))]
    assert.equal(maps.length,36)
    for(const terrain of maps){assert.ok(!used.has(terrain));used.add(terrain)}
    assert.equal(env.input.tasks.length,108)
    assert.equal(digest(env.config.policy),'c2fc849fd947d4226c5d89ada5ccdccd9fd7429c9b1b042e12be539fb60ded6f')
    return {index,key:env.key,book:book.hash,maps,tasks:env.input.tasks}
  })
  const plan={revision,split:'search',sources,model:fit.seal.key}
  const key=digest(plan),dir=join(home,'games',key)
  const tasks=sources.flatMap(({index,tasks})=>tasks.map(t=>({index,...t,key:digest([key,t]),
    file:join(dir,'games',t.i+'-'+t.seat+'.json.gz')})))
  return {plan,key,dir,tasks}
}
export function input(){
  const boards=new Map()
  return t=>{
    if(!boards.has(t.index))boards.set(t.index,board('search',t.index,true))
    const env=boards.get(t.index),{i,seat,players}=t,task=env.input.tasks.find(q=>q.i===i&&q.seat===seat&&q.players===players)
    const proof=env.input.load(task)
    assert.equal(proof.row.split,'search')
    assert.equal(proof.row.rival,'v1312')
    assert.ok(proof.row.config.seed<0x80000000)
    return {env,task,proof}
  }
}
export function original({env,task,proof}){
  const {row,data}=load(env,task),base=data.shared??data.base
  assert.equal(row.shared.hash,base.hash)
  assert.equal(proof.row.terrain,base.terrain)
  return {base,link:row.link}
}
export function parent(ctx,policy){
  const choose=shared(policy)
  return {notify:ctx.notify,fallback:v=>ctx.fallback(v,choose)}
}
export function inspect(t,source){
  const {link,data,log}=packed(t.file)
  const {proof}=source
  assert.equal(link,digest([t.key,proof,data,log]))
  assert.equal(traceHash(data.trace),data.hash)
  const {base,link:baseLink}=original(source)
  const before=terminal(base,t.seat),after=check({proof,base},data)
  assert.deepEqual(log.flatMap(f=>f.commands.map(a=>({...a,round:f.round}))),data.events.map(({offset,...e})=>e))
  const first=data.events[0]
  return {i:t.i,seat:t.seat,players:t.players,index:t.index,rule:proof.row.config.victory,terrain:data.terrain,
    link,base:baseLink,first:first?.offset??null,stage:first?.stage??null,round:first?.round??null,
    results:{shared:before,staged:after}}
}
if(workerData?.startsWith?.(tag)){
  const M=runtime(),get=input(),model=frozen().model.x,repeat=workerData.endsWith('/repeat')
  installKnownForts(M)
  if(!repeat)installRankCache(M)
  await batch(url,workerData,null,t=>{
    const source=get(t),{proof,env}=source,log=[]
    const data=match(M,proof,ctx=>staged(M,parent(ctx,env.config.policy),model,'both',log))
    const link=digest([t.key,proof,data,log])
    if(repeat)assert.equal(packed(t.file).link,link)
    else{assert.ok(!existsSync(t.file));compress(t.file,{link,data,log})}
    return inspect(t,source).link
  })
}
export function book(db){
  const {dir,plan,key,tasks}=db
  write(dir,'plan',plan,true)
  const summary=read(join(dir,'summary.json')),rows=read(join(dir,'rows.json'))
  assert.equal(summary.key,key)
  assert.equal(summary.hash,digest(rows))
  assert.deepEqual(rows.map(t=>[t.i,t.seat]),tasks.map(t=>[t.i,t.seat]))
  return {summary,rows}
}
export async function run({threads=4,verify=false,repeat=false,indices=blocks}={}){
  if(repeat)assert.doesNotMatch([process.env.NODE_OPTIONS,...process.execArgv].join(' '),/mistvale-v13-fast/)
  assert.ok(Number.isInteger(threads)&&threads>=1&&threads<=6)
  const db=setup(indices),{key,tasks,dir,plan}=db
  const sealed=verify||repeat||existsSync(join(dir,'summary.json')),release=sealed?()=>{}:lock(dir)
  try{
    write(dir,'plan',plan,sealed)
    const earlier=repeat?book(db).rows:null
    const todo=tasks.filter((t,j)=>{
      if(sealed)assert.ok(existsSync(t.file))
      if(repeat){
        const r=earlier[j].results
        return r.shared.win!==r.staged.win
      }
      return !existsSync(t.file)
    }).sort((a,b)=>b.players-a.players)
    console.log(JSON.stringify({dir,todo:todo.length}))
    if(todo.length)await batch(url,tag+(repeat?'/repeat':'/play'),todo,null,threads)
    const get=input(),rows=tasks.map(t=>inspect(t,get(t)))
    const summary={key,hash:digest(rows),n:rows.length,trigger:rows.filter(t=>t.first!==null).length,
      gains:rows.filter(t=>!t.results.shared.win&&t.results.staged.win).length,
      losses:rows.filter(t=>t.results.shared.win&&!t.results.staged.win).length}
    write(dir,'rows',rows,sealed)
    write(dir,'summary',summary,sealed)
    if(repeat)write(dir,'repeated',{summary:digest(summary),n:todo.length},existsSync(join(dir,'repeated.json')))
    console.log(JSON.stringify(summary))
    return {db,rows,summary}
  }finally{release()}
}
if(import.meta.main&&isMainThread){
  const {values:v}=parseArgs({options:{threads:{type:'string'},verify:{type:'boolean'},repeat:{type:'boolean'},indices:{type:'string'}}})
  await run({...v,threads:Number(v.threads??4),indices:v.indices?.split(',').map(Number)??blocks})
}
