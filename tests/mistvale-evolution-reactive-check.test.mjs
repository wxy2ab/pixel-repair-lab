import test from 'node:test'
import assert from 'node:assert/strict'
import {registerHooks} from 'node:module'
import {controller} from '../scripts/mistvale-evolution-reactive-policy.mjs'

// Keep the action-by-action checks isolated from maps and archives. Replace
// only the direct game's boundary, leaving the stateful policy intact.
async function isolatedAudit(){
  const url=new URL('../scripts/mistvale-evolution-reactive-check.mjs?fixture',import.meta.url)
  const stub='export const playRules=(proof,stream,decide)=>proof.play(stream,decide)'
  const hook=registerHooks({resolve(name,context,next){
    if(context.parentURL===url.href&&name==='./mistvale-evolution-reactive-play.mjs')
      return {shortCircuit:true,url:'data:text/javascript,'+encodeURIComponent(stub)}
    return next(name,context)
  }})
  try{return (await import(url)).audit}finally{hook.deregister()}
}
const audit=await isolatedAudit()

function fixture(){
  const policy={rules:[],steps:[{kind:'edit-axis',from:{name:'keep'},
    to:{name:'redirect',span:3},offer:1,rank:0}]}
  const plans=[{name:'keep',x:{}},{name:'redirect',x:{span:3}}]
  const calls=[]
  const trace=stream=>[[0,1,{kind:'end'}],[1,1,{kind:'promote',id:stream+1,branch:2}],
    [1,1,{kind:'end'}],[0,2,{kind:'end'}]]
  const outcome=stream=>({win:true,winner:1,hash:'hash-'+stream})
  const proof={row:{seat:1},outcome:outcome(0),play(stream,decide){
    calls.push(stream)
    assert.equal(decide('edit-axis',plans,0),1,'A fresh controller must start at step zero')
    assert.equal(decide('edit-axis',plans,0),0)
    return {trace:trace(stream),result:{winner:1},...outcome(stream)}
  }}
  const data={trace:trace(0)}
  const record={policy,rounds:[
    {stream:1,won:false},
    {stream:2,won:true,root:{outcome:outcome(2),trace:trace(2)},trials:[]},
    {stream:3,won:true,root:{outcome:{win:false},trace:[trace(3)[0],[1,1,{kind:'end'}]]},
      trials:[{outcome:{win:false},suffix:[]},
        {outcome:outcome(3),from:0,offset:1,suffix:trace(3).slice(1)}]}
  ]}
  return {proof,data,record,calls,run:()=>audit(proof,data,record,controller)}
}

test('Source, winning root and final winning suffix replay the final policy once per winning stream',()=>{
  const {record,data,calls,run}=fixture(),before=structuredClone({record,data})
  assert.deepEqual(run(),{wins:3,actions:12})
  assert.deepEqual(calls,[0,2,3])
  assert.deepEqual({record,data},before)
})

test('A replay rejects a differing opponent action, changed root or corrupted suffix even with identical hashes',()=>{
  for(const mutate of [
    ({data})=>data.trace[0][2].kind='move',
    ({record})=>record.rounds[1].root.trace[1][2].id++,
    ({record})=>record.rounds[2].root.trace[0][0]=1,
    ({record})=>record.rounds[2].trials.at(-1).suffix[0][2].branch=1
  ]){
    const f=fixture()
    mutate(f)
    assert.throws(f.run,/Command mismatch/)
  }
})

test('A missing final win, out-of-bounds splice, trace truncation and repeated stream fail verification',()=>{
  for(const [mutate,message] of [
    [r=>r.rounds[2].trials.pop(),/Missing winning suffix/],
    [r=>r.rounds[2].trials.at(-1).offset=-1,/Invalid suffix/],
    [r=>r.rounds[2].trials.at(-1).suffix.pop(),/Trace length mismatch/],
    [r=>r.rounds.push(r.rounds[1]),/Duplicate winning stream/],
    [r=>r.rounds[1].root.outcome.hash='stale',/Trace hash mismatch/]
  ]){
    const f=fixture()
    mutate(f.record)
    assert.throws(f.run,message)
  }
})

test('Stream zero is mandatory and must actually be won even without further successful rounds',()=>{
  const f=fixture()
  f.record.rounds=[]
  assert.deepEqual(f.run(),{wins:1,actions:4})
  const play=f.proof.play
  f.proof.play=(...args)=>({...play(...args),win:false,result:{winner:0}})
  assert.throws(f.run,/Policy did not win stream 0/)
})
