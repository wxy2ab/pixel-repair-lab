// Uniformly sample one eligible seat on each of twelve predeclared
// training maps per panel, balanced over player counts. At no point
// does the sampling procedure read a winner or a score.
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {parseArgs} from 'node:util'
import {isMainThread,workerData} from 'node:worker_threads'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {version,root,compress,packed} from './mistvale-evolution-jobs.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {batch} from './mistvale-parallel.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {installRankCache} from './mistvale-evolution-rank-cache.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {offsetCombat} from './mistvale-evolution-duty-flank-check.mjs'
import {trained} from './mistvale-evolution-joint-fit.mjs'
import {loadModel} from './mistvale-evolution-joint-games.mjs'
import {trials} from './mistvale-evolution-joint-student-games.mjs'
import {counterfactual} from './mistvale-evolution-entry-suffix.mjs'

const url=new URL(import.meta.url)
const revision=version([url.href,...['entry-suffix','entry-policy','joint-student-games','joint-sim',
  'joint-brain','joint-fit','joint-games','duty-flank-check'].map(t=>'mistvale-evolution-'+t+'.mjs')])
export const dir=join(root,'training/mistvale/evolution/entry',revision)
const tag='entry-repeats/'+revision+'/'
export function sample(rows){
  const picked=[]
  for(const [n,group] of Map.groupBy(rows,t=>t.players)){
    const maps=Map.groupBy(group,t=>t.i)
    const selected=[...maps.keys()].sort((a,b)=>digest(['map',a]).localeCompare(digest(['map',b]))).slice(0,4)
    for(const [k,i] of selected.entries()){
      const pool=maps.get(i).filter(t=>t.stages.length).sort((a,b)=>
        digest(['seat',i,a.seat]).localeCompare(digest(['seat',i,b.seat])))
      if(pool.length)picked.push({j:pool[0].j,n,streams:k===0?[0,1]:[1]})
    }
  }
  return picked
}
export function tasks(index){
  assert.ok(Number.isSafeInteger(index)&&index>=0)
  const group='search-'+index,source=trials.readTrial(group,'student')
  const {key:student}=trained()
  const plan={revision,student,group,hash:source.summary.hash,picks:sample(source.rows)}
  const key=digest(plan),folder=join(dir,'pair',key)
  const jobs=plan.picks.map(({j,streams})=>{
    const {row,data:now}=trials.unpack(source.jobs[j])
    assert.deepEqual(row,source.rows[j])
    return {record:source.jobs[j],policy:source.policy,opening:now.events[0],streams,now:{hash:now.hash},
      key:digest([key,j]),file:join(folder,'games',j+'.json.gz')}
  })
  return {plan,key,folder,jobs}
}
function unpack(job){
  const {link,data}=packed(job.file)
  assert.equal(link,digest([job.key,data]))
  assert.deepEqual(data.evidence.map(t=>t.stream),job.streams)
  assert.equal(data.offset,job.opening.offset)
  const {seat}=job.record.proof.row
  const runs=data.evidence.map(({stream,rng,results,games})=>{
    assert.equal(games.length,3)
    assert.equal(rng,offsetCombat(data.initial,stream))
    for(const [k,g] of games.entries()){
      assert.equal(g.terrain,job.record.base.terrain)
      assert.equal(g.combat,job.record.base.combat)
      assert.deepEqual(terminal(g,seat),results[k])
      assert.equal(digest(g.trace.slice(0,data.offset)),digest(job.record.base.trace.slice(0,data.offset)))
    }
    if(!stream)assert.deepEqual(results.slice(0,2).map(t=>t.hash),[job.record.base.hash,job.now.hash])
    return {stream,rng,results}
  })
  return {link,j:job.record.j,terrain:job.record.base.terrain,seat,input:data.input,runs}
}
if(workerData?.startsWith?.(tag)){
  const M=runtime(),{brain}=trained(),{model}=loadModel(),repeat=workerData.endsWith('/repeat')
  installKnownForts(M)
  if(!repeat)installRankCache(M)
  await batch(url,workerData,null,job=>{
    const data=counterfactual(M,job,model,brain),link=digest([job.key,data])
    if(repeat)assert.equal(packed(job.file).link,link)
    else{
      assert.ok(!existsSync(job.file))
      compress(job.file,{link,data})
    }
    return link
  })
}
export async function repeats({index,threads=2,verify=false,repeat=false}){
  if(repeat)assert.doesNotMatch([process.env.NODE_OPTIONS,...process.execArgv].join(' '),/mistvale-v13-fast/)
  const {jobs,plan,folder,key}=tasks(index)
  const locked=verify||repeat||existsSync(join(folder,'summary.json'))
  const release=locked?()=>{}:lock(folder)
  try{
    write(folder,'plan',plan,locked)
    const todo=jobs.filter(t=>{
      if(locked)assert.ok(existsSync(t.file))
      return repeat||!existsSync(t.file)
    })
    if(todo.length)await batch(url,tag+(repeat?'repeat':'run'),todo,null,threads)
    const rows=jobs.map(unpack),shifted=rows.flatMap(t=>t.runs.filter(g=>g.stream))
    const summary={key,hash:digest(rows),count:rows.length,checks:rows.filter(t=>t.runs.length>1).length,
      wins:[0,1,2].map(k=>shifted.filter(g=>g.results[k].win).length)}
    write(folder,'rows',rows,locked)
    write(folder,'summary',summary,locked)
    console.log(JSON.stringify({index,...summary}))
    return {summary,rows,folder}
  }finally{release()}
}
if(isMainThread&&import.meta.main){
  const {values:o}=parseArgs({options:{index:{type:'string'},threads:{type:'string'},verify:{type:'boolean'},repeat:{type:'boolean'}}})
  for(const index of (o.index??'0').split(',').map(Number))await repeats({...o,index,threads:Number(o.threads??2)})
}
