// Keep all generations, verify the winning transcripts and carry only
// genuinely solved assignments into the cumulative hard-training index.
import assert from 'node:assert/strict'
import {join,relative} from 'node:path'
import {parseArgs} from 'node:util'
import {read,digest} from './mistvale-v13-auto-jobs.mjs'
import {version,root,packed} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {dir as home} from './mistvale-evolution-duty-games.mjs'
import {hard} from './mistvale-evolution-duty-hard.mjs'
import {check} from './mistvale-evolution-rendezvous-play.mjs'
import {history,sameAssignment} from './mistvale-evolution-entry-sector-archive.mjs'
import {checkedBook,verifyWin} from './mistvale-evolution-entry-archive.mjs'
import {combine} from './mistvale-evolution-march-recover.mjs'
import {witness} from './mistvale-evolution-joint-recover.mjs'
import {previous,file,run} from './mistvale-evolution-lineage-games.mjs'
import {phases} from './mistvale-evolution-lineage-policy.mjs'

export {previous}
const revision=version([import.meta.url,...['entry-archive','entry-sector-archive','march-recover',
  'joint-recover','lineage-policy','lineage-games','lineage-search'].map(t=>'mistvale-evolution-'+t+'.mjs')])
const folder=key=>join(home,'recovery',key)
const load=key=>checkedBook(key,read(join(folder(key),'summary.json')))

export function integrate(prior,tasks,attempts,extra){
  assert.deepEqual(tasks.map(t=>t.id),prior.remaining)
  const series=Map.groupBy(attempts,t=>t.id)
  assert.deepEqual([...series.keys()],prior.remaining)
  assert.equal(new Set(attempts.map(t=>t.file)).size,attempts.length)
  assert.equal(new Set(attempts.map(t=>t.link)).size,attempts.length)
  for(const [local,task] of tasks.entries()){
    const list=series.get(task.id)
    assert.equal(list.length,phases.length)
    let parent=prior.attempts.find(t=>t.link===task.root)
    assert.ok(parent&&!parent.result.win)
    const known=new Set([parent.base,...prior.attempts.filter(t=>t.id===task.id).map(t=>t.result.hash)])
    for(const [i,t] of list.entries()){
      sameAssignment(parent,t)
      assert.equal(prior.ids[t.j],t.id)
      assert.equal(t.local,local)
      assert.equal(t.mode,'lineage-'+phases[i])
      assert.equal(t.stage,i)
      assert.equal(t.parent,parent.link)
      assert.ok(t.file&&t.link&&t.first<=t.pivot&&t.orders>0)
      if(i&&t.extends)assert.ok(t.round>parent.round&&t.pivot>parent.pivot)
      assert.ok(!known.has(t.result.hash))
      known.add(t.result.hash)
      parent=t
    }
  }
  const wins=attempts.filter(t=>t.result.win)
  assert.equal(wins.length,extra.length)
  for(const [i,w] of extra.entries()){
    const t=wins[i]
    for(const k of ['id','mode','seat','players','terrain','combat','base','result'])
      assert.deepEqual(w[k],t[k])
    assert.equal(w.result.winner,w.seat)
    assert.equal(w.orders.length,t.orders)
    assert.equal(w.orders.at(-1).offset,t.pivot)
    assert.equal(w.origin.source,t.link)
    assert.equal(w.origin.parent,t.parent)
  }
  const union=combine(prior,extra)
  assert.deepEqual(union.improved,[])
  assert.equal(union.added.length,new Set(wins.map(w=>w.id)).size)
  return union
}
export async function archive({verify=false}={}){
  const prior=load(previous),past=history(prior,load)
  const study=await run({verify:true})
  assert.equal(study.key,digest(study.plan))
  assert.equal(study.plan.previous,previous)
  const db=hard()
  assert.deepEqual(prior.ids,db.rows.map(t=>t.id))
  assert.equal(db.key,study.plan.source)
  const jobs=new Map(db.rows.map(t=>[t.id,t]))
  const audit=w=>verifyWin(jobs.get(w.id),w,packed(join(root,w.file)))
  for(const w of prior.best)audit(w)
  const attempts=[],extra=[]
  for(const [local,row] of study.rows.entries()){
    const t=study.plan.tasks[local],job=jobs.get(row.id)
    assert.equal(row.root,t.root)
    assert.equal(t.proof,digest(job.proof))
    for(const r of row.attempts){
      const {phase,stage}=r
      const path=file(study.dir,row.id,stage)
      const {data,edit,link}=packed(path)
      assert.equal(link,r.link)
      assert.equal(digest([digest([study.key,t,stage]),edit,data]),link)
      assert.equal(r.parent,edit.parent)
      assert.deepEqual(check(job,data),r.actual.result)
      const record={id:row.id,j:prior.ids.indexOf(row.id),local,seat:t.seat,players:t.players,
        terrain:t.terrain,combat:t.combat,base:t.base,mode:'lineage-'+phase,stage,link,key:study.key,
        file:relative(root,path).replaceAll('\\','/'),first:data.events[0].offset,orders:data.events.length,
        parent:r.parent,pivot:r.offset,round:r.round,extends:r.extends,result:r.actual.result}
      attempts.push(record)
      if(!r.actual.result.win)continue
      const winning=study.wins.find(w=>w.origin.source===link)
      assert.equal(winning.mode,record.mode)
      assert.deepEqual(winning.data,data)
      const w=witness(job,record.mode,data,record.result,winning.origin,verify)
      audit(w)
      extra.push(w)
    }
  }
  const union=integrate(prior,study.plan.tasks,attempts,extra)
  assert.deepEqual(union.added,study.summary.recovered)
  for(const t of study.rows.filter(t=>t.final.result.win)){
    const best=union.best.find(w=>w.id===t.id)
    assert.equal(best.origin.source,t.best)
  }
  const full=combine(past.baseline,[...past.extra,...extra])
  assert.deepEqual(full.best,union.best)
  assert.deepEqual(full.remaining,union.remaining)
  assert.equal(full.training.after,union.training.after)
  const cumulative={previous:prior.cumulative.previous,added:full.added,improved:full.improved,training:full.training}
  const receipts={lineage:study.summary}
  const body={revision,previous,ids:prior.ids,receipts,attempts,extra,...union,cumulative}
  const key=digest(body),dir=extra.length?folder(key):join(root,'training/mistvale/evolution/lineage-review',key)
  write(dir,'summary',{key,...body},verify)
  history(checkedBook(key,read(join(dir,'summary.json'))),load)
  console.log(JSON.stringify({key,dir,attempts:attempts.length,added:union.added,training:union.training,
    remaining:union.remaining.length,winning:extra.map(w=>[w.id,w.mode,w.file])}))
  return {key,dir,body}
}
if(import.meta.main)await archive(parseArgs({options:{verify:{type:'boolean'}}}).values)
