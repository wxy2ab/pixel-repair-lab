// Search-only feedback loop for recurring river proposals. Per-fold
// history is isolated even when two arms can share an exact continuation.
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {parseArgs} from 'node:util'
import {isMainThread,workerData} from 'node:worker_threads'
import {read,digest,stagePath} from './mistvale-v13-auto-jobs.mjs'
import {batch} from './mistvale-parallel.mjs'
import {packed,compress,version} from './mistvale-evolution-jobs.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installRankCache} from './mistvale-evolution-rank-cache.mjs'
import {repair} from './mistvale-evolution-river-repair.mjs'
import {joinLabels} from './mistvale-evolution-river-guard.mjs'
import {distinct,signature} from './mistvale-evolution-river-distinct.mjs'
import {measure,label,verifyTrial} from './mistvale-evolution-targeted.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {home,hash,original,complete} from './mistvale-evolution-river-refresh-scan.mjs'
import {refine,first,token,rank,classify,summarize} from './mistvale-evolution-river-refresh-fit.mjs'

const url=new URL(import.meta.url),tag='river-refresh/'
const revision=version([url.href,...['river-refresh-scan','river-refresh-fit','river-repair',
  'river-distinct','river-guard','targeted'].map(x=>'mistvale-evolution-'+x+'.mjs')])
const file=(folder,key)=>join(folder,'games',key+'.json.gz')
function history(through){
  const models=[],commits=[]
  for(let stage=1;stage<=through;stage++){
    const folder=stagePath(join(home,'..','river'),stage)
    const commit=read(join(folder,'summary.json')),model=read(join(folder,'model.json'))
    assert.equal(commit.stage,stage)
    assert.equal(model.stage,stage)
    if(stage>1)assert.equal(commits.at(-1),commit.hashes.prev)
    assert.equal(commit.hashes.model,digest(model))
    models.push(model)
    commits.push(digest(commit))
  }
  return {models,commits,index:distinct(models)}
}
function trialView(g){return {hash:g.hash,win:g.win,timeout:g.timeout}}
function assertMenu(actual,expected){
  const {round,offset,prefix,options}=actual
  assert.deepEqual({round,offset,prefix,options},expected)
}
export function attach(stage,board,previous,repaired,menus){
  const {r,l}=repaired
  assert.equal(r.i,board.i)
  assert.equal(r.seat,board.seat)
  assert.equal(r.seed,board.config.seed)
  assert.equal(r.root,board.root.hash)
  const parent=first(menus,previous)
  assert.equal(!!parent,!!l)
  if(parent){
    const {choice,offset,round,ordinal}=parent
    assert.deepEqual([choice,offset,round],[r.trigger.choice,r.trigger.offset,r.trigger.round])
    assert.deepEqual(menus[ordinal].options[0].x,l.b)
    assert.deepEqual(menus[ordinal].options[choice].x,l.a)
  }
  return {stage,i:r.i,nodes:menus,parent,seed:r.seed,seat:r.seat,
    original:trialView(board.root),previous:{hash:r.hash,win:r.candidate,timeout:r.candidateTimeout}}
}
async function source(stage,threads,verify){
  const {folder,summary}=await repair({stage,verify:true})
  const {plan,rows,menus,summary:census}=await complete(stage,threads,verify)
  const labels=read(join(folder,'labels.json')).labels
  assert.equal(digest(labels),summary.labels)
  assert.equal(signature(plan.model),summary.policy)
  const data=joinLabels(summary.results,labels)
  const samples=data.map((t,i)=>{
    const scan=packed(join(folder,'scans',i+'.json.gz')).row
    assert.equal(digest(scan),t.r.scan)
    assert.equal(scan.length,t.r.trigger?menus[i].findIndex(n=>n.offset===t.r.trigger.offset)+1:menus[i].length)
    for(const [j,s] of scan.entries())assertMenu(s,menus[i][j])
    return attach(stage,rows[i],plan.model,t,menus[i])
  })
  const known=new Map(samples.flatMap((t,i)=>t.parent?[[token(t,t.parent),data[i].l]]:[]))
  return {stage,rows,menus,samples,known,plan,source:{stage,repair:digest(summary),census}}
}
if(workerData?.startsWith?.(tag)){
  assert.equal(workerData,tag+revision)
  installRankCache(runtime())
  await batch(url,workerData,null,job=>{
    const {stage,i,previous,model,folder,key,hash:expected}=job
    const {row}=original(stage,i)
    assert.equal(digest(row),expected)
    const data=measure(row,{weights:model,previous})
    assert.ok(!existsSync(file(folder,key)))
    compress(file(folder,key),{key,hash:digest(data),data})
    return key
  })
}
function arm(samples,models,through,hold){
  const train=samples.filter(t=>t.stage!==hold)
  const available=new Map(train.flatMap(t=>[...t.known]))
  return {hold,train:train.flatMap(t=>t.samples),history:[...models],available,through}
}
function propose(a,parent){
  const {history,train,available,through,hold}=a
  const search=rank(train,parent,history,available,through+1)
  const top=search.candidates[0]
  if(!top)return null
  const model=refine(parent,top.rule,through+1)
  assert.equal(signature(model),top.id)
  return {hold,search,model,rule:top.rule,signature:top.id,trainFingerprint:top.key}
}
function schedule(choices,records,samples,previous,cache){
  const requests=new Map()
  for(const p of choices)for(const t of records){
    const c=first(t.nodes,p.model)
    if(classify(t.parent,c)!=='deferred')continue
    const code=token(t,c)
    if(requests.has(code)||cache.has(code))continue
    const {stage,i}=t,s=samples.get(stage)
    const task={stage,i,code,model:p.model,previous:s.plan.pool.previous,hash:s.plan.rows[i]}
    requests.set(code,{...task,key:digest([previous,task])})
  }
  return [...requests.values()]
}
function inspect(folder,task,samples){
  const {stage,i,code,key,model}=task
  const {rows,menus}=samples.get(stage),board=rows[i]
  const blob=packed(file(folder,key))
  assert.equal(blob.key,key)
  assert.equal(blob.hash,digest(blob.data))
  const data=blob.data
  verifyTrial(data,board,model)
  const c=first(menus[i],model)
  assert.equal(token({stage,i},c),code)
  assert.equal(data.nodes.length,c.ordinal+1)
  for(const [j,n] of data.nodes.entries())assertMenu(n,menus[i][j])
  assert.equal(data.nodes.at(-1).choice,c.choice)
  assert.equal(data.nodes.at(-1).prefix,c.prefix)
  assert.equal(hash(data.candidate.trace,c.offset),c.prefix)
  assert.deepEqual(data.base.trace,board.trace)
  return {code,key,hash:blob.hash,label:label(data),candidate:trialView(data.candidate.outcome)}
}
export function result(t,model,cache){
  const proposal=first(t.nodes,model),route=classify(t.parent,proposal)
  const {stage,i,original,previous,parent}=t
  const veto=route==='same'?previous:original
  let actual=veto,link=null
  if(route==='deferred'){
    const g=cache.get(token(t,proposal))
    assert.ok(g?.label,'Missing counterfactual')
    assert.equal(g.label.seed,t.seed)
    assert.equal(g.label.seat,t.seat)
    assert.equal(g.label.choice,proposal.choice)
    const {options}=t.nodes[proposal.ordinal]
    assert.deepEqual(g.label.a,options[proposal.choice].x)
    assert.deepEqual(g.label.b,options[0].x)
    assert.equal(g.label.swing,+g.candidate.win-Number(original.win))
    actual=g.candidate
    link=g.key
  }
  return {stage,i,parent,proposal,link,route,original,previous,veto,actual}
}
function scored(records){
  const groups=[...Map.groupBy(records,t=>t.stage)]
  return {all:summarize(records),byStage:Object.fromEntries(groups.map(([stage,g])=>[stage,summarize(g)]))}
}
export async function refresh({through=19,passes=1,threads=2,verify=false}={}){
  assert.ok(Number.isSafeInteger(through)&&through>=3)
  assert.ok(Number.isSafeInteger(passes)&&passes>0&&passes<=100&&[1,2].includes(threads))
  const {models,commits,index}=history(through)
  const recent=index.rows.at(-1)
  if(!recent.alert)return {through,action:'not-repeated'}
  const parent=models.at(-1),datasets=[]
  for(const stage of [through-1,through])datasets.push(await source(stage,threads,verify))
  const sets=new Map(datasets.map(s=>[s.stage,s])),records=datasets.flatMap(t=>t.samples)
  assert.equal(new Set(records.map(t=>t.seed)).size,records.length)
  assert.equal(new Set(datasets.flatMap(t=>t.rows.map(s=>s.terrain))).size,records.length)
  const plan={revision,through,commits,index,inputs:datasets.map(t=>t.source)}
  const key=digest(plan),dir=join(home,'proposals',key)
  const unlock=verify?()=>{}:lock(dir)
  try{
    write(dir,'plan',plan,verify)
    const states=[null,...sets.keys()].map(h=>arm(datasets,models,through,h)),cache=new Map()
    let previous=key,summary=null
    for(let pass=1;pass<=passes;pass++){
      const choices=states.map(s=>propose(s,parent))
      if(choices.some(c=>!c))break
      const folder=join(dir,'pass-'+pass)
      const sealed=verify||existsSync(join(folder,'summary.json'))
      const requests=schedule(choices,records,sets,previous,cache)
      const draft={previous,pass,choices,requests}
      write(folder,'draft',draft,sealed)
      write(folder,'model',choices[0].model,sealed)
      const pending=requests.filter(j=>!existsSync(file(folder,j.key)))
      console.log({folder,rules:choices.map(c=>c.rule),probes:requests.length,pending:pending.length})
      if(sealed)assert.equal(pending.length,0)
      if(pending.length)await batch(url,tag+revision,pending.map(t=>({...t,folder})),null,threads)
      const probes=requests.map(task=>inspect(folder,task,sets))
      for(const probe of probes)cache.set(probe.code,probe)
      const full=[],outOfFold=[]
      for(const [i,p] of choices.entries()){
        const state=states[i]
        for(const t of records){
          const r=result(t,p.model,cache)
          if(i===0)full.push(r)
          if(t.stage===p.hold)outOfFold.push(r)
          if(t.stage!==p.hold&&r.route==='deferred'){
            const code=token(t,r.proposal)
            state.available.set(code,cache.get(code).label)
          }
        }
        state.history.push(p.model)
      }
      assert.equal(outOfFold.length,full.length)
      summary={previous,pass,draft:digest(draft),probes:digest(probes),rule:choices[0].rule,
        policy:choices[0].signature,model:digest(choices[0].model),hash:digest([full,outOfFold]),
        full:scored(full),outOfFold:scored(outOfFold),newLabels:probes.length,totalLabels:cache.size,
        note:'Training only. The proposal is fitted on the full pair. Each held-out stage is evaluated by a different model. No promotion.'}
      write(folder,'probes',probes,sealed)
      write(folder,'results',{full,outOfFold},sealed)
      write(folder,'summary',summary,sealed)
      previous=digest(summary)
      console.log(JSON.stringify({pass,policy:summary.policy,full:summary.full.all,held:summary.outOfFold.all}))
    }
    return {dir,key,summary}
  }finally{unlock()}
}
if(import.meta.main&&isMainThread){
  const {values:o}=parseArgs({options:{through:{type:'string'},passes:{type:'string'},threads:{type:'string'},verify:{type:'boolean'}}})
  const r=await refresh({through:Number(o.through??19),passes:Number(o.passes??1),threads:Number(o.threads??2),verify:!!o.verify})
  console.log(r.action??r.key)
}
