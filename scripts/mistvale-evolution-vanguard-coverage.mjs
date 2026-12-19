// Consolidate the training archive without changing a sealed incumbent.
// Only the new, strictly better games require another engine decision.
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {parseArgs} from 'node:util'
import {isMainThread,workerData} from 'node:worker_threads'
import {read,digest} from './mistvale-v13-auto-jobs.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {batch} from './mistvale-parallel.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {match} from './mistvale-evolution-rendezvous-play.mjs'
import {shared} from './mistvale-evolution-reactive-format.mjs'
import {preferred} from './mistvale-evolution-joint-compare.mjs'
import {loadModel} from './mistvale-evolution-joint-games.mjs'
import {trained} from './mistvale-evolution-joint-fit.mjs'
import {frozen} from './mistvale-evolution-entry-fit.mjs'
import {dir as base} from './mistvale-evolution-mandate-data.mjs'
import {dir as refine,source} from './mistvale-evolution-mandate-refine.mjs'
import {trials} from './mistvale-evolution-vanguard-games.mjs'
import {vanguard} from './mistvale-evolution-vanguard.mjs'
import {samples,dir as home} from './mistvale-evolution-vanguard-data.mjs'

const url=new URL(import.meta.url)
const revision=version([url.href,...['mandate-refine','mandate-coverage','joint-compare','vanguard-games',
  'vanguard','vanguard-data','rendezvous-play','duty-trial'].map(k=>'mistvale-evolution-'+k+'.mjs')])
const tag='vanguard-coverage/'+revision
export const dir=join(home,'coverage',revision)
if(workerData===tag){
  const M=runtime(),{model}=loadModel(),{brain}=trained(),{gate}=frozen()
  installKnownForts(M)
  await batch(url,workerData,null,({proof,policy,key,link})=>{
    const choose=shared(policy)
    const data=match(M,proof,ctx=>vanguard(M,{...ctx,fallback:v=>ctx.fallback(v,choose)},model,brain,gate,()=>true))
    assert.equal(link,digest([key,data]))
    return link
  })
}
export function integrate(t,offer){
  assert.deepEqual([offer.i,offer.index,offer.seat,offer.j,offer.key,offer.players],
    [t.i,t.index,t.seat,t.j,t.key,t.players])
  assert.ok(!t.best||t.best.result.win)
  const p={source:'vanguard',link:offer.link,result:offer.candidate}
  const accepted=p.result.win&&(!t.best||preferred(t.best.result,p.result)===p.result)
  if(accepted)assert.ok(offer.offer)
  return {...t,previous:t.best,best:accepted?p:t.best,accepted,history:[...t.history,p]}
}
export function stats(rows){
  const maps=[...Map.groupBy(rows,t=>t.key).values()]
  for(const g of maps){
    assert.equal(g.length,g[0].players)
    assert.deepEqual(g.map(t=>t.seat).sort(),Array.from({length:g.length},(_,i)=>i))
  }
  const n=f=>rows.filter(f).length
  return {maps:maps.length,seats:rows.length,initial:n(t=>t.previous),added:n(t=>t.accepted&&!t.previous),
    improved:n(t=>t.accepted&&t.previous),solved:n(t=>t.best),remaining:n(t=>!t.best),
    any:maps.filter(g=>g.some(t=>t.best)).length,all:maps.filter(g=>g.every(t=>t.best)).length,
    different:n(t=>!t.history.slice(0,-1).some(p=>p.result.hash===t.history.at(-1).result.hash))}
}
export function original(){
  const folder=join(base,'coverage',source)
  const rows=read(join(folder,'rows.json')),summary=read(join(folder,'summary.json'))
  assert.equal(source,digest(read(join(folder,'plan.json'))))
  assert.equal(summary.key,source)
  assert.equal(summary.hash,digest(rows))
  const ids=rows.filter(t=>!t.best).map(t=>t.i+'-'+t.seat)
  const lookup=new Map(rows.map(t=>[t.i+'-'+t.seat,t]))
  let parent=source
  for(let k=1;k<=3;k++){
    const f=q=>read(join(refine,'pass-'+k,q+'.json'))
    const plan=f('plan'),s=f('summary'),games=f('rows'),book=f('best')
    assert.equal(parent,plan.parent)
    assert.equal(s.key,digest(plan))
    assert.equal(s.hash,digest(games))
    assert.equal(s.book,digest(book))
    assert.deepEqual(ids,book.map(t=>t.id))
    assert.equal(games.length,new Set(games.map(t=>t.id)).size)
    for(const g of games){
      const t=lookup.get(g.id)
      assert.ok(ids.includes(g.id))
      const result={source:'refine',step:k,link:g.link,result:g.result,edit:g.edit}
      t.history.push(result)
      assert.equal(g.accepted,g.result.win&&(!t.best||preferred(t.best.result,g.result)===g.result))
      if(g.accepted)t.best=result
    }
    for(const {id,best,witness} of book){
      const t=lookup.get(id)
      if(!witness){assert.ok(!t.best&&!best.win);continue}
      assert.deepEqual([witness.k,witness.link,best],[t.best.step,t.best.link,t.best.result])
    }
    assert.equal(s.total,rows.filter(t=>t.best).length)
    parent=digest(s)
  }
  return {parent,rows}
}
export async function consolidate({verify=false,repeat=false,from=0,until=5,threads=2}={}){
  assert.ok([from,until,threads].every(Number.isSafeInteger)&&from>=0&&from<until&&until<=5&&threads>=1&&threads<=5)
  if(repeat)assert.doesNotMatch([process.env.NODE_OPTIONS,...process.execArgv].join(' '),/mistvale-v13-fast/)
  const {parent,rows:history}=original(),rows=[],jobs=[],sources=[]
  for(let index=0;index<until;index++){
    const t=samples(index),db=trials.readTrial('search-'+index,'draft')
    assert.equal(t.plan.trial,db.summary.hash)
    sources.push(t.summary.hash)
    for(const job of db.jobs){
      const {j}=job,offer=t.rows[j],row=history.find(r=>r.index===index&&r.j===j)
      const game=trials.unpack(job)
      assert.deepEqual(game.row,db.rows[j])
      assert.equal(game.row.link,offer.link)
      assert.deepEqual(game.row.results.trial,offer.candidate)
      const out=integrate(row,offer)
      rows.push(out)
      if(out.accepted&&index>=from)jobs.push({proof:job.proof,key:job.key,link:offer.link,policy:db.policy})
    }
  }
  const plan={revision,parent,sources,until},folder=join(dir,'first-'+until)
  const summary={key:digest(plan),hash:digest(rows),total:stats(rows),
    byPlayers:Object.fromEntries([...Map.groupBy(rows,t=>t.players)].map(([k,g])=>[k,stats(g)]))}
  const locked=verify||existsSync(join(folder,'summary.json'))
  write(folder,'plan',plan,locked)
  write(folder,'rows',rows,locked)
  write(folder,'remaining',rows.filter(r=>!r.best).map(t=>[t.i,t.seat]),locked)
  write(folder,'summary',summary,locked)
  console.log(JSON.stringify({folder,from,count:jobs.length,repeat,summary}))
  if(repeat){
    if(jobs.length)await batch(url,tag,jobs,null,threads)
    write(folder,'repeat-from-'+from,{key:summary.key,links:jobs.map(t=>t.link)},verify)
    console.log(JSON.stringify({from,until,repeated:jobs.length}))
  }
  return {folder,rows,summary}
}
if(import.meta.main&&isMainThread){
  const {values:v}=parseArgs({options:{verify:{type:'boolean'},repeat:{type:'boolean'},from:{type:'string'},
    until:{type:'string'},threads:{type:'string'}}})
  await consolidate({...v,threads:Number(v.threads??2),from:Number(v.from??0),until:Number(v.until??5)})
}
