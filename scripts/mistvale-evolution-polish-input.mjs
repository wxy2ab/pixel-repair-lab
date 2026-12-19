// First wins only. Keep the original hard-bank jobs and the actual winning
// command hashes independent from all later attempts to refine the policy.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {read,digest} from './mistvale-v13-auto-jobs.mjs'
import {packed,version} from './mistvale-evolution-jobs.mjs'
import {traceHash} from './mistvale-evolution-rescue.mjs'
import {hardBank} from './mistvale-evolution-reactive-hard.mjs'
import {label,location} from './mistvale-evolution-reactive-source.mjs'
import {inspectGame} from './mistvale-evolution-reactive-league.mjs'
import {campaignInput} from './mistvale-evolution-campaign-input.mjs'
import {campaign,matchesPath} from './mistvale-evolution-campaign-policy.mjs'
import {core,home} from './mistvale-evolution-campaign-trials.mjs'

const ids=['4-36','4-21','4-83','4-72','5-107','5-70']
const league=join(location,'league'),dir=join(home,'evolution')
const first='541465834d1b4b8574011d02c1a2721bc0bc66bec33da0fc06595e465ccbecf6'
const second='377d02c5ee3e879b2a5baac99e4abc02f1979883fec3d8996f931fc9a9c226fa'

function snapshots(bank,{source,shared}){
  // campaignInput checks the original league implementation, roster and
  // configuration. Bind its residual jobs to the campaign trial namespace.
  const residual=campaignInput({worker:true}),book=read(join(league,'until-8.json'))
  assert.equal(digest(book),first)
  assert.equal(book.key,digest(read(join(league,'config.json'))))
  assert.deepEqual(book.games.map(g=>g.id),bank.tasks.map(label))
  const cfg=read(join(dir,'config.json'))
  assert.equal(cfg.key,digest([residual.hash,source,shared]))
  assert.deepEqual(cfg.tasks,residual.tasks)
  assert.equal(cfg.source,version(['start','variants','evolve','search'].map(n=>'mistvale-evolution-campaign-'+n+'.mjs')))
  let parent=digest(cfg),round
  for(let step=1;step<=9;step++){
    const plan=read(join(dir,'plan-'+step+'.json'))
    round=read(join(dir,'round-'+step+'.json'))
    assert.equal(plan.parent,parent)
    assert.equal(plan.step,step)
    assert.equal(round.step,step)
    assert.equal(round.plan,digest(plan))
    parent=digest(round)
  }
  assert.equal(parent,second)
  assert.deepEqual(round.games.map(g=>g.id),cfg.tasks.map(label))
  assert.deepEqual(book.solved.toSorted(),ids.slice(0,3).toSorted())
  assert.deepEqual(round.solved.toSorted(),ids.slice(3).toSorted())
  return {book,round,key:cfg.key}
}

function original(task,row,entry,history,book,shared){
  const k=history.length,genome=[1,1,1,1],prev=history.at(-2)?.link??book.key
  assert.deepEqual(entry.genome,genome)
  const {data,hash}=packed(join(league,'games',label(task),k+'.json.gz'))
  assert.equal(hash,digest([book.key,{task,k,genome,prev},data]))
  assert.deepEqual(data.genome,genome)
  assert.deepEqual({...inspectGame(row,history.slice(0,-1),data),link:hash},entry)
  const program={base:'forcePlan'},choose=campaign(shared,program)
  for(const {kind,plans,choice} of data.menus)assert.equal(choose(kind,plans),choice)
  return program
}

function evolved(task,row,entry,key){
  const {program}=entry,job={task,program}
  const {data,hash}=packed(join(home,'games',label(task),digest([key,job])+'.json.gz'))
  assert.equal(hash,digest([key,job,data]))
  assert.equal(hash,entry.link)
  assert.ok(data.win&&data.result.winner===row.seat)
  assert.equal(data.terrain,row.terrain)
  assert.equal(traceHash(data.trace),data.hash)
  assert.equal(data.hash,entry.hash)
  assert.equal(digest(data.events),entry.signature)
  assert.ok(matchesPath(program,data.events))
  return structuredClone(program)
}

export function polishInput({worker=false}={}){
  const bank=hardBank({worker}),runtime=core()
  const {book,round,key}=snapshots(bank,runtime)
  const selected=ids.map(id=>bank.tasks.find(t=>label(t)===id))
  assert.deepEqual(selected.map(label),ids)
  const tasks=structuredClone(selected)
  const hash=digest({input:bank.hash,archives:[first,second],key,tasks})
  function load({stage,i,origin}){
    const id=label({stage,i}),index=ids.indexOf(id),task=selected[index]
    assert.ok(task&&task.stage===stage&&task.i===i&&task.origin===origin,'Outside first-win panel')
    const {row,pool}=bank.load(task)
    const {history}=(index<3?book:round).games.find(t=>t.id===id)
    const entry=history.at(-1)
    assert.ok(entry.win&&history.slice(0,-1).every(t=>!t.win))
    const program=index<3?original(task,row,entry,history,book,runtime.shared):evolved(task,row,entry,key)
    return {row,pool,program,hash:entry.hash}
  }
  return {tasks,hash,load}
}
