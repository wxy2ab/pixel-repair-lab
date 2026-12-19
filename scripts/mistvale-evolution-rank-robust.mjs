// A repeatability check on selected training maps. Stream zero selects the
// programs and is never pooled with the new combat streams.
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {parseArgs} from 'node:util'
import {isMainThread,workerData} from 'node:worker_threads'
import {lock} from './train-mistvale-v13-auto.mjs'
import {digest,read} from './mistvale-v13-auto-jobs.mjs'
import {batch} from './mistvale-parallel.mjs'
import {version,packed,compress} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {core} from './mistvale-evolution-campaign-trials.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {installRankCache} from './mistvale-evolution-rank-cache.mjs'
import {study,simulate,describe} from './mistvale-evolution-relay-games.mjs'
import {dir,isolated} from './mistvale-evolution-rank-games.mjs'

const folder=join(dir,'robust'),tag='rank-robust/'
const source='9730089574473f9ff7f841acece0d3e50ad0b595b4ab016ba7f9980e116d52c3'
const confirmed='9176311f590388138b1374cdfff930249cbfb5cf88f90467f76f9e255999d58f'
const streams=[51,52,53,54],natural={base:'base'}
const label=t=>t.stage+'-'+t.i
const file=job=>join(folder,'games',label(job.task),digest(job)+'.json.gz')
const revision=()=>version([import.meta.url,...['relay-games','relay-policy','relay-tactics','rank-games',
  'rank-cache','known-forts'].map(n=>'mistvale-evolution-'+n+'.mjs'),'mistvale-v13-fast.mjs'])

// The stream-zero rank database is read-only. Even the raw traces of these
// jobs live exclusively under rank/robust/games.
if(workerData?.startsWith?.(tag)){
  const M=runtime(),{shared}=core()
  installKnownForts(M)
  installRankCache(M)
  await batch(new URL(import.meta.url),tag+revision(),null,({job,proof})=>{
    assert.ok(streams.includes(job.stream))
    assert.equal(digest(proof),job.input)
    const target=file(job)
    assert.ok(!existsSync(target))
    const data=simulate(shared,proof,job),link=digest([job,data])
    describe(job,proof,data,link)
    compress(target,{data,link})
    return link
  })
}

export function selectWinners(rows,certificates){
  const seen=new Set(),maps=[],games=[]
  for(const row of rows){
    const {id,stage,i,index,group,origin,players}=row,winners=[]
    assert.equal(label(row),id)
    for(const arm of ['ranked','random','guided']){
      assert.equal(row[arm].length,1)
      const g=row[arm][0]
      assert.equal(g.stream,0)
      assert.equal(label(g),id)
      assert.equal(g.players,players)
      if(!g.win||seen.has(g.link))continue
      seen.add(g.link)
      const {hash,link,rounds,losses,actions,program}=g
      games.push({stage,i,id,origin,arm,hash,link,rounds,losses,actions,program})
      winners.push({arm,...g})
    }
    if(!winners.length)continue
    assert.ok(winners.length<=2)
    // A complete tie retains the fixed ranked, random, guided order.
    winners.sort((a,b)=>a.rounds-b.rounds||a.losses-b.losses||a.actions-b.actions)
    const {seat,combat}=winners[0]
    assert.ok(winners.every(w=>w.seat===seat&&w.combat===combat))
    maps.push({id,group,index,origin,players,seat,combat,winners})
  }
  assert.deepEqual(games,certificates,'Unconfirmed selection')
  assert.equal(new Set(maps.map(m=>m.id)).size,maps.length)
  return maps
}

export function schedule(maps,databases){
  const jobs=[]
  for(const m of maps){
    const db=databases[m.group],task=db.tasks[m.index]
    assert.equal(label(task),m.id)
    assert.equal(task.origin,m.origin)
    const choices=[{role:'base',program:natural},...m.winners.map(({arm,link,program},i)=>
      ({role:i?'secondary':'primary',arm,link,program}))]
    for(const stream of streams)for(const {role,arm,link,program} of choices){
      const job=db.job(m.index,program,stream)
      assert.equal(job.stream,stream)
      jobs.push({group:m.group,index:m.index,id:m.id,role,arm,original:link,job})
    }
  }
  assert.equal(new Set(jobs.map(t=>digest(t.job))).size,jobs.length,'Repeated job')
  return jobs
}

function compare(pairs){
  const counts=f=>pairs.filter(f).length
  const gained=counts(([a,b])=>!a.win&&b.win),lost=counts(([a,b])=>a.win&&!b.win)
  const sharedWins=counts(([a,b])=>a.win&&b.win)
  return {pairs:pairs.length,baseWins:sharedWins+lost,wins:sharedWins+gained,gained,lost,
    net:gained-lost,sharedWins,neither:pairs.length-gained-lost-sharedWins,
    changed:counts(([a,b])=>a.hash!==b.hash),
    baseTimeouts:counts(([a])=>a.timeout),timeouts:counts(([,b])=>b.timeout)}
}

export function summarize(maps,games){
  const primary=[],secondary=[],boards=[]
  let cursor=0
  for(const m of maps){
    const pairs=[],extra=[]
    for(const stream of streams){
      const block=[]
      for(const [i,role] of ['base','primary','secondary'].slice(0,m.winners.length+1).entries()){
        const g=games[cursor++],winner=m.winners[i-1]
        assert.ok(g&&label(g)===m.id&&g.role===role&&g.stream===stream,'Unexpected paired job')
        assert.equal(g.seat,m.seat)
        assert.equal(g.players,m.players)
        assert.equal(g.combat,(m.combat+Math.imul(stream,0x9e3779b9))>>>0,'Wrong combat stream')
        assert.deepEqual(g.program,winner?.program??natural)
        assert.equal(g.original,winner?.link)
        assert.ok(!(g.win&&g.timeout))
        if(!i)assert.equal(g.edits,0)
        else if(g.hash===block[0].hash){
          for(const k of ['win','timeout','rounds','losses','actions'])assert.equal(g[k],block[0][k])
        }
        block.push(g)
      }
      pairs.push(block.slice(0,2))
      if(block[2])extra.push([block[0],block[2]])
    }
    primary.push(...pairs)
    secondary.push(...extra)
    boards.push({id:m.id,players:m.players,arm:m.winners[0].arm,primary:compare(pairs),
      ...(extra.length?{secondary:compare(extra)}:{})})
  }
  assert.equal(cursor,games.length,'Unexpected extra games')
  const count=f=>boards.filter(f).length
  const repeats=Array.from({length:5},(_,n)=>count(t=>t.primary.wins===n))
  const byPlayers=Object.fromEntries([...Map.groupBy(primary,([a])=>a.players)].map(([n,ps])=>[n,compare(ps)]))
  return {maps:maps.length,games:games.length,actions:games.reduce((sum,g)=>sum+g.actions,0),
    primary:compare(primary),secondary:compare(secondary),byPlayers,boards,repeats,
    improved:count(t=>t.primary.net>0),regressed:count(t=>t.primary.net<0),tied:count(t=>!t.primary.net)}
}

async function prepare(){
  const rank=read(join(dir,'summary.json')),checked=read(join(dir,'confirmed','summary.json'))
  assert.equal(digest(rank),source)
  assert.equal(digest(checked),confirmed)
  assert.equal(checked.source,source)
  for(const game of checked.games)
    assert.deepEqual(read(join(dir,'confirmed','games',game.link+'.json')),game)
  const maps=selectWinners(rank.rows,checked.games)
  assert.equal(maps.length,18)
  assert.equal(checked.games.length,20)
  assert.deepEqual(maps.filter(m=>m.winners.length===2).map(m=>m.id),['2-56','2-125'])
  const databases={},inputs={}
  for(const group of new Set(maps.map(m=>m.group))){
    const db=isolated(await study(group,{verify:true,threads:1}),{verify:true,threads:1})
    inputs[group]=db.key
    databases[group]=db
    for(const m of maps)if(m.group===group)for(const {arm,...winner} of m.winners){
      const {events,...actual}=db.load(db.job(m.index,winner.program))
      assert.deepEqual(actual,winner,'Changed winner on stream zero')
    }
  }
  const jobs=schedule(maps,databases)
  assert.equal(jobs.length,152)
  const plan={source,confirmed,version:revision(),inputs,streams,maps,jobs}
  return {plan,databases}
}

export async function robust({threads=4,verify=false}={}){
  assert.ok(isMainThread&&Number.isSafeInteger(threads)&&threads>=1&&threads<=4)
  const release=verify?()=>{}:lock(folder)
  try{
    const {plan,databases}=await prepare()
    const {maps,jobs}=plan,key=digest(plan)
    const locked=verify||existsSync(join(folder,'summary.json'))
    write(folder,'plan',plan,locked)
    const proof=t=>databases[t.group].proofs[t.index]
    const missing=jobs.filter(t=>!existsSync(file(t.job)))
    console.log(JSON.stringify({key,maps:maps.length,jobs:jobs.length,missing:missing.length}))
    if(missing.length){
      assert.ok(!locked,'Missing fresh-stream trajectory')
      const cost=new Map(maps.map(m=>[m.id,Math.max(...m.winners.map(g=>g.actions))]))
      const tasks=missing.sort((a,b)=>cost.get(b.id)-cost.get(a.id)).map(t=>({job:t.job,proof:proof(t)}))
      await batch(new URL(import.meta.url),tag+plan.version,tasks,null,threads)
    }
    const games=jobs.map(t=>{
      const {job,role,original}=t,{data,link}=packed(file(job))
      const {events,...g}=describe(job,proof(t),data,link)
      return {...g,role,original,job:digest(job),offers:events.length,votes:digest(events)}
    })
    const stats=summarize(maps,games)
    const method='Selected training maps only. Four paired combat streams per map. The primary uses the original shortest win, breaking ties by losses then actions. Secondary comparisons reuse two baseline maps and are reported separately. Repeats bins count primary wins from zero through four.'
    const summary={key,streams,method,stats,games}
    write(folder,'summary',summary,verify)
    const {boards,...totals}=stats
    console.log(JSON.stringify({verified:verify,hash:digest(summary),...totals}))
    return summary
  }finally{release()}
}
if(isMainThread&&import.meta.main){
  const {values:v}=parseArgs({options:{threads:{type:'string'},verify:{type:'boolean'}}})
  if(v.threads!==undefined)v.threads=Number(v.threads)
  await robust(v)
}
