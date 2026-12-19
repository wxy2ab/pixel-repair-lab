// Frozen training panels only. The second panel has censored continuations:
// inserting work into the old order can only shorten its observed prefix.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {digest,read} from './mistvale-v13-auto-jobs.mjs'
import {packed} from './mistvale-evolution-jobs.mjs'
import {dir as fit,loadFrozen} from './mistvale-evolution-horizon-fit.mjs'
import {walk} from './mistvale-evolution-horizon-learn.mjs'
import {readRows} from './mistvale-evolution-race-data.mjs'
import {dir as race} from './mistvale-evolution-race-trial.mjs'
import {dir as decision} from './mistvale-evolution-decision-search.mjs'

const caps=[1,2,3,4]
const json=(path,name)=>read(join(path,name+'.json'))
const positive=x=>Number.isSafeInteger(x)&&x>0

// index means "before old arm index", with order.length denoting the tail.
// Only arm labels and insertion positions are available to the scheduler.
// The time to reach the edit is part of the price, including opponent turns.
export function replay(row,n,insertions=[]){
  assert.ok(caps.includes(n),'Expected an integer command multiplier in [1,4]')
  const {original,order}=row
  assert.equal(original.win,false)
  assert.ok(positive(original.actions)&&positive(n*original.actions))
  const extra=new Map()
  for(const t of insertions){
    const {index}=t
    assert.ok(Number.isSafeInteger(index)&&index>=0&&index<=order.length,'Invalid insertion index')
    if(!extra.has(index))extra.set(index,[])
    extra.get(index).push(t)
  }
  const log=[],limit=n*original.actions
  let spent=0,winner=null,completed=0
  function run(t,old){
    const left=limit-spent,arm=t.arm
    assert.ok(typeof arm==='string'&&arm.length>0)
    const cost=old?t.spent:t.actions
    assert.ok(positive(cost),'Missing command cost')
    if(cost>left||old&&t.ended===false){
      // A partially archived arm can only be reached with the same or
      // less time left. No result or charge past this boundary is known.
      assert.ok(cost>=left,'Insufficient archive prefix')
      log.push({arm,spent:left,ended:false})
      spent=limit
      return true
    }
    if(old)assert.equal(t.ended,true)
    const {win,hash}=t
    assert.equal(typeof win,'boolean')
    assert.ok(typeof hash==='string'&&hash.length>0)
    log.push({arm,spent:cost,ended:true,win,hash})
    spent+=cost
    completed++
    if(win)winner=arm
    return win||spent===limit
  }
  queue: for(let j=0;j<=order.length;j++){
    for(const t of extra.get(j)??[])if(run(t,false))break queue
    if(j===order.length)break
    const previous=row.logs[j]
    assert.ok(previous&&previous.arm===order[j],'Missing or reordered archive entry')
    if(run(previous,true))break
  }
  return {spent,winner,completed,log}
}

function training(){
  const {info,rows}=readRows(),final=loadFrozen(24).summary
  assert.equal(digest(info),'57aa6fd0cfbd8a844f52a17cc6c82d2ae45100340459cb1bd0522209c5f44755')
  assert.equal(digest(final),'89e3831b3438226a429ec62ce0597faf5c6d5ed7ae8bb75ff385cf844851b932')
  const train=[],seen=new Set()
  for(let n=0;n<24;n++){
    const book=json(fit,'through-'+n),{summary}=loadFrozen(n)
    assert.equal(book.frozen,digest(summary))
    assert.deepEqual(final.training[n],{n,results:digest(book),batch:book.batch})
    assert.deepEqual(summary.terrains,[...seen])
    assert.equal(book.trials.length,9)
    for(const [k,ref] of book.trials.entries()){
      const {id,seat,terrain,q,trials}=rows[9*n+k],{players,original}=q
      assert.deepEqual([id,seat,players,original],[ref.id,ref.seat,ref.players,ref.original])
      assert.ok(!summary.terrains.includes(terrain))
      seen.add(terrain)
      if(original.win)continue
      const i=Number(id.slice('train-'.length))
      assert.equal(id,'train-'+i)
      const plan=ref.search.plans.active,order=plan.map(t=>t.arm)
      assert.deepEqual([...order].sort(),Object.keys(trials).sort())
      const options=Object.fromEntries(order.map(arm=>[arm,trials[arm].result]))
      const full=order.map(arm=>{
        const {actions:spent,win,hash}=options[arm]
        return {arm,spent,ended:true,win,hash}
      })
      const row={i,seat,players,original,order,logs:full}
      row.logs=replay(row,4).log
      for(const n of caps){
        const {spent,winner,completed,log}=replay(row,n)
        const expected=walk(plan,options,n*original.actions)
        // The early archive records only caps 1, 2, 4. Use its original
        // accounting function independently for the intermediate cap 3.
        if(n!==3)assert.deepEqual(expected,ref.search.cost[n].active)
        assert.deepEqual({spent,won:winner!==null,completed,cut:log.at(-1)?.ended===false},expected)
      }
      train.push(row)
    }
    assert.equal(seen.size,3*(n+1))
  }
  assert.equal(train.length,150)
  assert.deepEqual([...seen],final.terrains)
  return {train,seen}
}

function compact(record){
  const {arm,spent,ended}=record
  if(ended)return {arm,spent,ended,win:record.win,hash:record.hash}
  assert.ok(record.cut&&!('win' in record)&&!('hash' in record))
  return {arm,spent,ended}
}

function testing(seen){
  const summary=json(decision,'summary'),plan=json(decision,'plan'),seats=json(decision,'seats')
  assert.equal(digest(summary),'7278b057a71183181f6dd831b9658e400af3a125c584767fbaf6c9d51168b8e5')
  assert.equal(summary.key,digest(plan))
  assert.equal(summary.hash,digest(seats))
  assert.deepEqual(plan.caps,caps)
  const previous=json(race,'summary'),prior=json(race,'plan')
  assert.equal(plan.source,digest(previous))
  assert.equal(previous.key,digest(prior))
  const test=[],maps=new Map()
  for(const [j,task] of prior.tasks.entries()){
    const {i,seat,players}=task
    const {data,link}=packed(join(race,'rows',i+'-'+seat+'.json.gz'))
    assert.equal(link,previous.links[j])
    assert.equal(link,digest([previous.key,task,data]))
    const {original,terrain}=data.description
    if(maps.has(i))assert.equal(maps.get(i),terrain)
    maps.set(i,terrain)
    assert.ok(!seen.has(terrain))
    if(original.win)continue
    const ref=seats.find(t=>t.i===i&&t.seat===seat)
    assert.deepEqual([ref.players,ref.original],[players,original])
    assert.deepEqual(ref.outcomes[2].reference,data.methods.reference)
    const order=data.description.order.map(t=>t.arm)
    assert.deepEqual([...order].sort(),Object.keys(data.description.q.options).sort())
    const logs=ref.outcomes[4].reference.log.map(compact)
    const row={i,seat,players,original,order,logs}
    for(const t of logs)if(t.ended){
      const r=ref.records[t.arm]
      assert.deepEqual([t.spent,t.win,t.hash],[r.actions,r.win,r.hash])
    }
    for(const n of caps){
      const {spent,winner,completed,log}=ref.outcomes[n].reference
      assert.deepEqual(replay(row,n),{spent,winner,completed,log:log.map(compact)})
    }
    test.push(row)
  }
  assert.deepEqual([maps.size,new Set(maps.values()).size,test.length],[36,36,73])
  return test
}

export function panels(){
  const {train,seen}=training()
  return {train,test:testing(seen)}
}
