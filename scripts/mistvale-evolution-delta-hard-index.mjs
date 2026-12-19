// Append every execution to the sealed Bay training seat, including
// attempts that lose or replay a previously witnessed command sequence.
import assert from 'node:assert/strict'
import {join,relative} from 'node:path'
import {existsSync} from 'node:fs'
import {get} from './mistvale-evolution-pivot-source.mjs'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {root,packed,version} from './mistvale-evolution-jobs.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {table} from './mistvale-evolution-toll-archive.mjs'
import {improved} from './mistvale-evolution-harbor-rerank.mjs'
import {home,id,origin,prior,file,arms} from './mistvale-evolution-delta-hard-games.mjs'
import {book as reply,arms as follow} from './mistvale-evolution-delta-hard-extra.mjs'

const revision=version([import.meta.url,...['delta-hard-games','delta-hard-extra','delta-hard-policy','delta-hard-reply',
  'bay-archive','harbor-rerank','fork-play','toll-archive'].map(k=>'mistvale-evolution-'+k+'.mjs')])
export function panels(pass=follow.length){
  assert.ok(Number.isInteger(pass)&&pass>0&&pass<=follow.length)
  const b=reply(pass),aDir=join(home,b.plan.previous)
  const a={dir:aDir,key:b.plan.previous,plan:get(aDir,'plan'),rows:get(join(aDir,'through-3'),'rows'),
    summary:get(join(aDir,'through-3'),'summary')}
  assert.deepEqual([a.key,a.summary.key,a.summary.hash,b.plan.source],
    [digest(a.plan),a.key,digest(a.rows),digest(a.summary)])
  assert.deepEqual(a.rows.map(t=>t.j),arms.flatMap(arm=>a.plan.inputs.map(t=>({...t,arm}))))
  assert.deepEqual([b.plan.maps,b.plan.inputs,b.plan.weights,b.plan.domain],[a.plan.maps,a.plan.inputs,a.plan.weights,a.plan.domain])
  return [a,b]
}
function setup(pass){
  const source=origin(),studies=panels(pass)
  assert.equal(studies[0].plan.origin,digest(source.summary))
  assert.deepEqual(studies[0].plan.inputs.map(id),source.pending)
  const plan={revision,prior,previous:digest(source.summary),split:'search',domain:studies[0].plan.domain,
    weights:studies[0].plan.weights,studies:studies.map(g=>[g.key,digest(g.summary)])}
  const key=digest(plan),dir=join(home,'archive',key)
  return {source,studies,plan,key,dir}
}
export function read(db,t){
  const {j,link,result}=t,map=db.plan.maps.find(m=>m.i===j.i),path=file(db.dir,j)
  const stored=packed(path),{request,one,receipt}=stored
  assert.equal(request,digest([db.key,map,j]))
  assert.equal(stored.link,link)
  assert.equal(link,digest([request,one,receipt]))
  assert.deepEqual([one.data.terrain,one.data.combat],[map.terrain,j.combat])
  assert.deepEqual(terminal(one.data,j.seat),result)
  assert.equal(one.data.repairs.filter(t=>t.seat===j.seat).length,t.repairs)
  if(result.win)assert.deepEqual(get(db.dir,'proof-'+[j.i,j.seat,j.arm].join('-')),
    {key:db.key,request,link,hash:result.hash})
  return {map,one,receipt,path:relative(root,path).replaceAll('\\','/')}
}
function history(t){
  const past=[]
  for(const [name,score] of Object.entries(t.results))past.push({name,score})
  for(const {j,result:score} of t.more)past.push({name:j.family+'-'+j.round,score})
  for(const {j,result:score} of t.attempts)past.push({name:j.q.policy+'-'+j.mode,score})
  return past
}
export function extend(t,old,extra){
  assert.equal(t.wins.length,0)
  const scores=new Map(),unique=new Map()
  function insert(score){
    if(scores.has(score.hash))assert.deepEqual(scores.get(score.hash),score)
    else scores.set(score.hash,score)
  }
  for(const v of old)insert(v.score)
  assert.deepEqual([t.distinct,t.attempts],[scores.size,old.length])
  for(const v of extra){
    const {score,name,link}=v
    insert(score)
    if(!score.win)continue
    assert.ok(!score.timeout)
    if(!unique.has(score.hash))unique.set(score.hash,{score,sources:[]})
    unique.get(score.hash).sources.push({stage:'delta-hard',name,link})
  }
  const wins=[...unique.values()].sort((a,b)=>a.score.rounds-b.score.rounds||a.score.losses-b.score.losses)
  const fastest=wins[0]?.score.hash??null
  const safest=wins.slice().sort((a,b)=>a.score.losses-b.score.losses||a.score.rounds-b.score.rounds)[0]?.score.hash??null
  const front=wins.filter(v=>!wins.some(w=>improved(v.score,w.score))).map(v=>v.score.hash)
  return {...t,wins,attempts:t.attempts+extra.length,distinct:scores.size,fastest,safest,front}
}
const count=(ts,f)=>ts.filter(f).length
export function study(ts){
  return {n:ts.length,wins:count(ts,t=>t.score.win),solved:[...new Set(ts.filter(t=>t.score.win).map(id))],
    distinct:new Set(ts.map(t=>id(t)+'/'+t.score.hash)).size,
    novel:count(ts,t=>!t.repeated.length),quoted:count(ts,t=>t.quoted),launch:count(ts,t=>t.launch!==null),
    attrition:count(ts,t=>t.attrition),weak:count(ts,t=>t.weak),lure:count(ts,t=>t.lure),
    repairs:ts.reduce((s,t)=>s+t.repairs,0),timeout:count(ts,t=>t.score.timeout)}
}
function stats(rows,trials){
  const maps=[...Map.groupBy(rows,t=>t.i).values()]
  const group=f=>Object.fromEntries([...Map.groupBy(trials,f)].map(([k,v])=>[k,study(v)]))
  return {n:rows.length,maps:maps.length,solved:count(rows,t=>t.wins.length),
    allSeats:count(maps,g=>g.every(t=>t.wins.length)),noSeat:count(maps,g=>g.every(t=>!t.wins.length)),
    uniqueWins:rows.reduce((n,t)=>n+t.wins.length,0),several:count(rows,t=>t.wins.length>1),
    tradeoffs:count(rows,t=>t.fastest!==t.safest),all:study(trials),arms:group(t=>t.name),players:group(t=>t.players)}
}
export function book(pass=follow.length){
  const g=setup(pass),{key,dir,plan}=g
  const [summary,rows,pending,trials]=['summary','rows','pending','trials'].map(k=>get(dir,k))
  assert.deepEqual(get(dir,'plan'),plan)
  assert.deepEqual([summary.key,summary.hash,summary.pending,summary.trials],[key,digest(rows),digest(pending),digest(trials)])
  assert.deepEqual(pending,rows.filter(t=>!t.wins.length).map(id))
  assert.deepEqual(summary,{...summary,...stats(rows,trials)})
  return {...g,rows,pending,trials,summary}
}
export function run(pass=follow.length,verify=false){
  const {source,studies,key,dir,plan}=setup(pass),trials=[],attempts=new Map()
  const closed=verify||existsSync(join(dir,'summary.json'))
  const records=[['batch','map','seat','players','name','won','timeout','rounds','losses','launch','attrition',
    'affordable_shot','decoy','repairs','same_as','trace','link','file']]
  for(const k of source.pending){
    const original=source.previous.find(t=>id(t)===k)
    const prior=history(original)
    attempts.set(k,{prior,extra:[]})
  }
  for(const db of studies)for(const t of db.rows){
    const {j:{index,i,seat,players,arm:name},link,result:score,repairs}=t
    const {map,one,path}=read(db,t),obs=one.observations.map(e=>e.value)
    const picks=obs.filter(e=>e.stage==='decision'),aim=obs.filter(e=>e.stage==='quote'&&e.ready)
    const launch=obs.find(e=>e.stage==='quote'&&e.ready||e.stage==='decision'&&e.go)?.round??null
    const {prior,extra}=attempts.get(id(t.j))
    const repeated=[...prior,...extra].filter(e=>e.score.hash===score.hash).map(e=>e.name)
    const v={index,i,seat,players,terrain:map.terrain,name,link,score,repairs,path,source:db.key,repeated,launch,
      quoted:aim.length>0,lure:obs.some(e=>e.reason==='decoy'),weak:picks.some(e=>e.why==='wounded'),
      attrition:picks.some(e=>e.ranked.some(r=>r.suffered>0))||aim.length>0}
    extra.push(v)
    trials.push(v)
    records.push([index,i,seat,players,name,+score.win,+score.timeout,score.rounds,score.losses,launch,+v.attrition,
      +v.quoted,+v.lure,repairs,repeated.join('|'),score.hash,link,path])
  }
  const rows=source.rows.map(t=>{
    const r=attempts.get(id(t))
    if(!r)return t
    assert.deepEqual(r.extra.map(v=>v.name),[...arms,...follow.slice(0,pass)])
    assert.ok(r.extra.every(v=>v.terrain===t.terrain&&v.players===t.players&&v.index===t.index))
    return extend(t,r.prior,r.extra)
  })
  const pending=rows.filter(r=>!r.wins.length).map(id)
  const csv=[['batch','map','seat','players','stage','name','rounds','losses','fastest','safest','pareto','hash','link']]
  const seats=[['batch','map','seat','players','attempts','distinct','wins','fastest','safest']]
  for(const t of rows){
    const prefix=[t.index,t.i,t.seat,t.players]
    seats.push([...prefix,t.attempts,t.distinct,t.wins.length,t.fastest??'',t.safest??''])
    for(const {score,sources} of t.wins)for(const {stage,name,link} of sources){
      const {rounds,losses,hash}=score
      csv.push([...prefix,stage,name,rounds,losses,+(t.fastest===hash),+(t.safest===hash),+t.front.includes(hash),hash,link])
    }
  }
  write(dir,'plan',plan,closed)
  const summary={key,hash:digest(rows),pending:digest(pending),trials:digest(trials),...stats(rows,trials),
    records:csv.length-1,executionCsv:table(dir,'wins',csv,closed),seatCsv:table(dir,'seats',seats,closed),
    attemptsCsv:table(dir,'attempts',records,closed)}
  assert.equal(summary.solved,source.summary.solved+summary.all.solved.length)
  assert.equal(summary.records,source.summary.records+summary.all.wins)
  for(const [name,value] of Object.entries({rows,pending,trials,summary}))write(dir,name,value,closed)
  console.log(JSON.stringify({key,solved:summary.solved,all:summary.all,players:summary.players}))
  return {key,dir,rows,pending,trials,summary}
}
if(import.meta.main)run(follow.length,process.argv.includes('--verify'))
