// Independent check of every change of winner. No search session, replay
// injection, rank cache, or test for equivalent decisions in either arm.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {parseArgs} from 'node:util'
import {isMainThread,workerData} from 'node:worker_threads'
import {read,digest} from './mistvale-v13-auto-jobs.mjs'
import {batch} from './mistvale-parallel.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {label,location} from './mistvale-evolution-reactive-source.mjs'
import {playRules} from './mistvale-evolution-reactive-play.mjs'
import {shared} from './mistvale-evolution-reactive-format.mjs'
import {transferInput} from './mistvale-evolution-reactive-transfer-input.mjs'

const tag='reactive-flips/'
function prepare(worker){
  const input=transferInput({worker})
  const book=read(join(location,'transfer','summary.json'))
  const config=read(join(location,'transfer','config.json'))
  const control=read(join(location,'control','summary.json'))
  const policy=read(join(location,'public','policy.json'))
  assert.equal(digest(policy),config.policy)
  assert.equal(digest(config),book.key)
  assert.equal(digest(control),config.controls)
  assert.deepEqual(input.tasks.map(label),book.games.map(label))
  const key=tag+digest([input.hash,book])
  return {input,book,policy,key,control}
}
if(workerData?.startsWith?.(tag)){
  const {input,book,policy,key}=prepare(true)
  assert.equal(key,workerData)
  const M=runtime()
  installKnownForts(M)
  await batch(new URL(import.meta.url),workerData,null,task=>{
    const proof=input.load(task),expected=book.games[task.i]
    const a=playRules(proof,0),b=playRules(proof,0,shared(policy))
    assert.equal(a.combat,b.combat)
    assert.equal(a.terrain,b.terrain)
    assert.equal(a.hash,expected.baseHash)
    assert.equal(b.hash,expected.candidateHash)
    assert.equal(a.win,expected.base)
    assert.equal(b.win,expected.candidate)
    assert.notEqual(a.win,b.win)
    const first=b.menus.find(m=>m.choice)
    assert.equal(b.menus.indexOf(first),expected.at)
    return {gain:b.win,first:first.kind,actions:a.trace.length+b.trace.length}
  })
}
if(isMainThread&&import.meta.main){
  const {input,book,key,control}=prepare(false)
  const {values}=parseArgs({options:{threads:{type:'string',default:'10'}}})
  const tasks=input.tasks.filter(t=>book.games[t.i].base!==book.games[t.i].candidate)
    .sort((a,b)=>control.games[b.i].actions-control.games[a.i].actions)
  const results=await batch(new URL(import.meta.url),key,tasks,null,Number(values.threads))
  const tally=g=>Object.fromEntries(Object.entries(Object.groupBy(
    results.filter(t=>t.gain===g),t=>t.first)).map(([k,a])=>[k,a.length]))
  assert.equal(results.filter(t=>t.gain).length,book.gained)
  assert.equal(results.filter(t=>!t.gain).length,book.lost)
  console.log({pairs:results.length,actions:results.reduce((n,t)=>n+t.actions,0),
    firstGain:tally(true),firstLoss:tally(false)})
}
