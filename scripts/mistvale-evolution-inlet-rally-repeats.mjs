// Sensitivity analysis of one selected contact only. Not part of the
// score panel or the training stream. The legal public players run through
// to the end. The engine gets the same diagnostic combat stream on all
// five branches immediately before the first potentially different action.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {open,play} from './mistvale-v138-ffa.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {native,sources} from './mistvale-evolution-toll-eval-control.mjs'
import {verified} from './mistvale-evolution-cairn-arena.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {checked} from './mistvale-evolution-beacon-orders.mjs'
import {home,get,digest,save} from './mistvale-evolution-inlet-purse-data.mjs'
import {protectedView} from './mistvale-evolution-inlet-sight.mjs'
import {rally} from './mistvale-evolution-inlet-rally-policy.mjs'

const parent='923c97f147a50c96b6b727053bbcf2a3f43e5ce5d0580972710d2731e1f2fd8e'
const src=join(home,'rally',parent)
const revision=version([...sources('mistvale-evolution-inlet-rally-repeats.mjs')])
export const root=join(home,'rally-repeats',revision)
const arms=['base','wing','point','spread','press']
const die=()=>assert.fail('Unexpected order repair')
export function report(rows){
  const result={}
  for(const arm of arms){
    const count=f=>rows.filter(t=>f(t[arm].result,t.base.result)).length
    result[arm]={n:rows.length,wins:count(y=>y.winner===0),
      immediate:count(y=>y.winner===0&&y.rounds===9),
      gained:count((y,b)=>y.winner===0&&b.winner!==0),
      lost:count((y,b)=>y.winner!==0&&b.winner===0),
      timeout:count(y=>y.reason==='timeout')}
  }
  return result
}
function prepare(){
  const spec=get(src,'plan'),page=get(src,'page-1'),folder=join(src,''+page.n),batch=get(folder,'records')
  assert.deepEqual([spec.revision,spec.split,page.i,page.hash],[parent,'search',432012,digest(batch)])
  const gap=join(home,'gap','3ec8cb971de9e601d9923b4edeb9798342faf038cbbcce3f99fe8f3628f17c02','432012')
  const input=get(gap,'plan'),map=input.map
  assert.deepEqual([digest(input),map.players,map.config.victory],[batch.stamp.key,2,'leaders'])
  const refs={base:verified(gap,batch.stamp.key,map,null,'base')}
  for(const method of arms.slice(1))refs[method]=verified(folder,digest(spec),map,0,method)
  const a=batch.rows[0].first.wing
  for(const k of arms){
    assert.equal(refs[k].link,batch.rows[0].links[k])
    assert.deepEqual(refs[k].one.data.trace.slice(0,a.offset),refs.base.one.data.trace.slice(0,a.offset))
  }
  assert.deepEqual(a,{round:9,offset:166})
  const streams=Array.from({length:32},(_,i)=>parseInt(digest(['rally-transfer',i]).slice(0,8),16)>>>0)
  assert.equal(new Set(streams).size,32)
  return {plan:{revision,origin:digest(batch),usage:'diagnostic',arms,streams,map,...a},refs}
}
function arena(M,mask,plan,refs){
  const {map,offset,round}=plan,initial=refs.base.one.data
  const g=open(map.config),view=g.view
  g.view=()=>{const v=view();v.config.seed=0;return v}
  assert.equal(g.s.rng>>>0,initial.combat)
  let checkpoint,history
  function run(arm,stream){
    const start=checkpoint?.start??0
    if(checkpoint)g.restore(checkpoint.state)
    const memory=history?structuredClone(history):map.seats.map(()=>({}))
    const trace=[],interventions=[]
    const players=map.seats.map(k=>{
      const model={...M.v1312Model,memory:memory[k]},base=v=>M.v1312Turn(v,model)
      const ctx={fallback:base,notify:e=>interventions.push({offset:start+trace.length,action:e.action})}
      const turn=k||arm==='base'?base:rally(M,ctx,base,()=>{},arm)
      const live=mask.wrap(checked(M,ctx,turn,die))
      return v=>{
        if(!checkpoint&&v.round===round&&!k){
          checkpoint={start:trace.length,state:g.snapshot()}
          history=structuredClone(memory)
        }
        return live(v)
      }
    })
    const result=play(g,players,undefined,(v,k,a)=>{
      const pos=start+trace.length
      if(pos<offset)assert.deepEqual([k,v.round,a],initial.trace[pos])
      if(pos===offset&&stream!=null)g.s.rng=stream
      trace.push([k,v.round,a])
    })
    assert.ok(start+trace.length>offset)
    for(const t of interventions)assert.deepEqual(trace[t.offset-start][2],t.action)
    if(stream==null){
      const ref=refs[arm].one.data
      assert.deepEqual(trace,ref.trace.slice(start))
      assert.deepEqual(result,ref.result)
    }
    const suffix=trace.slice(offset-start)
    assert.deepEqual(suffix[0],refs[arm].one.data.trace[offset])
    // Replay independently from the unmodified opening, inject the same
    // stream once, verify every submitted action and the complete result.
    const check=open(map.config)
    try{
      const full=[...initial.trace.slice(0,offset),...suffix]
      for(const [j,[k,r,a]] of full.entries()){
        if(j===offset&&stream!=null)check.s.rng=stream
        assert.ok(k===check.side&&r===check.s.round&&check.act(a))
      }
      assert.notEqual(check.s.phase,'playing')
      assert.deepEqual(check.result(),result)
    }finally{check.dispose()}
    return {result,suffix,hash:digest(suffix)}
  }
  return {run,close:()=>g.dispose()}
}
export function run(verify){
  const {plan,refs}=prepare(),done=verify?()=>{}:lock(root)
  const M=native(),undo=installKnownForts(M),mask=protectedView(M)
  let A
  try{
    save(root,'plan',plan,verify)
    console.log(JSON.stringify({revision,verify,n:plan.streams.length}))
    A=arena(M,mask,plan,refs)
    const calibration=Object.fromEntries(arms.map(k=>[k,A.run(k,null)]))
    save(root,'calibration',calibration,verify)
    let chain=digest([plan,calibration])
    const rows=[]
    for(const [j,stream] of plan.streams.entries()){
      const name='pair-'+(j+1),closed=existsSync(join(root,name+'.json'))
      const batch=closed&&!verify?get(root,name).batch:Object.fromEntries(arms.map(k=>[k,A.run(k,stream)]))
      rows.push(batch)
      const result={chain,stream,batch,stats:report(rows)}
      save(root,name,result,closed||verify)
      chain=digest(result)
      console.log(JSON.stringify({pairs:rows.length}))
    }
    save(root,'summary',{chain,stats:report(rows)},verify)
  }finally{A?.close();mask.close();undo();done()}
}
if(import.meta.main)run(process.argv[2]==='--verify')
