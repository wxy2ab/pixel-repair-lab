import test from 'node:test'
import assert from 'node:assert/strict'
import {traceHash} from '../scripts/mistvale-evolution-rescue.mjs'
import {pair,audit} from '../scripts/mistvale-evolution-guardrail-pairs.mjs'

const proof={row:{i:972,seat:1,terrain:'t',rival:'shared',split:'dev',config:{races:[2,1]}}}
function scenario(){
  const original={kind:'move',id:4,x:1,y:1},action={...original,y:2}
  const control={terrain:'t',combat:7,trace:[[0,1,{kind:'end'}],[1,1,original]],events:[],
    result:{winner:0,rounds:1,reason:'eliminate',commands:[1,1],losses:[1,3]}}
  control.hash=traceHash(control.trace)
  const trial=structuredClone(control)
  trial.trace[1][2]=action
  trial.hash=traceHash(trial.trace)
  trial.events=[{stage:'pressure',round:1,offset:1,opening:true,original:{...original},action}]
  trial.result.winner=1
  return {control,trial}
}
test('the recorded move is the first and only intervention, on the same unit',()=>{
  const {control,trial}=scenario()
  assert.equal(pair(proof,control,trial).change.offset,1)
  assert.equal(pair(proof,control,structuredClone(control)).change,null)
  for(const change of [x=>x.combat++,x=>x.trace[0][2].kind='other',x=>x.events[0].original.id++,
    x=>x.events[0].action.id++,x=>x.events[0].action.y--,x=>x.events[0].opening=false,
    x=>x.events=[],x=>x.events[0].stage='unrelated']){
    const t=structuredClone(trial)
    change(t)
    t.hash=traceHash(t.trace)
    assert.throws(()=>pair(proof,control,t),assert.AssertionError)
  }
})
test('no reported move requires identical terminal data, even when winner is unchanged',()=>{
  const {control}=scenario(),trial=structuredClone(control)
  trial.result.losses[1]++
  assert.throws(()=>pair(proof,control,trial),assert.AssertionError)
})
test('the 216 rotations use 72 control traces as their paired map clusters',()=>{
  const rows=[]
  for(let j=0;j<72;j++){
    const i=972+j,players=2+i%3
    for(let seat=0;seat<players;seat++){
      const controlLink='c'+i,link=i+'/'+seat
      const shared={win:seat===0,hash:controlLink,timeout:false}
      const change=j===3&&seat===1?{offset:3}:null
      const pressure=change?{win:true,hash:link,timeout:false}:shared
      rows.push({i,seat,players,terrain:'map'+i,combat:i,controlLink,link,
        results:{shared,pressure},change,count:+!!change})
    }
  }
  const result=audit(rows)
  assert.deepEqual([result.controls,result.trials,result.changed,result.mapsChanged],[72,216,1,1])
  assert.equal(result.result.all.arms.shared.wins,72)
  assert.equal(result.result.all.pairs.pressureVsShared.net,1)
  assert.equal(result.result.byPlayers[4].maps,24)
  for(const key of ['combat','controlLink','terrain','players','seat','link']){
    const bad=structuredClone(rows)
    bad[1][key]=key==='link'||key==='seat'?bad[0][key]:'invalid'
    assert.throws(()=>audit(bad),assert.AssertionError)
  }
})
