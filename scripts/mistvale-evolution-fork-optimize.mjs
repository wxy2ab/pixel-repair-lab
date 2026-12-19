// Learn from actual paired continuations. Recompute the next proposal
// without any outcome from the target map in the search model.
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {parseArgs} from 'node:util'
import {isMainThread,workerData} from 'node:worker_threads'
import {batch} from './mistvale-parallel.mjs'
import {digest,read} from './mistvale-v13-auto-jobs.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {packed,compress,version} from './mistvale-evolution-jobs.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {installRankCache} from './mistvale-evolution-rank-cache.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {home,setup} from './mistvale-evolution-fork-panel.mjs'
import {continueFrom} from './mistvale-evolution-fork-chain.mjs'
import {terminal,validate} from './mistvale-evolution-fork-play.mjs'
import {examples,fit,distribution} from './mistvale-evolution-fork-learn.mjs'
import {choose,bestIndex,pathKey} from './mistvale-evolution-fork-order.mjs'

const tag='fork-revise/'
const json=(dir,name)=>read(join(dir,name+'.json'))
function files(group,block){
  return join(home,group,'search','block-'+block)
}
export function panel(group,block){
  const env=setup(group)
  write(env.dir,'config',env.config,true)
  const book=json(env.dir,'block-'+block)
  assert.equal(book.key,env.key)
  assert.equal(book.hash,digest(book.rows))
  assert.equal(book.block,block)
  const width=env.db.tasks.length/4
  assert.deepEqual(book.rows.map(({i,seat,players})=>({i,players,seat})),
    env.db.tasks.slice(block*width,(block+1)*width))
  const revision=version([import.meta.url,...['order','learn','chain'].map(n=>'mistvale-evolution-fork-'+n+'.mjs')])
  return {book,key:digest([env.key,revision,block,book.hash])}
}
export function initial(group,rows){
  const samples=[]
  const items=rows.map(({i,seat,players,original,cases})=>{
    const history=[{result:original,chain:[],input:null}]
    const id=group+'-'+i
    for(const {point,results} of cases){
      assert.deepEqual(results.original,original)
      samples.push(...examples(id,point,results))
      for(const arm of Object.keys(point.options)){
        const t=results[arm]
        history.push({result:t,chain:[{point,arm}],input:t.input,link:t.link,fromPanel:true})
      }
    }
    // Keep the signed control assignment's field order when deriving jobs.
    return {task:{i,players,seat},id,history}
  })
  return {samples,items}
}
function loader(env,folder,task){
  const original=env.db.load(task)
  return t=>{
    if(t.input===null){
      assert.deepEqual(terminal(original.base,task.seat),t.result)
      return original
    }
    const {input}=t
    assert.match(input,/^[0-9a-f]{64}$/)
    const {point,arm}=t.chain.at(-1)
    if(t.fromPanel)assert.equal(input,digest([env.key,task,original.base.hash,point,arm]))
    const {data,link}=packed(join(t.fromPanel?env.dir:folder,'games',input+'.json.gz'))
    assert.equal(link,t.link)
    assert.equal(link,digest([input,data]))
    const checked=terminal(data,task.seat)
    for(const [k,v] of Object.entries(checked))assert.equal(v,t.result[k])
    assert.equal(data.terrain,original.base.terrain)
    assert.equal(data.combat,original.base.combat)
    return {proof:original.proof,base:{...data,win:t.result.win}}
  }
}
function turn(M,env,folder,key,{task,history,table,step,locked}){
  const load=loader(env,folder,task)
  const choice=choose(M,history,load,table,step)
  if(!choice)return null
  const {parent,queue,chain,arm,point,record,explore}=choice
  const input=digest([key,task,history[parent].result.hash,chain])
  const file=join(folder,'games',input+'.json.gz')
  if(!existsSync(file)){
    assert.ok(!locked)
    const data=continueFrom(M,record,chain)
    compress(file,{data,link:digest([input,data])})
  }
  const {link,data}=packed(file)
  assert.equal(link,digest([input,data]))
  const result=validate(record.base,task.seat,point,arm,data)
  return {parent,queue,chain,explore,result,input,link}
}
if(workerData?.startsWith?.(tag)){
  const [,group,n,key,mode]=workerData.split('/')
  const env=setup(group,true),M=runtime(),folder=files(group,Number(n))
  installKnownForts(M)
  if(mode==='try')installRankCache(M)
  await batch(new URL(import.meta.url),workerData,null,job=>{
    if(mode==='try')return turn(M,env,folder,key,job)
    const load=loader(env,folder,job.task)
    const t=job.history[job.top]
    const data=continueFrom(M,load(job.history[t.parent]),t.chain)
    assert.equal(digest([t.input,data]),t.link)
    return t.link
  })
}
export async function optimize({group='7',block=0,until=3,threads=4,verify=false,replay=false}={}){
  assert.ok(Number.isSafeInteger(block)&&block>=0&&block<4)
  assert.ok(Number.isSafeInteger(threads)&&threads>0&&threads<=16&&Number.isSafeInteger(until)&&until>=1)
  const {book,key}=panel(group,block)
  const {items,samples}=initial(group,book.rows)
  const folder=files(group,block),release=verify?()=>{}:lock(folder)
  const invoke=(mode,jobs)=>batch(new URL(import.meta.url),tag+group+'/'+block+'/'+key+'/'+mode,jobs,null,threads)
  try{
    const stats=distribution(book.rows.flatMap(t=>t.cases))
    const wins=()=>items.filter(t=>t.history[bestIndex(t.history)].result.win).length
    const entry={key,original:book.rows.filter(t=>t.original.win).length,won:wins(),stats}
    write(folder,'entry',entry,verify)
    let prior=digest(entry)
    for(let step=1;step<=until;step++){
      const name='round-'+step,locked=verify||existsSync(join(folder,name+'.json'))
      const model={prior,table:fit(samples),examples:samples}
      write(folder,'model-'+step,model,locked)
      const jobs=items.map(({task,id,history})=>({task,history,table:fit(samples,id),step,locked}))
      const results=await invoke('try',jobs)
      const checks=[],details=[]
      for(const [j,t] of results.entries()){
        const {history,task,id}=items[j],previous=bestIndex(history)
        const row={id,task,previous}
        if(t){
          const {parent,chain}=t
          assert.ok(!history.some(a=>pathKey(a.chain)===pathKey(chain)))
          const {point,arm}=chain.at(-1)
          samples.push(...examples(id,point,{original:history[parent].result,[arm]:t.result}))
          history.push(t)
          row.chosen=arm
          row.depth=chain.length
          if(t.result.win)checks.push({task,history,top:history.length-1})
        }
        const top=bestIndex(history)
        row.best=top
        row.hash=history[top].result.hash
        row.won=history[top].result.win
        row.change=top===previous||!row.won?null:history[previous].result.win?'improved':'new'
        details.push(row)
      }
      if(checks.length&&(!locked||replay))await invoke('confirm',checks)
      const confirmations=checks.map(t=>t.history[t.top].link)
      const summary={step,won:wins(),original:entry.original,afterFirstTrials:entry.won,
        tried:results.filter(Boolean).length,continued:details.filter(t=>t.depth>1).length,
        newWins:details.filter(t=>t.change==='new').map(t=>t.id),
        improved:details.filter(t=>t.change==='improved').map(t=>t.id),
        remaining:details.filter(t=>!t.won).map(t=>t.id)}
      const out={key,prior,model:digest(model),summary,details,confirmations,results}
      write(folder,name,out,locked)
      prior=digest(out)
      console.log(JSON.stringify(summary))
    }
  }finally{release()}
}
if(isMainThread&&import.meta.main){
  const {values:v}=parseArgs({options:{group:{type:'string'},block:{type:'string'},threads:{type:'string'},
    until:{type:'string'},verify:{type:'boolean'},replay:{type:'boolean'}}})
  for(const k of ['threads','block','until'])if(k in v)v[k]=Number(v[k])
  await optimize(v)
}
