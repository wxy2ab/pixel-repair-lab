// Each map is a cluster. Compare releases with the same opponent on the
// same seats, and keep historic replays separate from the two unseen panels.
import assert from 'node:assert/strict'
import {readdirSync} from 'node:fs'
import {path,read,opponent,schedule,policyDigest} from './arena-mistvale-v135.mjs'
import {evaluate} from './mistvale-v13-arena-metrics.mjs'
import {paired} from './mistvale-v131-paired.mjs'
import {output,sha,src} from './mistvale-parallel.mjs'

const won=t=>t.result.winner===t.seat
const timeout=t=>t.result.reason==='timeout'
const lost=t=>!won(t)&&!timeout(t)
const duel=t=>t.config.sides===2
const json=k=>JSON.parse(src(path(k+'.json')))
const codeDigest=final=>sha(['134-duel','134-siege','134-weights','134-policy','134-release',
  ...(final?['135-races','135-front','135-reserve','135-weights','135-policy']:[])]
  .map(name=>src(new URL('../games/mistvale/v'+name+'.js',import.meta.url))).join('\n'))

// The older sets overlap by design. Only fresh and transfer must be disjoint
// from the union of historical, development and race-specific boards.
export function oldMaps(){
  const seeds=new Set(),terrains=new Set()
  for(const folder of ['q-v13/arena','q-v13/macro','q-v13/economy','q-v13/siege',
    'q-v131/arena','q-v131/pilot/arena','q-v131/league','q-v131/air','q-v131/economy',
    'q-v132/train','q-v132/test','q-v132/confirm','q-v133/response','q-v133/dev',
    'q-v133/head','q-v133/test','q-v134/duel','q-v134/league','q-v134/ember',
    'q-v135/league','q-v135/check','q-v135/dev','q-v135/races']){
    const dir='../'+folder+'/'
    const files=readdirSync(path(dir)).filter(f=>f.endsWith('.jsonl'))
    assert.ok(files.length,folder)
    if(folder==='q-v135/races')for(const f of ['train-base.jsonl','confirm-base.jsonl'])assert.ok(files.includes(f))
    for(const f of files)for(const t of read(dir+f.slice(0,-6))){
      const seed=t.config?.seed??t.seed,terrain=t.terrainHash??t.terrain
      if(Number.isInteger(seed))seeds.add(seed)
      if(typeof terrain==='string')terrains.add(terrain)
    }
  }
  return {seeds,terrains}
}

export function verifyGames(data,jobs,unseen){
  assert.equal(data.length,jobs.length)
  const drawn=new Set()
  for(const [j,t] of data.entries()){
    const {config,seat,i,result:r,openingHash,terrainHash}=t,n=config.sides
    assert.deepEqual({i,config,seat},jobs[j])
    assert.equal(config.races.length,n)
    assert.ok(Number.isInteger(config.seed))
    for(const h of [openingHash,terrainHash,t.actionsSHA256])assert.match(h,/^[0-9a-f]{64}$/)
    if(seat===0){
      assert.ok(!drawn.has(terrainHash),'Repeated terrain '+config.seed)
      drawn.add(terrainHash)
      if(unseen){
        assert.ok(!unseen.seeds.has(config.seed),'Repeated seed '+config.seed)
        assert.ok(!unseen.terrains.has(terrainHash),'Seen geometry '+config.seed)
        unseen.seeds.add(config.seed)
        unseen.terrains.add(terrainHash)
      }
    }else{
      assert.equal(data[j-1].seat,seat-1)
      assert.deepEqual(config,data[j-1].config)
      assert.equal(openingHash,data[j-1].openingHash)
      assert.equal(terrainHash,data[j-1].terrainHash)
    }
    for(const xs of [t.turns,r.commands,r.outAt,r.city,r.hp,r.lordHP,r.survivors])assert.equal(xs.length,n)
    for(const xs of [t.turns,r.commands])assert.ok(xs.every(x=>Number.isInteger(x)&&x>0))
    assert.ok(Number.isInteger(r.rounds)&&r.rounds>0)
    for(const [k,c] of r.city.entries()){
      const complete=config.mode!=='city'||c.buildings>=(config.buildings??3)&&((config.project??'off')==='off'||c.project>=3)
      assert.equal(c.complete,complete)
      assert.equal(r.outAt[k]===null,r.hp[k]>0)
      assert.equal(r.outAt[k]===null,r.survivors[k]>0)
      if(r.outAt[k]!==null)assert.ok(Number.isInteger(r.outAt[k])&&r.outAt[k]>0&&r.outAt[k]<=r.rounds)
    }
    const live=r.outAt.flatMap((out,k)=>out===null?[k]:[])
    if(r.winner===null){
      assert.equal(r.reason,'timeout')
      assert.ok(live.length>1||live.length===1&&!r.city[live[0]].complete)
    }else{
      assert.equal(r.reason,'expedition')
      assert.deepEqual(live,[r.winner])
      assert.ok(r.city[r.winner].complete)
    }
  }
  return drawn.size
}

function report(data,rival){
  const metrics=evaluate(data)
  // Keep complete rotations for the seat-matched opponent rate.
  metrics.dusk2=evaluate(data.filter(duel)).race1
  if(rival==='v124')return metrics
  return Object.fromEntries(Object.entries(metrics).map(([key,v])=>{
    const {v124Wins:rivalWins,v124Seats:rivalSeats,v124Rate:rivalRate,...m}=v
    return [key,{...m,rivalWins,rivalSeats,rivalRate}]
  }))
}

export function summarize(current,base,rival,previous){
  const matched=paired(current,base)
  const dusk2=t=>duel(t)&&t.config.races[t.seat]===1
  matched.dusk2=paired(current.filter(dusk2),base.filter(dusk2)).all
  const part=accept=>{
    const selected=current.filter((_,i)=>accept(base[i],i))
    return {games:selected.length,wins:selected.filter(won).length,timeouts:selected.filter(timeout).length,
      losses:selected.filter(lost).length}
  }
  const factions={}
  for(const race of [1,4])for(const n of [2,3,4]){
    const test=t=>t.config.sides===n&&t.config.races[t.seat]===race
    const counts=a=>({wins:a.filter(t=>test(t)&&won(t)).length,timeouts:a.filter(t=>test(t)&&timeout(t)).length})
    factions['race'+race+'x'+n]={games:current.filter(test).length,current:counts(current),prior:counts(base)}
  }
  const wins=part(won),losses=part(lost),timeouts=part(timeout)
  const newTimeouts={games:wins.timeouts+losses.timeouts,fromWins:wins.timeouts,fromLosses:losses.timeouts}
  const actions={}
  for(const t of current)for(const [kind,n] of Object.entries(t.actions)){
    assert.ok(Number.isSafeInteger(n)&&n>0)
    const entry=actions[kind]??={games:0,orders:0}
    entry.games++
    entry.orders+=n
  }
  const remaining=current.filter(timeout)
  const unresolved={
    afterElimination:remaining.filter(t=>t.result.outAt[t.seat]!==null).length,
    stillPlaying:remaining.filter(t=>t.result.outAt[t.seat]===null).length,
    aheadOfAllOthersCombined:remaining.filter(t=>2*t.result.hp[t.seat]>t.result.hp.reduce((a,b)=>a+b,0)).length,
    opponentsHaveLeader:remaining.filter(t=>t.result.outAt[t.seat]===null&&
      t.result.lordHP.some((hp,k)=>k!==t.seat&&hp>0)).length,
    notCityReady:remaining.filter(t=>t.result.outAt[t.seat]===null&&!t.result.city[t.seat].complete).length
  }
  const result={
    rival,report:report(current,rival),base:report(base,rival),paired:matched,factions,wins,losses,timeouts,newTimeouts,
    actions,unresolved,
    lead:part(t=>timeout(t)&&t.result.hp[t.seat]===Math.max(...t.result.hp)),
    dominant:part(t=>timeout(t)&&2*t.result.hp[t.seat]>t.result.hp.reduce((n,v)=>n+v,0)),
    eliminated:part(t=>timeout(t)&&t.result.outAt[t.seat]!==null),
    totalTimeouts:current.filter(timeout).length
  }
  assert.equal(result.totalTimeouts,newTimeouts.games+timeouts.timeouts)
  if(previous){
    assert.equal(previous.length,base.length)
    for(const [i,t] of previous.entries())for(const k of ['i','seat','config','openingHash','terrainHash'])
      assert.deepEqual(t[k],base[i][k])
    result.persistent=part((t,i)=>timeout(t)&&timeout(previous[i]))
    result.added=part((t,i)=>timeout(t)&&!timeout(previous[i]))
    assert.deepEqual([timeouts.games,result.persistent.games,result.added.games],[126,98,28])
  }
  return result
}

export function audit(){
  const old=oldMaps(),digest=codeDigest(true),baselineDigest=codeDigest(false),files={}
  // Browser input shielding is an adapter. The arena itself already
  // removes unexplored defenses before invoking either controller.
  const observer=sha(src(new URL('../games/mistvale/v135-observation.js',import.meta.url)))
  const result={digest,baselineDigest,observer,files,oldCount:old.seeds.size}
  const history=sha(src(path('../q-v134/league/arsenal.js')))
  for(const split of ['fresh','transfer','replay','head','war']){
    const fresh=split==='fresh'||split==='transfer',rival=opponent(split),jobs=schedule(split)
    function load(key,unseen){
      const meta=json(key),data=read(key)
      const hash=sha(src(path(key+'.jsonl')))
      assert.equal(hash,meta.sha,key)
      files[key]=hash
      const maps=verifyGames(data,jobs,unseen)
      assert.equal(meta.games,data.length)
      assert.equal(meta.wins,data.filter(won).length)
      assert.equal(meta.timeouts,data.filter(timeout).length)
      if(key.startsWith('../q-v133/'))return data
      assert.equal(meta.rival,rival)
      if(key.startsWith('../q-v134/'))assert.equal(meta.digest,history)
      else{
        assert.equal(meta.key,key)
        assert.equal(meta.maps,maps)
        assert.equal(meta.digest,key.endsWith('/final')?digest:key.endsWith('/air')?policyDigest('final',true):
          key.endsWith('/reserve')?policyDigest('final','reserve'):baselineDigest)
        assert.equal(meta.changed,data.filter(t=>Object.keys(t.actions).length).length)
      }
      return data
    }
    const base=load(fresh?split+'/v134':'../q-v134/ember/'+split,fresh?old:null)
    const current=load(split+'/final')
    const air=load(split+'/air'),reserve=load(split+'/reserve')
    for(const [i,t] of current.entries()){
      const original=air[i]
      assert.equal(t.openingHash,original.openingHash)
      assert.equal(t.openingHash,reserve[i].openingHash)
      if(t.config.sides!==4||t.config.races[t.seat]!==4){
        assert.deepEqual(t,original)
        assert.deepEqual(reserve[i],original)
      }
    }
    const previous=split==='replay'?load('../q-v133/head/final'):null
    result[split]=summarize(current,base,rival,previous)
    result[split].rejected={airWins:air.filter(won).length,airTimeouts:air.filter(timeout).length,
      airChanged:air.filter((t,i)=>t.actionsSHA256!==current[i].actionsSHA256).length,
      reserveWins:reserve.filter(won).length,reserveTimeouts:reserve.filter(timeout).length}
  }
  assert.equal(result.fresh.report.all.games,432)
  assert.equal(result.transfer.report.all.games,324)
  return result
}

if(import.meta.main){
  const result=audit()
  output(path('audit.json'),JSON.stringify(result,null,2)+'\n')
  for(const split of ['fresh','transfer','replay','head','war']){
    const {report,paired,timeouts,newTimeouts}=result[split]
    console.log(split,report.all.wins,report.all.timeouts,paired.all.gapCI,timeouts,newTimeouts)
  }
}
