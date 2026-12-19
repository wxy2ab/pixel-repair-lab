// Checkpoints stay local to a worker. The durable tree contains the legal
// frontier, command changes and outcomes; a restart rebuilds only ancestors
// actually needed to continue. Every trial is independently hash-linked.
import assert from 'node:assert/strict'
import {open} from './mistvale-v138-ffa.mjs'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {session} from './mistvale-evolution-kernel.mjs'
import {progress,traceHash} from './mistvale-evolution-rescue.mjs'
import {withAdaptive} from './mistvale-evolution-adaptive-menu.mjs'
import {confirm} from './mistvale-evolution-confirm.mjs'
import {choose,expand} from './mistvale-evolution-adaptive-planner.mjs'

export function lineage(records,k){
  const edits=[]
  while(k>0){
    const t=records[k]
    assert.ok(t.parent>=0&&t.parent<k)
    edits.push(t.edit)
    k=t.parent
  }
  return edits.reverse()
}
export function inspect(row,records,t,selected,parentTrace){
  assert.equal(t.outcome.win,t.outcome.winner===row.seat)
  assert.equal(t.outcome.timeout,t.outcome.reason==='timeout')
  assert.equal(t.duplicate,records.some(r=>r.outcome.hash===t.outcome.hash))
  let trace
  if(!records.length){
    assert.equal(t.parent,-1)
    assert.equal(t.depth,0)
    assert.equal(t.move,null)
    assert.deepEqual(t.outcome,row.root)
    assert.equal(t.cost.actions,row.trace.length)
    trace=row.trace
  }else{
    const {parent,move,edit}=t
    assert.deepEqual({parent,move},selected)
    assert.equal(t.depth,records[parent].depth+1)
    assert.ok(edit.at>(records[parent].move?.at??-1))
    for(const key of ['at','kind','choice','round'])assert.equal(move[key],edit[key])
    assert.equal(edit.a.name,move.name)
    assert.equal(edit.naturalIndex,0)
    assert.equal(edit.replayFrom,move.from)
    const {offset,round}=edit
    assert.equal(move.from,parentTrace.findIndex(([s,r])=>s===row.seat&&r===round))
    assert.ok(move.from>=0&&move.from<=offset&&offset<parentTrace.length)
    const prefix=parentTrace.slice(0,offset)
    assert.equal(traceHash(prefix),edit.prefix)
    trace=prefix.concat(t.suffix)
    assert.deepEqual(trace[offset].slice(0,2),[row.seat,round])
    if(edit.a.action){
      assert.deepEqual(trace[offset][2],edit.a.action[0])
      assert.deepEqual(parentTrace[offset][2],edit.natural.action[0])
      assert.notDeepEqual(edit.a.action,edit.natural.action)
    }else assert.equal(move.kind,'edit-axis')
    assert.equal(t.cost.actions,trace.length-move.from)
  }
  assert.equal(t.length,trace.length)
  assert.equal(traceHash(trace),t.outcome.hash)
  assert.deepEqual(progress({trace,outcome:t.outcome},row.seat),t.signals)
  if(t.duplicate||t.outcome.win)assert.deepEqual(t.options,[])
  for(const q of t.options){
    assert.ok(q.at>(t.move?.at??-1)&&q.choice>0&&q.from>=0&&q.from<t.length)
    assert.ok(Number.isFinite(q.hint)&&q.kind.startsWith('edit-'))
  }
  return trace
}
function run({row,pool},{until,cap,prior,slot,verify}){
  assert.ok(row.config.seed>0&&row.config.seed<0x80000000&&(!row.split||row.split==='search'))
  assert.equal(row.root.win,false)
  const records=[],traces=[],paths=new Map()
  let game,sim,spent=0,restored=0,replayed=0,win=false,over=false
  function simulate(selected){
    if(!sim){
      game=open(row.config)
      sim=session(game,row,pool)
      assert.equal(sim.terrain,row.terrain)
    }
    if(!selected)return sim.run(null)
    const {parent,move}=selected
    if(!paths.has(parent)){
      const old=records[parent]
      const path=simulate(parent?old:null)
      assert.deepEqual(path.outcome,old.outcome)
      assert.deepEqual(path.cost,old.cost)
      assert.equal(digest(expand(path,old.move?.at)),digest(old.options))
      paths.set(parent,path)
      restored+=path.cost.actions
    }
    return sim.run(paths.get(parent),move)
  }
  function produce(k,selected){
    const path=simulate(selected),{cost,trace,outcome}=path
    const {parent,move}=selected??{parent:-1,move:null}
    const duplicate=records.some(t=>t.outcome.hash===outcome.hash)
    const record={parent,move,depth:k?records[parent].depth+1:0,outcome,cost,length:trace.length,
      signals:progress(path,row.seat),duplicate,options:duplicate||outcome.win?[]:expand(path,move?.at)}
    if(k){
      const n=paths.get(parent).nodes[move.at]
      record.edit={at:move.at,choice:move.choice,round:n.round,kind:n.kind,offset:n.offset,
        replayFrom:n.origin.offset,prefix:n.prefix,naturalIndex:n.natural,
        natural:n.options[n.natural],a:n.options[move.choice]}
      record.suffix=trace.slice(n.offset)
    }
    if(!duplicate&&!outcome.win)paths.set(k,path)
    return record
  }
  try{
    for(let k=0;k<=until;k++){
      const selected=k?choose(records,prior,cap-spent):null
      if(k&&!selected)break
      let fresh=false
      const t=slot(k,()=>{
        fresh=true
        const item=produce(k,selected)
        inspect(row,records,item,selected,traces[item.parent])
        return item
      },()=>restored)
      const trace=inspect(row,records,t,selected,traces[t.parent])
      traces.push(trace)
      records.push(t)
      if(k)spent+=t.cost.actions
      over=spent>cap
      if(t.outcome.win){
        const edits=lineage(records,k)
        if(verify||fresh){
          const replay=confirm(row,pool,edits,t.outcome)
          assert.deepEqual(trace,replay.trace)
        }
        replayed=trace.length
        win=!over
        break
      }
      if(spent>=cap)break
    }
    return {records,spent,replayed,win,over}
  }finally{game?.dispose()}
}
export function tree(input,settings){
  return withAdaptive(()=>run(input,settings))
}
