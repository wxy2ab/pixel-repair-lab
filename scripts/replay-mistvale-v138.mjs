// Replay selected real games, including a masked shop, the previous
// actor as opponent and one intervention after the history window fills.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {battle,load,prior} from './arena-mistvale-v138.mjs'
import {playFFA} from './mistvale-v138-ffa.mjs'
import {rollout} from './learn-mistvale-v138.mjs'
import {sample,panel,json,opponent,schedule} from './mistvale-v138-maps.mjs'
const checkTraining=(epoch,i)=>{
  const archived=panel('train/'+epoch)[i]
  const weights=epoch===1?null:json('fit/'+(epoch-1)).weights
  const replay=rollout(sample(epoch,i),epoch,weights)
  for(const [name,a] of Object.entries({root:replay.root,...replay.trials}))
    assert.equal(a.hash,(name==='root'?archived.root:archived.trials[name]).hash,'Action mismatch '+epoch+'/'+i)
  assert.ok(JSON.stringify(archived)===JSON.stringify(replay),'Replay mismatch '+epoch+'/'+i)
  console.log('train',epoch,i,archived.trials.length)
}
const checkSeat=async(key,arm,i)=>{
  await load(arm)
  const actual=battle(schedule(key)[i],arm,opponent(key))
  const archived=panel(key+'/'+arm)[i]
  assert.equal(actual.actionsSHA256,archived.actionsSHA256)
  assert.deepEqual(actual.result,archived.result)
  if(arm==='final'){
    assert.deepEqual(actual.trace,archived.trace)
    assert.deepEqual(actual.actions,archived.actions)
  }
  console.log('verified',key,arm,i,actual.actionsSHA256)
}
export function replayOrders(t,revised=true){
  const use=revised&&!!t.best
  const target=use?t.trials[t.best-1]:t.root,commands=use?t.revised:t.orders
  const hash=createHash('sha256')
  let i=0
  const players=t.config.races.map((_,k)=>v=>k===t.seat?
    {next:()=>structuredClone(commands[i][1])}:prior(v,t.enemy))
  const result=playFFA(t.config,players,null,(v,k,a)=>{
    if(k===t.seat)assert.deepEqual([v.round,a],commands[i++])
    hash.update(JSON.stringify([k,v.round,a])+'\n')
  })
  assert.equal(i,commands.length)
  assert.equal(hash.digest('hex'),target.hash)
  assert.deepEqual(result,target.result)
}
if(import.meta.main&&!process.argv.includes('--arena-only')){
  checkTraining(1,15)
  checkTraining(2,10)
  checkTraining(3,0)
  for(const pass of [1,2]){
    const matches=panel('repair/'+pass)
    const t=matches.find(t=>t.trials.filter(r=>r.accepted).length>=2)??matches.find(t=>t.best)
    replayOrders(t,false)
    replayOrders(t)
    console.log('retained route',pass,t.i)
  }
}
if(import.meta.main&&!process.argv.includes('--training-only')){
  await checkSeat('mirror','base',4)
  await checkSeat('random','final',17)
  await checkSeat('shift','final',107)
  await checkSeat('tide','final',12)
}
