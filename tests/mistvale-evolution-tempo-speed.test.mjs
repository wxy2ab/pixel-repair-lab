import test from 'node:test'
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {traceHash} from '../scripts/mistvale-evolution-rescue.mjs'
import {resume,forkPair} from '../scripts/mistvale-evolution-tempo-speed.mjs'
import {differences,totals} from '../scripts/mistvale-evolution-tempo-speed-bench.mjs'
import {profile} from '../scripts/mistvale-evolution-tempo-speed-prefix.mjs'
import {home,proofOf} from '../scripts/mistvale-evolution-beacon-transfer.mjs'
import {runtime} from '../scripts/mistvale-evolution-runtime.mjs'
import {installKnownForts} from '../scripts/mistvale-evolution-known-forts.mjs'
import {core} from '../scripts/mistvale-evolution-campaign-trials.mjs'
import {staged} from '../scripts/mistvale-evolution-maneuver-stage.mjs'
import {rally} from '../scripts/mistvale-evolution-compass-muster.mjs'
import {frozen} from '../scripts/mistvale-evolution-maneuver-intent-fit.mjs'
import {trainingBoards} from '../scripts/mistvale-evolution-routing-boards.mjs'
import {packed} from '../scripts/mistvale-evolution-jobs.mjs'

test('pending command is not regenerated and prior turn costs count',()=>{
  let calls=0
  const driver=resume({next:v=>({kind:v.kind,n:++calls})},{kind:'move'},510)
  assert.deepEqual(driver.next(),{kind:'move'})
  assert.equal(calls,0)
  assert.deepEqual(driver.next({kind:'end'}),{kind:'end',n:1})
  assert.throws(()=>driver.next({kind:'extra'}),/Unbounded/)
  assert.equal(calls,1)
})

test('first unequal command must belong to the candidate and be in the identical round',()=>{
  const pair=trace=>({trace,hash:traceHash(trace)})
  const prefix=[[0,3,{kind:'end'}],[1,3,{kind:'skill'}]]
  const base=pair([...prefix,[1,3,{kind:'end'}]])
  const trial=pair([...prefix,[1,3,{kind:'move'}]])
  assert.deepEqual(differences({base,trial},1),{offset:2,round:3,used:1,sharedCommands:2,rivalCommands:1})
  assert.deepEqual(differences({base,trial:base},1),
    {offset:null,round:null,used:null,sharedCommands:3,rivalCommands:1})
  assert.throws(()=>differences({base,trial},0))
  assert.throws(()=>differences({base,trial:pair(prefix)},1))
  assert.throws(()=>differences({base,trial:pair([...prefix,[1,4,{kind:'move'}]])},1))
  assert.throws(()=>differences({base,trial:{...trial,hash:base.hash}},1))
})

test('benchmark compares exactly two balanced passes and rejects missing or malformed values',()=>{
  const samples=['432-1','435-0','292-0','437-1'],methods=['direct','fork']
  const times=samples.flatMap((id,j)=>[0,1].flatMap(pass=>
    ((j+pass)%2?methods.toReversed():methods).map(method=>({id,pass,method,
      wallMs:method==='direct'?25:20,cpuMs:method==='direct'?16:12,mirrored:method==='fork'?8:null}))))
  const result=totals(times).at(-1)
  assert.equal(result.cpuMs.savedPercent,25)
  assert.equal(result.wallMs.savedPercent,20)
  assert.throws(()=>totals(times.slice(1)))
  assert.throws(()=>totals(times.toReversed()))
  assert.throws(()=>totals(times.with(1,{...times[1],mirrored:2})))
  assert.throws(()=>totals(times.with(1,{...times[1],wallMs:0})))
})

test('training-only interface excludes development and other opponents',()=>{
  assert.throws(()=>forkPair(null,{row:{split:'dev'}}))
  assert.throws(()=>forkPair(null,{row:{split:'search',rival:'v1312'}}))
})

test('prefix profile counts each paired command only once against both arms',()=>{
  const same={total:12,offset:null,used:null,sharedCommands:6,rivalCommands:4}
  const changed={total:8,offset:2,used:1,sharedCommands:2,rivalCommands:1}
  assert.deepEqual(profile([same,changed]),{
    pairs:2,equal:1,midturn:1,commands:20,common:8,rival:5,
    avoidedExecution:.4,avoidedOpponentOrders:.25
  })
  assert.throws(()=>profile([{...same,sharedCommands:7}]))
  assert.throws(()=>profile([{...same,rivalCommands:7}]))
})

const file=join(home,'ee7329ad5fd52a5adf3a4c1af977273935511a2b0bb485bb3bea3b1852ea3fad','games','432-1.json.gz')
test('native guarded fork reproduces the archived mid-turn pair including ordered commands',
  {skip:!existsSync(file)&&'training archive not installed'},()=>{
    const intent=frozen().model.x,policy=core().shared
    const proof=proofOf(trainingBoards(12,{worker:true}),{i:432,seat:1,players:2})
    const old=packed(file),M=runtime(),undo=installKnownForts(M)
    try{
      const {base,trial,audit}=forkPair(M,proof,policy,
        [ctx=>staged(M,ctx,intent,'both'),(ctx,move)=>rally(M,ctx,intent,move)])
      assert.deepEqual(JSON.parse(JSON.stringify(base)),old.base)
      assert.deepEqual(JSON.parse(JSON.stringify(trial)),old.trial)
      assert.deepEqual(audit,{offset:54,round:7,used:2,sharedCommands:54,rivalCommands:27,mirroredChoices:17})
      assert.notEqual(base.trace[0][2],trial.trace[0][2])
      assert.notDeepEqual(base.trace[54],trial.trace[54])
    }finally{undo()}
  })
