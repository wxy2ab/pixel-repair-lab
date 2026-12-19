// Extend the training ledger, one additional completion per active seat
// and pass. Learn a smoothed recovery rate for each role/phase/player
// count. After a win, only mutate an order strictly after the commitment.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {parseArgs} from 'node:util'
import {workerData,isMainThread} from 'node:worker_threads'
import {M} from './mistvale-v13-auto-search.mjs'
import {read,digest} from './mistvale-v13-auto-jobs.mjs'
import {version,packed,compress} from './mistvale-evolution-jobs.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {batch} from './mistvale-parallel.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {installRankCache} from './mistvale-evolution-rank-cache.mjs'
import {playRules} from './mistvale-evolution-reactive-play.mjs'
import {traceHash} from './mistvale-evolution-rescue.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {preferred} from './mistvale-evolution-joint-compare.mjs'
import {dir as home} from './mistvale-evolution-mandate-data.mjs'
import {mutations} from './mistvale-evolution-mandate-reopen.mjs'
import {readPanel,load} from './mistvale-evolution-routing-games.mjs'

const url=new URL(import.meta.url)
const revision=version([url.href,...['mandate-coverage','mandate-stalled','mandate-reopen','routing-games',
  'reactive-play','adaptive-driver','known-forts','rank-cache','joint-compare','fork-play'].map(t=>'mistvale-evolution-'+t+'.mjs')])
export const source='0a65d054cf1f229171800a2c2ddd064626c06c201c882699e110356798e21c87'
const base=join(home,'coverage',source)
export const dir=join(base,'refine',revision)
const tag='mandate-refine/'+revision+'/'
export function category(edit,n){
  const arm=edit.kind+'/'+edit.proposal
  return [arm,arm+'/'+n+'/'+(edit.round<=3?'opening':'later')]
}
export function observe(stats,edit,n,accepted){
  for(const key of category(edit,n)){
    const count=stats[key]??=[0,0]
    count[0]++
    count[1]+=+accepted
  }
}
export function priority(stats,edit,n,stale){
  const [global,local]=category(edit,n).map(k=>stats[k]??[0,0])
  const rate=(global[1]+1)/(global[0]+12)
  const estimate=(local[1]+8*rate)/(local[0]+8)
  return estimate+(.05+.04*Math.min(stale,3))/Math.sqrt(1+local[0])-.0008*edit.priority
}
export function select(parent,tried,stats,n,stale){
  const last=Math.max(-1,...parent.menus.filter(t=>t.choice).map(t=>t.offset))
  let best=null
  for(const {j,k,priority:cost} of mutations(parent.menus)){
    const m=parent.menus[j]
    if(m.offset<=last)continue
    const choices=parent.menus.slice(0,j).map(t=>t.choice).concat(k)
    const id=digest(choices)
    if(tried.has(id))continue
    const edit={id,choices,offset:m.offset,round:m.round,kind:m.kind,proposal:m.plans[k].name,priority:cost}
    const score=priority(stats,edit,n,stale)
    if(!best||score>best.score)best={...edit,score}
  }
  return best
}
function play({proof,edit,menus}){
  let j=0
  const data=playRules(proof,0,(kind,plans)=>{
    if(j===edit.choices.length)return 0
    assert.equal(digest([kind,plans]),menus[j])
    return edit.choices[j++]
  })
  assert.equal(j,edit.choices.length)
  return data
}
if(workerData?.startsWith?.(tag)){
  const repeat=workerData.endsWith('/repeat')
  installKnownForts(M)
  if(!repeat)installRankCache(M)
  await batch(url,workerData,null,t=>{
    const data=play(t),link=digest([t.key,data])
    if(repeat)assert.equal(link,packed(t.file).link)
    else{assert.ok(!existsSync(t.file));compress(t.file,{link,data})}
    return link
  })
}
function initial(){
  const plan=read(join(base,'plan.json')),summary=read(join(base,'summary.json'))
  const rows=read(join(base,'rows.json')),remaining=read(join(base,'remaining.json'))
  assert.equal(source,digest(plan))
  assert.equal(source,summary.key)
  assert.equal(digest(rows),summary.hash)
  assert.equal(digest(remaining),summary.todo)
  assert.deepEqual(remaining,rows.filter(t=>!t.best).map(t=>[t.i,t.seat]))
  const prior=read(join(home,'stalled',plan.stalled.key,'rows.json'))
  assert.equal(digest(prior),plan.stalled.hash)
  const stats={},games=[],panels=new Map()
  for(const t of rows){
    const id=t.i+'-'+t.seat,tried=new Set()
    const previous=prior.find(r=>r.id===id)
    for(const a of previous?.attempts??[]){
      observe(stats,a.edit,t.players,a.accepted)
      tried.add(a.edit.id)
    }
    if(t.best)continue
    if(!panels.has(t.index))panels.set(t.index,readPanel('search',t.index).env)
    const env=panels.get(t.index),task=env.input.tasks[t.j],proof=env.input.load(task)
    const {data}=load(env,task),best=terminal(data.base,t.seat)
    assert.deepEqual(best,t.history[3].result)
    assert.deepEqual([proof.row.i,proof.row.seat,proof.row.terrain],[t.i,t.seat,t.key])
    games.push({id,n:t.players,proof,best,tried,stale:0,parent:data.base,witness:null})
  }
  return {games,stats,baseline:summary.seats-remaining.length}
}
function inspect(job,g){
  const {data,link}=packed(job.file)
  assert.equal(digest([job.key,data]),link)
  assert.equal(data.hash,traceHash(data.trace))
  assert.equal(data.terrain,g.parent.terrain)
  assert.equal(data.combat,g.parent.combat)
  const {offset,choices}=job.edit
  assert.deepEqual(data.menus.slice(0,choices.length).map(t=>t.choice),choices)
  assert.equal(data.menus[choices.length-1].offset,offset)
  assert.deepEqual(data.trace.slice(0,offset),g.parent.trace.slice(0,offset))
  const result=terminal(data,g.proof.row.seat)
  return {data,link,result,accepted:preferred(g.best,result)===result}
}
export async function refine({until=2,threads=3,verify=false,repeat=false}={}){
  assert.ok(Number.isSafeInteger(until)&&until>0&&until<=40)
  assert.ok(Number.isSafeInteger(threads)&&threads>0&&threads<=6)
  if(repeat)assert.doesNotMatch([process.env.NODE_OPTIONS,...process.execArgv].join(' '),/mistvale-v13-fast/)
  const release=verify||repeat?()=>{}:lock(dir)
  try{
    const {games,stats,baseline}=initial()
    let parent=source
    for(let k=1;k<=until;k++){
      const folder=join(dir,'pass-'+k)
      const sealed=repeat||verify||existsSync(join(folder,'summary.json'))
      const tasks=[]
      for(const [j,g] of games.entries()){
        const edit=select(g.parent,g.tried,stats,g.n,g.stale)
        if(edit)tasks.push({j,id:g.id,base:g.best,edit,proof:digest(g.proof)})
      }
      const plan={revision,source,parent,k,stats:structuredClone(stats),tasks}
      const key=digest(plan)
      write(folder,'plan',plan,sealed)
      const jobs=tasks.map(t=>{
        const g=games[t.j],menus=g.parent.menus.slice(0,t.edit.choices.length).map(m=>digest([m.kind,m.plans]))
        return {j:t.j,key:digest([key,t,menus]),file:join(folder,'games',t.id+'.json.gz'),menus,edit:t.edit,proof:g.proof}
      })
      const todo=jobs.filter(t=>{
        if(sealed)assert.ok(existsSync(t.file))
        return !existsSync(t.file)||repeat&&inspect(t,games[t.j]).result.win
      })
      console.log(JSON.stringify({dir,key,k,todo:todo.length}))
      if(todo.length)await batch(url,tag+(repeat?'repeat':'run'),todo,null,threads)
      const rows=[]
      for(const t of jobs){
        const g=games[t.j],{data,link,result,accepted}=inspect(t,g)
        rows.push({id:g.id,link,result,accepted,previous:g.best,edit:t.edit})
        g.tried.add(t.edit.id)
        observe(stats,t.edit,g.n,accepted)
        g.stale=accepted?0:g.stale+1
        if(accepted){
          g.best=result
          g.parent=data
          g.witness={k,link}
        }
      }
      const best=games.map(t=>({id:t.id,best:t.best,witness:t.witness}))
      const remaining=best.filter(t=>!t.best.win).map(t=>t.id)
      const summary={key,hash:digest(rows),book:digest(best),tried:rows.length,
        added:rows.filter(t=>t.accepted&&!t.previous.win).length,
        improved:rows.filter(t=>t.accepted&&t.previous.win).length,
        total:baseline+best.length-remaining.length,remaining:remaining.length}
      write(folder,'rows',rows,sealed)
      write(folder,'best',best,sealed)
      write(folder,'remaining',remaining,sealed)
      write(folder,'summary',summary,sealed)
      parent=digest(summary)
      console.log(JSON.stringify({k,parent,summary}))
    }
    return parent
  }finally{release()}
}
if(import.meta.main&&isMainThread){
  const {values:v}=parseArgs({options:{threads:{type:'string'},until:{type:'string'},verify:{type:'boolean'},repeat:{type:'boolean'}}})
  await refine({...v,threads:Number(v.threads??3),until:Number(v.until??2)})
}
