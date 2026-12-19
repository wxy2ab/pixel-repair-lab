// A whole batch is fixed before any game. Both policies see the same world
// and opponent randomness. Never select a training board because of its result.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {parseArgs} from 'node:util'
import {isMainThread,workerData} from 'node:worker_threads'
import {digest,read} from './mistvale-v13-auto-jobs.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {batch} from './mistvale-parallel.mjs'
import {packed,compress,version,root} from './mistvale-evolution-jobs.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {installRankCache} from './mistvale-evolution-rank-cache.mjs'
import {traceHash} from './mistvale-evolution-rescue.mjs'
import {core} from './mistvale-evolution-campaign-trials.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {shared} from './mistvale-evolution-reactive-format.mjs'
import {playRules} from './mistvale-evolution-reactive-play.mjs'
import {boards} from './mistvale-evolution-rank-boards.mjs'
import {trainingBoards} from './mistvale-evolution-routing-boards.mjs'

export const home=join(root,'training/mistvale/evolution/routing')
const tag='routing-trials/'
const versionFiles=['routing-boards','rank-boards','reactive-format','reactive-play',
  'reactive-union','rank-cache','known-forts'].map(n=>'mistvale-evolution-'+n+'.mjs')
export function setup(split,index,worker=false){
  assert.ok(['search','dev'].includes(split)&&Number.isSafeInteger(index)&&index>=0)
  if(split==='dev')assert.ok(index>=1,'Old development games are excluded')
  const input=(split==='search'?trainingBoards:boards)(index,{worker})
  const {shared:policy,source}=core()
  const config={split,index,input:input.hash,source,policy,tasks:input.tasks,
    revision:version([import.meta.url,...versionFiles])}
  const folder=join(home,split,'batch-'+index),key=digest(config)
  const file=t=>join(folder,'games',t.i+'-'+t.seat+'.json.gz')
  return {input,folder,key,file,config}
}
function first(policy,base){
  const choose=shared(policy)
  for(const [j,m] of base.menus.entries()){
    const choice=choose(m.kind,m.plans)
    if(choice!==0)return {j,choice}
  }
  return null
}
function terminal(g,row){
  assert.equal(g.terrain,row.terrain)
  assert.equal(g.hash,traceHash(g.trace))
  assert.equal(g.win,g.result.winner===row.seat)
  for(const m of g.menus){
    assert.equal(g.trace[m.offset][0],row.seat)
    assert.equal(g.trace[m.offset][1],m.round)
  }
  return {win:g.win,timeout:g.result.reason==='timeout',hash:g.hash,rounds:g.result.rounds,
    losses:g.result.losses[row.seat],actions:g.trace.length}
}
export function inspect(env,task,data){
  const {row}=env.input.load(task),{base}=data
  assert.equal(row.split,env.config.split)
  assert.equal(row.rival,'v1312')
  assert.ok(base.menus.every(m=>m.choice===0))
  const gate=first(env.config.policy,base)
  assert.equal(!!gate,!!data.shared)
  const other=data.shared??base
  assert.equal(other.combat,base.combat)
  const choose=shared(env.config.policy)
  for(const m of other.menus)assert.equal(m.choice,choose(m.kind,m.plans))
  let menu=null
  if(gate){
    const {j,choice}=gate,m=base.menus[j]
    assert.deepEqual(other.menus[j],{...m,choice})
    assert.equal(digest(other.menus.slice(0,j)),digest(base.menus.slice(0,j)))
    assert.equal(traceHash(other.trace.slice(0,m.offset)),traceHash(base.trace.slice(0,m.offset)))
    menu={kind:m.kind,plans:m.plans,choice}
  }
  const group=env.config.split+'-'+env.config.index
  const a=terminal(base,row),b=gate?terminal(other,row):a
  return {id:group+'-'+task.i,group,...task,mode:row.config.mode,terrain:row.terrain,
    menu,base:a,shared:b}
}
if(workerData?.startsWith?.(tag)){
  const [,split,k,key]=workerData.split('/')
  const env=setup(split,Number(k),true)
  assert.equal(key,env.key)
  const M=runtime()
  installKnownForts(M)
  installRankCache(M)
  await batch(new URL(import.meta.url),workerData,null,task=>{
    const proof=env.input.load(task)
    const base=playRules(proof,0,()=>0),data={base}
    if(first(env.config.policy,base))
      data.shared=playRules(proof,0,shared(env.config.policy))
    inspect(env,task,data)
    const dest=env.file(task)
    assert.ok(!existsSync(dest))
    compress(dest,{data,link:digest([key,task,data])})
    return true
  })
}
export function load(env,task){
  const {data,link}=packed(env.file(task))
  assert.equal(link,digest([env.key,task,data]))
  const row=inspect(env,task,data)
  return {row:{...row,link},data}
}
export function readPanel(split,index){
  const env=setup(split,index)
  write(env.folder,'config',env.config,true)
  const book=read(join(env.folder,'outcomes.json'))
  assert.equal(book.key,env.key)
  assert.deepEqual(book.rows.map(({i,players,seat})=>({i,players,seat})),env.input.tasks)
  assert.equal(digest(book.rows),book.hash)
  return {env,book}
}
export async function panel({split='search',index=0,threads=5,verify=false}={}){
  assert.ok(Number.isSafeInteger(threads)&&threads>=1&&threads<=16)
  const env=setup(split,index)
  const {folder,key,config,input,file}=env
  const release=verify?()=>{}:lock(folder)
  try{
    write(folder,'config',config,verify)
    const todo=input.tasks.filter(t=>!existsSync(file(t))).sort((a,b)=>b.players-a.players)
    console.log(JSON.stringify({split,index,key,todo:todo.length}))
    if(todo.length){
      assert.ok(!verify&&!existsSync(join(folder,'outcomes.json')))
      await batch(new URL(import.meta.url),tag+split+'/'+index+'/'+key,todo,null,threads)
    }
    const rows=input.tasks.map(t=>load(env,t).row)
    const book={key,hash:digest(rows),rows}
    write(folder,'outcomes',book,verify)
    console.log(JSON.stringify({split,index,hash:book.hash,seats:rows.length,played:rows.length+rows.filter(t=>t.menu).length}))
    return book
  }finally{release()}
}
if(isMainThread&&import.meta.main){
  const {values:v}=parseArgs({options:{split:{type:'string'},index:{type:'string'},threads:{type:'string'},
    count:{type:'string'},verify:{type:'boolean'}}})
  const count=Number(v.count??1),start=Number(v.index??0)
  assert.ok(Number.isSafeInteger(count)&&count>=1&&start+count<=16384)
  for(let index=start;index<start+count;index++)
    await panel({...v,index,threads:Number(v.threads??5)})
}
