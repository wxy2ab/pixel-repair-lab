// Read completed training rotations only. No training, simulation, cache
// writes or fallback to the latest model. All costs are observed commands
// across every seat, including the prefix replayed from the opening.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {parseArgs} from 'node:util'
import {read,digest} from './mistvale-v13-auto-jobs.mjs'
import {packed} from './mistvale-evolution-jobs.mjs'
import {home as routing} from './mistvale-evolution-routing-games.mjs'
import {home as forks} from './mistvale-evolution-fork-panel.mjs'
import {terminal,validate} from './mistvale-evolution-fork-play.mjs'
import {disjoint} from './mistvale-evolution-observe-data.mjs'
import {dir as source} from './mistvale-evolution-observe-search.mjs'
import {compare,failures} from './mistvale-evolution-observe-order.mjs'
import {frozenAction} from './mistvale-evolution-observe-action-fit.mjs'
import {dir as feedback,afterMiss,assess,summarize} from './mistvale-evolution-observe-feedback.mjs'

const json=(folder,name)=>read(join(folder,name+'.json'))
const input=name=>json(join(source,'input'),name)
const key=t=>t.offset+'/'+t.arm

// A finite budget stops on the first win per original loss. With no
// budget, count the entire archive, including branches after a victory.
export function tally(paths,k=Infinity){
  const stats={branches:0,wins:0,commands:0,prefix:0,suffix:0,interrupted:0,
    uniqueRoutes:0,duplicateBranches:0,duplicateCommands:0}
  for(const path of paths){
    // An identical trace on a different map or seat is a separate trial.
    const seen=new Set()
    for(const t of path.slice(0,k)){
      stats.branches++
      stats.commands+=t.actions
      stats.prefix+=t.offset
      stats.suffix+=t.actions-t.offset
      if(!t.complete)stats.interrupted++
      if(seen.has(t.hash)){
        stats.duplicateBranches++
        stats.duplicateCommands+=t.actions
      }else seen.add(t.hash)
      if(t.win){
        stats.wins++
        if(k!==Infinity)break
      }
    }
    stats.uniqueRoutes+=seen.size
  }
  return stats
}

// Verify the actual compressed control and continuation. A truncated
// group can legitimately produce the same commands as its shorter arm.
function routes(batch,index,interrupted,duplicates){
  const root=join(routing,'search','batch-'+index),folder=join(forks,batch.group)
  const control=json(root,'config'),config=json(folder,'config')
  const controls=digest(control)
  assert.equal(digest(config),batch.key)
  assert.deepEqual(control.tasks,config.tasks)
  const book=json(folder,'block-'+batch.block)
  assert.equal(book.key,batch.key)
  assert.equal(digest(book.rows),batch.hash)
  assert.equal(book.hash,batch.hash)
  assert.equal(book.rows.length,batch.rows.length)
  return batch.rows.map((row,j)=>{
    const {id,i,seat,players,terrain,original,cases}=row
    const task=config.tasks[batch.block*27+j]
    assert.deepEqual({i,seat,players},task)
    assert.equal(id,batch.group+'-'+i)
    const stored=packed(join(root,'games',i+'-'+seat+'.json.gz'))
    assert.equal(stored.link,digest([controls,task,stored.data]))
    const {base}=stored.data
    assert.equal(terrain,base.terrain)
    assert.deepEqual(original,terminal(base,seat))
    assert.deepEqual(original,book.rows[j].original)
    assert.deepEqual(cases.map(({point,results})=>({point,results})),book.rows[j].cases)
    const list=[],seen=new Map()
    for(const {point,results} of cases){
      assert.deepEqual(results.original,original)
      for(const [arm,orders] of Object.entries(point.options)){
        const {input,link,...stats}=results[arm]
        assert.equal(input,digest([batch.key,task,base.hash,point,arm]))
        const file=packed(join(folder,'games',input+'.json.gz'))
        assert.equal(file.link,link)
        assert.equal(digest([input,file.data]),link)
        assert.deepEqual(validate(base,seat,point,arm,file.data),stats)
        const t={id,seat,offset:point.offset,arm,planned:orders.length,...stats}
        if(!t.complete)interrupted.push(t)
        if(seen.has(t.hash))duplicates.push({...t,sameAs:seen.get(t.hash)})
        else seen.set(t.hash,key(t))
        list.push(t)
      }
    }
    return list
  })
}

export function cost(count=4){
  assert.ok(Number.isSafeInteger(count)&&count>=1&&count<=8,'Expected 1 to 8 completed rotations of nine maps')
  const lineage=[],train=[],audits=[],trials=[],archive=[],interrupted=[],duplicates=[],sources=[]
  const paths={old:[],observed:[],feedback:[]}
  function append({rows,...meta}){
    lineage.push({...meta,features:digest(rows)})
    train.push(...rows)
  }
  for(let i=0;i<4;i++)append(input('7-'+i))
  let baselineCommands=0
  for(let j=0;j<count;j++){
    const index=Math.floor(j/4),group='search-'+index,block=j%4
    const before=json(source,'before-'+j),pair=json(feedback,'before-'+j)
    const audit=json(source,'through-'+j),entry=json(feedback,'through-'+j)
    const batch=input(group+'-'+block),{rows}=batch
    assert.equal(batch.group,group)
    assert.equal(batch.block,block)
    assert.equal(rows.length,27)
    assert.equal(disjoint(train,rows),before.maps+9)
    assert.equal(disjoint(train),before.maps)
    assert.deepEqual(before.training,lineage)
    assert.equal(before.hash,digest(before.model))
    assert.equal(audit.model,before.hash)
    assert.equal(audit.input,digest(batch))
    assert.equal(entry.audit,digest(audit))
    assert.equal(entry.pair,digest(pair))
    assert.equal(pair.j,j)
    assert.equal(pair.search,before.hash)
    assert.equal(pair.source,digest(lineage))
    assert.deepEqual(pair.adjust,afterMiss(train))
    const {model:{gate},summary}=frozenAction(j)
    assert.equal(pair.policy,summary.model)
    assert.equal(summary.source,pair.source)
    // Rebuild all three orderings from the pre-block models, then join
    // their (offset,arm) keys to costs. Outcomes never choose the order.
    assert.deepEqual(compare(before.model,rows),audit.trials)
    assert.deepEqual(assess({model:before.model,gate,adjust:pair.adjust},rows),entry.trials)
    const actual=routes(batch,index,interrupted,duplicates)
    archive.push(...actual)
    for(const [i,row] of rows.entries()){
      baselineCommands+=row.original.actions
      if(row.original.win)continue
      const list=new Map(actual[i].map(t=>[key(t),t]))
      const observed=audit.trials[i].ranked
      const old=observed.toSorted((a,b)=>b.priority-a.priority||a.index-b.index)
      for(const [name,plan] of Object.entries({old,observed,feedback:entry.trials[i].plan})){
        assert.deepEqual(plan.map(key).sort(),[...list.keys()].sort())
        paths[name].push(plan.map(t=>list.get(key(t))))
      }
    }
    audits.push(...audit.trials)
    trials.push(...entry.trials)
    assert.deepEqual(audit.total,failures(audits))
    assert.deepEqual(entry.total,summarize(trials))
    sources.push(digest(entry))
    append(batch)
  }
  const {seats,failed,eligible,possible,byBudget}=failures(audits)
  const totals=summarize(trials)
  const budget=byBudget.map((ref,i)=>{
    const {k}=ref
    const old=tally(paths.old,k),observed=tally(paths.observed,k),feedback=tally(paths.feedback,k)
    assert.deepEqual([old.wins,old.branches],[ref.old,ref.spentOld])
    assert.deepEqual([observed.wins,observed.branches],[ref.observed,ref.spentObserved])
    assert.deepEqual([feedback.wins,feedback.branches],[totals.budget[i].recovered,totals.budget[i].spent])
    return {k,old,observed,feedback}
  })
  return {count,maps:count*9,seats,baseWins:seats-failed,failed,eligible,possible,baselineCommands,
    budget,archive:tally(archive),interrupted,duplicates,sources}
}

if(import.meta.main){
  const {values}=parseArgs({options:{count:{type:'string'}}})
  console.log(JSON.stringify(cost(Number(values.count??4))))
}
