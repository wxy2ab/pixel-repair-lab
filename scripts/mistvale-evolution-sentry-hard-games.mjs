import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {parseArgs} from 'node:util'
import {read,digest} from './mistvale-v13-auto-jobs.mjs'
import {root,version,packed,compress} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {installRankCache} from './mistvale-evolution-rank-cache.mjs'
import {hard} from './mistvale-evolution-duty-hard.mjs'
import {load} from './mistvale-evolution-bastion-garrison.mjs'
import {match,check} from './mistvale-evolution-rendezvous-play.mjs'
import {frozen} from './mistvale-evolution-maneuver-intent-fit.mjs'
import {outcome} from './mistvale-evolution-lineup-games.mjs'
import {traceHash} from './mistvale-evolution-rescue.mjs'
import {previous,different} from './mistvale-evolution-beacon-hard-continuity.mjs'
import {command,styles} from './mistvale-evolution-sentry-hard-policy.mjs'
export {previous}
export const home=join(root,'training/mistvale/evolution/sentry-hard')
const base=join(root,'training/mistvale/evolution/beacon-hard')
const revision=version([import.meta.url,'mistvale-v138-ffa.mjs',...['beacon-hard-continuity','beacon-hard-arsenal',
  'beacon-hard-policy','circuit-relief-origin','rally-field-origin','rally-field-policy','rally-field-shift-policy',
  'sentry-hard-policy','maneuver-policy','maneuver-stage','maneuver-intent-fit','runtime','rendezvous-play',
  'known-forts','rank-cache','duty-hard','lineup-games'].map(t=>'mistvale-evolution-'+t+'.mjs')])
function stored(id,name,key,arm){
  const dir=join(base,name,key)
  const summary=read(join(dir,'summary.json')),plan=read(join(dir,'plan.json'))
  const rows=read(join(dir,'rows.json'))
  assert.equal(digest(plan),key)
  assert.equal(digest(rows),summary.hash)
  const r=rows.find(t=>t.id===id&&(!arm||arm===t.arm))
  const {controller,blocks}=arm?r:plan.targets.find(t=>t.id===id)
  const {link,data,log}=packed(join(dir,arm??'',id+'.json.gz'))
  assert.equal(link,digest([r.key,data,log]))
  assert.equal(link,r.link)
  return {controller:{controller,blocks},link,data}
}
export function parents(){
  const prior=load(previous)
  assert.equal(prior.remaining.length,13)
  const jobs=hard().rows.filter(t=>prior.remaining.includes(t.id))
  let ledger=prior
  while(!ledger.attempts.some(t=>t.id==='1-125'&&t.mode==='maneuver-fixed-volley'))ledger=load(ledger.previous)
  const r=ledger.attempts.find(t=>t.id==='1-125'&&t.mode==='maneuver-fixed-volley')
  const {link,data,log}=packed(join(root,r.file))
  assert.equal(link,r.link);assert.equal(link,digest([r.key,data,log]))
  const start=data.trace.slice(0,log[0].cut).findLast(t=>t[0]===r.seat)[1]
  const selected={
    '1-125':{link,data,controller:{controller:{kind:'ordinary',script:{kind:'fixed',mode:'volley',start,stop:start+4}},
      blocks:[{start:19,span:40,carry:true}]}},
    '1-74':stored('1-74','continuity','c1bee930b2b98d5c0edf8bfbc2cb1ff49daceb15a6f314a70fe5e20684755bb3'),
    '2-52':stored('2-52','carry','61ca8ee9bb96854223f23ad227eb87c4a589646f8728216e04d4b4e1083cc8f9','carry-sale'),
    '8-92':stored('8-92','pulse','b4a7669daab2253cab874a608855bcfa9e61d806b188fea2781a21847adfeb40','steady')
  }
  for(const [id,src]of Object.entries(selected)){
    src.job=jobs.find(j=>j.id===id)
    assert.ok(src.job)
    assert.equal(traceHash(src.data.trace),src.data.hash)
    assert.equal(src.data.terrain,src.job.base.terrain)
    assert.equal(src.data.combat,src.job.base.combat)
    src.actual=outcome(src.data,src.job.proof.row.seat)
  }
  return selected
}
export function design(roots,choices,driver){
  const targets=choices.map(({id,start,arm,spec})=>{
    const src=roots[id],{job,controller,data}=src
    const n=data.trace.findIndex(t=>t[0]===job.proof.row.seat&&t[1]===start)
    assert.ok(n>0)
    return {id,start,arm,spec,controller,parent:src.link,prefix:{n,hash:digest(data.trace.slice(0,n))}}
  })
  const plan={revision,previous,driver,fit:frozen().seal.key,targets}
  const key=digest(plan),dir=join(home,key)
  const all=targets.map(task=>({task,job:roots[task.id].job,key:digest([key,task]),
    file:join(dir,task.arm,task.id+'.json.gz')}))
  assert.equal(new Set(all.map(t=>t.file)).size,all.length)
  return {plan,key,dir,all,roots}
}
export function inspect(db,t){
  const {task,key,file,job}=t,{data,link,log}=packed(file)
  assert.equal(link,digest([key,data,log]))
  const {prefix}=task,parent=db.roots[task.id]
  assert.equal(digest(data.trace.slice(0,prefix.n)),prefix.hash)
  assert.equal(data.trace[prefix.n][1],task.start)
  assert.deepEqual(log,data.events.filter(t=>t.stage==='sentry').map(({offset,...e})=>e))
  const actual=outcome(data,job.proof.row.seat)
  assert.deepEqual(check(job,data),actual.result)
  const split=different(parent.data.trace,data.trace)
  if(split)assert.ok(split.offset>=prefix.n)
  const counts=Object.fromEntries([...Map.groupBy(log,t=>t.reason)].map(([k,v])=>[k,v.length]))
  const mix=Object.fromEntries([...Map.groupBy(log.filter(t=>t.action.kind==='recruit'),t=>t.action.type)].map(([k,v])=>[k,v.length]))
  return {...task,link,key,actual,baseline:parent.actual,split,counts,mix,
    survivors:data.result.survivors,hp:data.result.hp,leaders:data.result.lordHP,outAt:data.result.outAt}
}
export function experiment(db,play,{verify=false,repeat=false}={}){
  assert.doesNotMatch([process.env.NODE_OPTIONS,...process.execArgv].join(' '),/mistvale-v13-fast/)
  const {all,dir,key,plan}=db,locked=verify||repeat||existsSync(join(dir,'summary.json'))
  write(dir,'plan',plan,locked)
  const M=runtime(),model=frozen().model.x
  const undo=installKnownForts(M),release=installRankCache(M)
  const attempt=(M,t)=>{
    const {controller,start,spec}=t.task,log=[]
    const data=match(M,t.job.proof,ctx=>play(M,ctx,model,{controller,start,spec},log))
    return {data,log,link:digest([t.key,data,log])}
  }
  console.log(JSON.stringify({dir,n:all.length}))
  const rows=[]
  try{
    for(const t of all){
      if(!existsSync(t.file)){assert.ok(!locked);compress(t.file,attempt(M,t))}
      const row=inspect(db,t)
      rows.push(row)
      if(!verify)console.log(row.id,row.arm,row.actual.survived,row.actual.rank,row.split?.offset,row.survivors.join('/'))
    }
  }finally{release.uninstall();undo()}
  const wins=all.filter((_,i)=>rows[i].actual.result.win)
  const proof=t=>'proof-'+t.task.arm+'-'+t.task.id
  for(const t of wins){
    const {link}=packed(t.file)
    if(repeat||!existsSync(join(dir,proof(t)+'.json'))){
      assert.ok(repeat||!locked)
      const ref=runtime(),restore=installKnownForts(ref)
      try{assert.equal(attempt(ref,t).link,link)}finally{restore()}
      write(dir,proof(t),{key:t.key,link},locked)
    }
    assert.deepEqual(read(join(dir,proof(t)+'.json')),{key:t.key,link})
  }
  const summary={key,hash:digest(rows),n:rows.length,changed:rows.filter(t=>t.split).length,
    unique:new Set(rows.map(t=>t.actual.result.hash)).size,wins:rows.filter(t=>t.actual.result.win).map(t=>[t.id,t.arm,t.link])}
  write(dir,'rows',rows,locked)
  write(dir,'summary',summary,locked)
  console.log(JSON.stringify(summary))
  return {db,all,rows,summary}
}
export function run(options={}){
  const roots=parents()
  const attempts=[['1-125',21,'mass'],['1-74',21,'wing'],['8-92',22,'salvo'],['2-52',18,'salvo'],
    ['1-125',25,'mixed'],['1-74',22,'mixed'],['2-52',21,'mass'],['8-92',24,'mixed'],
    ['1-125',28,'wing'],['1-74',19,'mass'],['2-52',24,'mixed'],['8-92',26,'wing']]
  return experiment(design(roots,attempts.map(([id,start,arm])=>({id,start,arm,spec:styles[arm]})),revision),command,options)
}
if(import.meta.main)run(parseArgs({options:{verify:{type:'boolean'},repeat:{type:'boolean'}}}).values)
