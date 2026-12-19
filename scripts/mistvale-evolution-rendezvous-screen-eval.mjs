// A veto can only cancel a squad edit. Replay every possible disagreement
// from turn one and require exact command equality with one of the two
// original trajectories. Record labels independently after making choices.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {parseArgs} from 'node:util'
import {isMainThread,workerData} from 'node:worker_threads'
import {read,digest} from './mistvale-v13-auto-jobs.mjs'
import {packed,version,compress} from './mistvale-evolution-jobs.mjs'
import {batch} from './mistvale-parallel.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {installRankCache} from './mistvale-evolution-rank-cache.mjs'
import {report} from './mistvale-evolution-campaign-stats.mjs'
import {match,check} from './mistvale-evolution-rendezvous-play.mjs'
import {dir as source} from './mistvale-evolution-rendezvous-direct.mjs'
import {readPanel,load} from './mistvale-evolution-routing-games.mjs'
import {dir as gateDir,gate,readEvidence} from './mistvale-evolution-rendezvous-gate.mjs'
import {shared} from './mistvale-evolution-reactive-format.mjs'
import {trained} from './mistvale-evolution-rendezvous-lane-fit.mjs'
import {squad} from './mistvale-evolution-rendezvous-squad.mjs'
import {screened} from './mistvale-evolution-rendezvous-screen.mjs'
import {clashes} from './mistvale-evolution-rendezvous-labels.mjs'
const revision=version([import.meta.url,...['screen','direct','squad','labels','gate'].map(
  t=>'mistvale-evolution-rendezvous-'+t+'.mjs')])
export const dir=join(source,'screen',revision)
if(workerData===revision){
  const M=runtime(),{model}=trained(),policy=read(join(gateDir,'model.json'))
  installKnownForts(M)
  installRankCache(M)
  await batch(new URL(import.meta.url),revision,null,({task,proof,file,key})=>{
    const decide=gate(shared(policy.shared),task.players)
    let loss=null
    const data=match(M,proof,ctx=>{
      const fallback=v=>ctx.fallback(v,decide)
      return screened(fallback,squad(M,{...ctx,fallback},model,'signal'),t=>{loss=t})
    })
    assert.ok(!existsSync(file))
    compress(file,{data,loss,link:digest([key,data,loss])})
    return data.hash
  })
}
export function totals(rows){
  const edits=rows.filter(t=>t.commands)
  const tally=a=>({n:a.length,blocked:a.filter(t=>t.blocked).length,
    prevented:a.filter(t=>t.blocked&&t.results.gate.win&&!t.results.squad.win).length,
    missed:a.filter(t=>t.blocked&&!t.results.gate.win&&t.results.squad.win).length})
  return {edits:tally(edits),before:tally(edits.filter(t=>!t.prior)),after:tally(edits.filter(t=>t.prior)),
    ...report(rows,['gate','squad','screen'])}
}
async function evaluate(index,threads,verify){
  const root=join(source,'dev-'+index),folder=join(dir,'dev-'+index)
  const locked=verify||existsSync(join(folder,'summary.json'))
  const release=locked?()=>{}:lock(folder)
  try{
    const {env}=readPanel('dev',index),gate=readEvidence(index),M=runtime()
    const book=read(join(root,'rows.json')),summary=read(join(root,'summary.json'))
    assert.equal(digest(book),summary.hash)
    const plan={revision,index,source:digest(summary),model:trained().seal,control:digest(gate.model)}
    write(folder,'plan',plan,locked)
    const jobs=new Map()
    for(const [j,t] of book.entries()){
      const task=env.input.tasks[j]
      assert.deepEqual(task,{i:t.i,players:t.players,seat:t.seat})
      assert.equal(t.results.gate.hash,gate.rows[j].results.gate.hash)
      if(!t.commands){
        assert.equal(t.results.gate.hash,t.results.squad.hash)
        continue
      }
      const proof=env.input.load(task),file=join(folder,'games',j+'.json.gz')
      jobs.set(j,{task,proof,file,key:digest([plan,t.link,proof])})
    }
    const pending=[...jobs.values()].filter(j=>!existsSync(j.file))
    console.log(JSON.stringify({index,folder,todo:pending.length}))
    if(locked)assert.ok(!pending.length)
    if(pending.length)await batch(new URL(import.meta.url),revision,pending,null,threads)
    const rows=book.map((t,j)=>{
      if(!jobs.has(j))return {...t,results:{...t.results,screen:t.results.gate}}
      const {task,proof,file,key}=jobs.get(j),{seat}=t
      const {data,loss,link}=packed(file)
      assert.equal(link,digest([key,data,loss]))
      const base=load(env,task).data[gate.rows[j].selected]
      const archive=packed(join(root,'games',t.i+'-'+seat+'.json.gz'))
      assert.equal(t.link,digest([summary.plan,task,archive.data]))
      const first=archive.data.events[0],blocked=!!loss&&loss.round<=first.round
      const screen=check({base,proof},data),expected=blocked?base:archive.data
      assert.deepEqual(data.trace,expected.trace)
      assert.deepEqual(data.result,expected.result)
      assert.equal(data.events.length,blocked?0:archive.data.events.length)
      const prior=clashes(M,{proof,base}).some(a=>a.offset<first.offset&&(a.actor===seat||a.defender===seat))
      return {...t,loss,blocked,prior,proof:link,results:{...t.results,screen}}
    })
    const out={plan:digest(plan),rows:digest(rows),stats:totals(rows)}
    write(folder,'rows',rows,locked)
    write(folder,'summary',out,locked)
    console.log(JSON.stringify({index,edits:out.stats.edits,after:out.stats.after,arms:out.stats.all.arms}))
    return rows
  }finally{release()}
}
if(isMainThread&&import.meta.main){
  const {values:v}=parseArgs({options:{index:{type:'string'},threads:{type:'string'},verify:{type:'boolean'}}})
  const panels=[]
  for(const i of v.index?v.index.split(',').map(Number):[11,12,13])
    panels.push(await evaluate(i,Number(v.threads??3),v.verify))
  if(!v.index){
    const rows=panels.flat()
    assert.equal(new Set(rows.map(t=>t.terrain)).size,108)
    const summary={revision,hash:digest(rows),diagnostic:totals(panels.slice(0,2).flat()),
      next:totals(panels[2]),all:totals(rows)}
    write(dir,'summary',summary,v.verify)
    const {edits,before,after,all}=summary.all
    console.log(JSON.stringify({edits,before,after,all}))
  }
}
