// A preselected pass, frozen before opening the following training block.
// No evaluation split is consulted and the new data cannot affect the pick.
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {parseArgs} from 'node:util'
import {isMainThread,workerData} from 'node:worker_threads'
import {read,digest} from './mistvale-v13-auto-jobs.mjs'
import {batch} from './mistvale-parallel.mjs'
import {packed,compress,version} from './mistvale-evolution-jobs.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installRankCache} from './mistvale-evolution-rank-cache.mjs'
import {retained} from './mistvale-evolution-river-repair.mjs'
import {signature} from './mistvale-evolution-river-distinct.mjs'
import {measure,label,verifyTrial} from './mistvale-evolution-targeted.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {home,hash,original,complete} from './mistvale-evolution-river-refresh-scan.mjs'
import {first,classify,summarize,token} from './mistvale-evolution-river-refresh-fit.mjs'

const url=new URL(import.meta.url),tag='river-refresh-next/'
const revision=version([url.href,...['river-refresh-scan','river-refresh-fit','river-repair',
  'river-distinct','targeted'].map(t=>'mistvale-evolution-'+t+'.mjs')])
export const frozen='27c9696882e1a154805846f84becb77a19c376b7bb9c693a91b2669143412939'
export const proposal='571343124893eecaa6be9363dc808440a24df8b9a1b36c88a90d8a3117ae3a02'
const file=(folder,key)=>join(folder,'games',key+'.json.gz')
const view=({win,timeout,hash})=>({win,timeout,hash})

export function selection(){
  const dir=join(home,'proposals',frozen),folder=join(dir,'pass-1')
  const plan=read(join(dir,'plan.json')),summary=read(join(folder,'summary.json'))
  const model=read(join(folder,'model.json')),draft=read(join(folder,'draft.json'))
  assert.equal(digest(plan),frozen)
  assert.equal(summary.previous,frozen)
  assert.equal(summary.pass,1)
  assert.equal(digest(draft),summary.draft)
  assert.equal(digest(model),summary.model)
  assert.equal(signature(model),proposal)
  assert.equal(summary.policy,proposal)
  assert.deepEqual(draft.choices[0].model,model)
  assert.equal(plan.through,19)
  return {model,inputs:plan.inputs,through:plan.through,commit:plan.commits.at(-1),summary:digest(summary)}
}
export function reuse(row,node,c){
  if(!c)return null
  assert.equal(c.offset,node.offset)
  assert.equal(c.prefix,node.prefix)
  for(const p of [row,row.probe])if(p)for(const t of p.trials){
    if(t.kind!=='strategy'||t.offset!==c.offset||t.prefix!==c.prefix||t.choice!==c.choice)continue
    const match=retained(row,{...node,at:t.at,choice:c.choice})
    if(match){
      assert.equal(hash(match.trace,c.offset),c.prefix)
      assert.equal(match.outcome.win,match.outcome.winner===row.seat)
      return {source:match.arm,trial:match.trial,at:t.at,...view(match.outcome)}
    }
  }
  return null
}
if(workerData?.startsWith?.(tag)){
  assert.equal(workerData,tag+revision)
  installRankCache(runtime())
  await batch(url,workerData,null,job=>{
    const {stage,i,previous,model,folder,key,hash:h}=job
    const {row}=original(stage,i)
    assert.equal(digest(row),h)
    const data=measure(row,{weights:model,previous})
    assert.ok(!existsSync(file(folder,key)))
    compress(file(folder,key),{key,hash:digest(data),data})
    return key
  })
}
function inspect(folder,job,db){
  const {stage,i,code,key,model}=job
  const board=db.rows[i],menus=db.menus[i]
  const {data,key:k,hash:h}=packed(file(folder,key))
  assert.equal(k,key)
  assert.equal(h,digest(data))
  verifyTrial(data,board,model)
  assert.deepEqual(data.base.trace,board.trace)
  const c=first(menus,model)
  assert.equal(token({stage,i},c),code)
  assert.equal(data.nodes.length,c.ordinal+1)
  for(const [j,{round,offset,prefix,options}] of data.nodes.entries())
    assert.deepEqual({round,offset,prefix,options},menus[j])
  assert.equal(data.nodes.at(-1).choice,c.choice)
  assert.equal(hash(data.candidate.trace,c.offset),c.prefix)
  return {code,key,hash:h,label:label(data),candidate:view(data.candidate.outcome)}
}
export async function evaluate({threads=2,verify=false}={}){
  assert.ok([1,2].includes(threads))
  const pick=selection(),stage=pick.through+1
  const db=await complete(stage,threads,verify)
  const previous=db.plan.pool.previous
  const used=new Set(),seeds=new Set()
  for(const s of pick.inputs){
    const train=await complete(s.stage,threads,true)
    assert.deepEqual(train.summary,s.census)
    if(s.stage===pick.through){
      assert.equal(train.plan.commit,pick.commit)
      assert.deepEqual(train.plan.model,previous)
    }
    for(const t of train.rows){
      used.add(t.terrain)
      seeds.add(t.config.seed)
    }
  }
  const plan={revision,pick,stage,previous,census:db.summary}
  const key=digest(plan),folder=join(home,'next',key)
  const sealed=verify||existsSync(join(folder,'summary.json'))
  const unlock=sealed?()=>{}:lock(folder)
  try{
    write(folder,'plan',plan,sealed)
    const requests=new Map()
    const tasks=db.rows.map((board,i)=>{
      assert.ok(!used.has(board.terrain)&&!seeds.has(board.config.seed))
      used.add(board.terrain)
      seeds.add(board.config.seed)
      const nodes=db.menus[i]
      const parent=first(nodes,previous),proposal=first(nodes,pick.model)
      const route=classify(parent,proposal)
      function outcome(c,model){
        if(!c)return {source:'original',...view(board.root)}
        const hit=reuse(board,nodes[c.ordinal],c)
        if(hit)return hit
        const code=token({stage,i},c)
        if(!requests.has(code))requests.set(code,{stage,i,model,previous,code,
          key:digest([key,code,model]),hash:db.plan.rows[i]})
        return {source:'fresh',code}
      }
      const old=outcome(parent,previous)
      const actual=route==='same'?old:outcome(proposal,pick.model)
      return {i,seat:board.seat,players:board.config.sides,terrain:board.terrain,
        route,parent,proposal,original:view(board.root),old,actual}
    })
    const jobs=[...requests.values()]
    write(folder,'tasks',{tasks,jobs},sealed)
    const pending=jobs.filter(t=>!existsSync(file(folder,t.key)))
    console.log({key,through:pick.through,stage,games:tasks.length,probes:jobs.length,pending:pending.length})
    if(sealed)assert.equal(pending.length,0)
    if(pending.length)await batch(url,tag+revision,pending.map(t=>({...t,folder})),null,threads)
    const probes=jobs.map(t=>inspect(folder,t,db))
    const known=new Map(probes.map(t=>[t.code,t]))
    function resolve(t){
      if(t.source!=='fresh')return t
      const g=known.get(t.code)
      return {source:'fresh',key:g.key,at:g.label.at,...g.candidate}
    }
    const rows=tasks.map(({old,actual,...t})=>{
      const previous=resolve(old)
      return {...t,previous,veto:t.route==='same'?previous:t.original,actual:resolve(actual)}
    })
    const summary={key,probes:digest(probes),count:probes.length,rows:digest(rows),
      all:summarize(rows),byPlayers:Object.fromEntries([...Map.groupBy(rows,t=>t.players)].map(
        ([k,g])=>[k,summarize(g)])),scope:'One unseen historical training block, no arena, no promotion.'}
    write(folder,'rows',rows,sealed)
    write(folder,'probes',probes,sealed)
    write(folder,'summary',summary,sealed)
    console.log(JSON.stringify({key,all:summary.all}))
    return {folder,summary}
  }finally{unlock()}
}
if(import.meta.main&&isMainThread){
  const {values:o}=parseArgs({options:{threads:{type:'string'},verify:{type:'boolean'}}})
  await evaluate({threads:Number(o.threads??2),verify:o.verify})
}
