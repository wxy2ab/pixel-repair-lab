// Retrospective search only. Do not put these replay outcomes into search/
// or model fitting. The best plan uses future outcomes and is not a policy.
// node --import ./scripts/mistvale-v13-fast.mjs scripts/refine-mistvale-v136.mjs 1 8 6 --write
// node --import ./scripts/mistvale-v13-fast.mjs scripts/refine-mistvale-v136.mjs 2 8 6 --write
// node scripts/refine-mistvale-v136.mjs 2 --summary --verify
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {workerData} from 'node:worker_threads'
import {optimize,utility} from './search-mistvale-v136.mjs'
import {path,read,json,lines,schedule,reference,digest,timeout,write} from './arena-mistvale-v136.mjs'
import {verifyGames} from './audit-mistvale-v135.mjs'
import {batch,output,src,sha} from './mistvale-parallel.mjs'

const file=new URL(import.meta.url)
const key=pass=>'refine/replay-'+pass
const worker=workerData?.startsWith('refine136/')
const code=()=>sha([src(file),digest('column'),...['search-mistvale-v136','mistvale-v136-forks']
  .map(k=>src(new URL('./'+k+'.mjs',file)))].join('\n'))
const short=({winner,reason,rounds,hp,lordHP,outAt})=>({winner,reason,rounds,hp,lordHP,outAt})
const win=t=>t.best.winner===t.seat
const count=(data,f)=>data.filter(f).length
const arms=[['column','fund','drill','ward','burst','flank'],['storm','raid','column','flank','drill','fund']]

export function sources(){
  const audit=json('../q-v135/audit'),jobs=schedule('replay'),files={}
  function load(k,id=k){
    const hash=sha(src(path(k+'.jsonl')))
    assert.equal(hash,json(k).sha,k)
    assert.equal(hash,audit.files[id],k)
    files[k]=hash
    const data=read(k)
    verifyGames(data,jobs)
    return data
  }
  const original=reference('replay')
  assert.equal(original,'../q-v135/replay/final')
  assert.equal(json(original).rival,'v131')
  assert.equal(json(original).digest,audit.digest)
  const base=load(original,'replay/final')
  const old=load('../q-v134/ember/replay'),first=load('../q-v133/head/final')
  assert.equal(base.length,324)
  const games=[]
  for(const [index,t] of base.entries()){
    for(const early of [old[index],first[index]])for(const k of ['openingHash','terrainHash'])
      assert.equal(early[k],t[k])
    if(!timeout(t))continue
    const group=!timeout(old[index])?'newIn135':timeout(first[index])?'persistent':'added'
    games.push({index,t,group})
  }
  assert.equal(games.length,121)
  assert.equal(count(games,x=>x.group==='newIn135'),18)
  return {files,games}
}

// Rebuild each pass's incumbent from its ordered branches. Only one edit
// can survive a pass, even if several candidates improved the running best.
export function checkRecord(record,base,prior,pass,tries){
  const t=record
  for(const k of ['i','seat','config'])assert.deepEqual(t[k],base[k])
  assert.equal(t.initialHash,base.actionsSHA256)
  assert.deepEqual(t.initial,short(base.result))
  assert.equal(t.baseline,utility(base.result,t.seat))
  const history=prior?.attempts??[]
  assert.deepEqual(t.attempts.slice(0,history.length),history)
  const now=t.attempts.slice(history.length)
  assert.ok(now.length<=tries)
  const parent=prior?.hash??t.initialHash,parentScore=prior?.score??t.baseline
  let hash=parent,score=parentScore,best=prior?.best??t.initial,plan=prior?.plan??[]
  let order=-1
  for(const a of now){
    assert.equal(a.pass,pass)
    assert.equal(a.parent,parent)
    assert.equal(a.parentScore,parentScore)
    const i=arms[pass-1].indexOf(a.arm)
    assert.ok(i>order)
    order=i
    assert.equal(a.start,a.x.round)
    assert.ok(Number.isInteger(a.start)&&a.start>=5)
    assert.ok(Number.isInteger(a.length)&&a.length>=1&&a.length<=a.x.left+1)
    assert.ok(Object.values(a.x).every(Number.isFinite))
    assert.equal(a.x.sides,t.config.sides)
    assert.match(a.hash,/^[a-f0-9]{64}$/)
    if(a.delta){
      assert.notEqual(a.hash,parent)
      assert.ok(Number.isInteger(a.delta.at)&&a.delta.at>=0)
      // The archived command digest preserves JSON field order.
      assert.notEqual(JSON.stringify(a.delta.before),JSON.stringify(a.delta.after))
      for(const cmd of [a.delta.before,a.delta.after])if(cmd){
        assert.equal(cmd[0],t.seat)
        assert.ok(cmd[1]>=a.start)
        assert.equal(typeof cmd[2].kind,'string')
      }
    }else{
      assert.equal(a.hash,parent)
      assert.deepEqual(a.result,prior?.best??t.initial)
      assert.equal(a.score,parentScore)
    }
    const r=a.result,n=t.config.sides
    for(const xs of [r.hp,r.lordHP,r.outAt])assert.equal(xs.length,n)
    assert.equal(r.winner===null,r.reason==='timeout')
    if(r.winner!==null){
      assert.equal(r.reason,'expedition')
      assert.deepEqual(r.outAt.flatMap((x,j)=>x===null?[j]:[]),[r.winner])
    }
    // The stored short outcome omits city progress. It can contribute
    // either zero or two hundredths of a point to a surviving timeout.
    const ready=t.config.mode==='city'?[true,false]:[true]
    assert.ok(ready.some(complete=>a.score===utility({...r,city:r.hp.map(()=>({complete}))},t.seat)))
    assert.equal(a.accepted,a.score>score)
    if(a.accepted){
      score=a.score
      best=r
      hash=a.hash
      plan=[...(prior?.plan??[]),{start:a.start,length:a.length,arm:a.arm}]
    }
  }
  assert.deepEqual(t.plan,plan)
  assert.deepEqual(t.best,best)
  assert.equal(t.hash,hash)
  assert.equal(t.score,score)
  if(prior&&win(prior))assert.ok(win(t))
}

function summarize(records,source,previous,pass,tries,hash){
  assert.equal(records.length,source.games.length)
  for(const [j,t] of records.entries()){
    const {index,group,t:base}=source.games[j]
    assert.equal(t.replayIndex,index)
    assert.equal(t.group,group)
    assert.equal(t.diagnostic,true)
    checkRecord(t,base,previous?.[j],pass,tries)
  }
  function stats(subset){
    const trials=subset.flatMap(t=>t.attempts),now=trials.filter(a=>a.pass===pass)
    const improved=count(subset,t=>t.score>t.baseline)
    const wins=count(subset,win),timeouts=count(subset,t=>t.best.reason==='timeout')
    const before=count(subset,t=>t.attempts.some(a=>a.pass<pass&&a.result.winner===t.seat))
    return {games:subset.length,maps:new Set(subset.map(t=>t.config.seed)).size,
      attempts:trials.length,diverged:count(trials,t=>t.delta),attemptsThisPass:now.length,
      improved,improvedThisPass:count(subset,t=>t.attempts.some(a=>a.pass===pass&&a.accepted)),
      before,wins,rescued:wins,newWins:wins-before,timeouts,losses:subset.length-wins-timeouts}
  }
  const groups={}
  const flags={
    old:t=>t.group!=='newIn135',persistent:t=>t.group==='persistent',added:t=>t.group==='added',
    newIn135:t=>t.group==='newIn135',eliminated:t=>t.initial.outAt[t.seat]!==null,
    playing:t=>t.initial.outAt[t.seat]===null,
    leading:t=>t.initial.hp[t.seat]===Math.max(...t.initial.hp),
    dominant:t=>2*t.initial.hp[t.seat]>t.initial.hp.reduce((a,b)=>a+b,0),
    duel:t=>t.config.sides===2,three:t=>t.config.sides===3,four:t=>t.config.sides===4,
    fog:t=>t.config.fog==='all',one:t=>t.config.townLimits?.actions===1,
    city:t=>t.config.mode==='city',eliminate:t=>t.config.victory==='eliminate',
    tide4:t=>t.config.sides===4&&t.config.races[t.seat]===4,dusk2:t=>t.config.sides===2&&t.config.races[t.seat]===1
  }
  for(const [name,f] of Object.entries(flags))groups[name]=stats(records.filter(f))
  const byArm={}
  for(const arm of arms[pass-1]){
    const subset=records.filter(t=>t.attempts.some(a=>a.pass===pass&&a.arm===arm))
    const selected=t=>t.plan.length&&t.plan.at(-1).arm===arm&&t.attempts.some(a=>a.pass===pass&&a.accepted)
    byArm[arm]={tried:subset.length,selected:count(subset,selected),selectedWins:count(subset,t=>selected(t)&&win(t))}
  }
  return {diagnostic:true,training:false,source:source.files,digest:hash,pass,tries,rival:'v131',
    parent:previous?sha(lines(previous)):null,sha:sha(lines(records)),timeoutsBefore:121,
    ...stats(records),groups,byArm}
}

function task({index,t,group,prior},pass,tries){
  // Use the original 324-game index for the second-pass pivot, regardless
  // of worker count or branch outcome. Keep all 121 cases in both passes.
  return {...optimize(t,prior,pass,tries,index,'v131'),replayIndex:index,group,diagnostic:true}
}

async function main(){
  const summary=process.argv.includes('--summary')
  const args=worker?workerData.split('/').slice(1):process.argv.slice(2).filter(a=>!a.startsWith('--'))
  const pass=Number(args[0]??(summary&&existsSync(path(key(2)+'.json'))?2:1))
  const n=Number(args[1]??4),tries=Number(args[2]??(summary?json(key(pass)).tries:6))
  assert.ok([1,2].includes(pass)&&Number.isInteger(tries)&&tries>=1&&tries<=6)
  const hash=code()
  const launch=tasks=>batch(file,['refine136',pass,n,tries,hash].join('/'),tasks,job=>task(job,pass,tries),n)
  if(worker)return launch([])
  if(summary)assert.equal(process.argv.at(-1),'--verify')
  const source=sources()
  function verify(round,previous){
    const k=key(round),records=read(k),meta=json(k)
    assert.ok(Number.isInteger(meta.tries)&&meta.tries>=1&&meta.tries<=6)
    const text=lines(records)
    assert.equal(sha(src(path(k+'.jsonl'))),sha(text))
    assert.deepEqual(meta,summarize(records,source,previous,round,meta.tries,hash))
    return records
  }
  const previous=pass===2?verify(1,null):null
  const records=summary?verify(pass,previous):await launch(source.games.map((g,i)=>({...g,prior:previous?.[i]})))
  const result=summarize(records,source,previous,pass,tries,hash)
  output(path(key(pass)+'.jsonl'),lines(records))
  write(key(pass),result)
  console.log('Diagnostic replay',pass,result.games,result.attemptsThisPass,result.wins,result.timeouts,result.losses)
}
if(import.meta.main||worker)await main()
