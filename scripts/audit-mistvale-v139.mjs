// Keep the head-to-head league and transfer league separate. Pair policies
// on the same physical seat and preserve all rotations of a map in each draw.
import assert from 'node:assert/strict'
import {M} from './mistvale-v139-runtime.mjs'
import {panel,json,write,sets,schedule,hash,trainJob} from './mistvale-v139-data.mjs'
import {panel as oldPanel,json as oldMeta,sets as oldSets,summary,won,timeout,digest} from './mistvale-v138-maps.mjs'
import {inventory} from './audit-mistvale-v138.mjs'
import {samples} from './diagnose-mistvale-v139.mjs'
import {check} from './learn-mistvale-v139.mjs'
import {released,select} from './calibrate-mistvale-v139.mjs'
import {load} from './arena-mistvale-v139.mjs'
import {verifyGames} from './audit-mistvale-v135.mjs'
import {evaluate} from './mistvale-v13-arena-metrics.mjs'
import {paired} from './mistvale-v131-paired.mjs'
import {sha,src} from './mistvale-parallel.mjs'

const arms=['base','greedy','final']
const kinds=M.v139Names.slice(1)
const count=(a,f)=>a.filter(f).length
const sum=(a,f)=>a.reduce((n,t)=>n+f(t),0)
const pct=(n,d)=>d?Math.round(1000*n/d)/10:null
const offered=t=>t.trace.length
const selected=t=>count(t.trace,f=>f.name!=='base')
const majority=t=>timeout(t)&&t.result.hp[t.seat]*2>sum(t.result.hp,x=>x)
const strict=t=>t.config.townLimits?.actions===1&&t.config.townLimits.trade===1
const groups={all:()=>true,duel:t=>t.config.sides===2,three:t=>t.config.sides===3,four:t=>t.config.sides===4,
  tide4:t=>t.config.sides===4&&t.config.races[t.seat]===4,
  fog:t=>t.config.fog==='all',one:t=>t.config.townLimits?.actions===1,strict,
  hard:t=>strict(t)&&t.config.size===4&&t.config.fog==='all'&&t.config.victory==='eliminate'&&
    ['build','train','craft'].every(k=>t.config.townLimits[k]===1),
  war:t=>t.config.mode==='war',city:t=>t.config.mode==='city',
  eliminate:t=>t.config.victory==='eliminate',leaders:t=>t.config.victory==='leaders'}
for(let n=0;n<6;n++)groups['race'+n]=t=>t.config.races[t.seat]===n

function previousBoards(files){
  const old={},seen=inventory(old)
  seen.training()
  const fetch=k=>{
    old[k]=oldMeta(k).sha
    return oldPanel(k)
  }
  seen.register('replication',fetch('control/opening').filter(t=>!t.seat))
  const held=new Map()
  for(const key of [...Object.keys(oldSets),'history']){
    const data=fetch(key+(key==='history'?'/final':'/base'))
    const sample=data.filter(t=>key==='tide'||!t.seat)
    seen.register(key,sample)
    if(['random','shift'].includes(key))for(const t of sample)held.set(t.config.seed,t)
  }
  // These controls intentionally reuse subsets of random and shift.
  // Verify membership instead of entering their geometry a second time.
  for(const key of ['guard','levy','unrepaired']){
    const data=fetch('control/'+key)
    for(const {config,openingHash,terrainHash} of data){
      const ref=held.get(config.seed)
      assert.deepEqual(config,ref?.config)
      assert.equal(openingHash,ref.openingHash)
      assert.equal(terrainHash,ref.terrainHash)
    }
  }
  for(const [key,value] of Object.entries(old))files['q-v138/'+key]=value
  const observations=json('diagnosis')
  assert.equal(observations.actor,digest('actions','finish','march','intercept','policy','weights'))
  assert.equal(observations.sha,sha(JSON.stringify(observations.raw)))
  assert.deepEqual(observations.raw.map(({config,i,seat})=>({config,i,seat})),samples())
  files.diagnosis=observations.sha
  seen.register('diagnosis',observations.raw)
  return seen
}

function training(seen,files){
  const inputs=[],info={}
  let weights=null
  for(const epoch of [1,2]){
    const key='train/'+epoch,data=panel(key),meta=json(key)
    files[key]=meta.sha
    assert.equal(meta.epoch,epoch)
    assert.equal(meta.digest,sha([hash('skills','plans','policy'),
      src(new URL('learn-mistvale-v139.mjs',import.meta.url)),JSON.stringify(weights)].join('/')))
    const stats=check(data,epoch,weights)
    for(const [k,v] of Object.entries(stats))assert.deepEqual(meta[k],v)
    for(const [i,t] of data.entries()){
      const {config,seat,enemy}=trainJob(epoch,i)
      assert.deepEqual({config:t.config,seat:t.seat,enemy:t.enemy},{config,seat,enemy})
      assert.equal(t.rival,i%3===0?'v138':enemy)
    }
    seen.register(key,data)
    inputs.push(meta.sha)
    const fit=json('fit/'+epoch)
    assert.deepEqual(fit.inputs,inputs)
    assert.equal(fit.maps,sum(Object.values(info),u=>u.maps)+data.length)
    weights=fit.weights
    info[epoch]=stats
  }
  const key='control/calibration',cases=panel(key),choice=json('control/selection')
  files[key]=json(key).sha
  assert.equal(choice.input,files[key])
  const actual=select(cases,json('fit/2'))
  for(const [k,v] of Object.entries(actual))assert.deepEqual(choice[k],v)
  seen.register('calibration',cases.filter(t=>t.arm==='open'))
  assert.deepEqual(M.v139Weights,released())
  return info
}

function validateTrace(t,arm){
  if(arm==='base'){
    assert.deepEqual(t.trace,[])
    assert.deepEqual(t.events,{})
    return
  }
  let previous=0
  for(const f of t.trace){
    assert.ok(Number.isInteger(f.round)&&f.round>previous&&f.round<=t.result.rounds)
    previous=f.round
    assert.ok(Number.isInteger(f.n)&&f.n>0&&M.v139Names.includes(f.name))
    if(arm==='greedy')assert.notEqual(f.name,'base')
    if(f.skill)assert.equal(M.skills[f.skill]?.kind,f.name)
  }
  let casts=0
  for(const [key,n] of Object.entries(t.events)){
    const [name,op]=key.split('/')
    assert.ok(kinds.includes(name)&&['complete','stop','skill','attack','order','move'].includes(op))
    assert.ok(Number.isSafeInteger(n)&&n>0&&t.trace.some(f=>f.name===name))
    if(op==='skill')casts+=n
  }
  assert.ok(casts<=t.stats.skills)
  for(const k of kinds){
    const complete=t.events[k+'/complete']??0,stop=t.events[k+'/stop']??0
    assert.ok(complete+stop<=count(t.trace,f=>f.name===k))
    if(['buff','debuff','heal'].includes(k))assert.ok(complete<=(t.events[k+'/skill']??0))
  }
}

function usage(rows){
  const traces=rows.flatMap(t=>t.trace),chosen=traces.filter(f=>f.name!=='base')
  function tally(k){
    const n=count(chosen,f=>f.name===k)
    const orders=op=>sum(rows,t=>t.events[k+'/'+op]??0)
    const complete=orders('complete'),stopped=orders('stop')
    return {selected:n,complete,completion:pct(complete,n),stopped,unfinished:n-complete-stopped,
      skillOrders:orders('skill'),attacks:orders('attack'),moves:orders('move'),orders:orders('order')}
  }
  const byKind=Object.fromEntries(kinds.map(k=>[k,tally(k)]))
  const total=key=>sum(Object.values(byKind),g=>g[key])
  const complete=total('complete'),offeredGames=count(rows,offered),selectedGames=count(rows,selected)
  const plannedSkillIds={}
  for(const f of chosen)if(f.skill)plannedSkillIds[f.skill]=(plannedSkillIds[f.skill]??0)+1
  return {offeredGames,selectedGames,gameAdoption:pct(selectedGames,offeredGames),
    candidates:sum(traces,f=>f.n),offered:traces.length,selected:chosen.length,
    adoption:pct(chosen.length,traces.length),complete,completion:pct(complete,chosen.length),
    stopped:total('stopped'),unfinished:total('unfinished'),skillOrders:total('skillOrders'),
    attacks:total('attacks'),moves:total('moves'),orders:total('orders'),byKind,plannedSkillIds}
}

function score(rows,arm){
  const s=summary(rows),recorded=rows.every(t=>t.stats)
  const turns=sum(rows,t=>t.turns[t.seat]),skills=recorded?sum(rows,t=>t.stats.skills):null
  return {...s,rate:pct(s.wins,s.games),losses:s.games-s.wins-s.timeouts,turns,
    skills,skillGames:recorded?count(rows,t=>t.stats.skills>0):null,
    skillsPer100Turns:recorded?pct(skills,turns):null,attacks:recorded?sum(rows,t=>t.stats.attacks):null,
    usage:arm==='base'?null:usage(rows)}
}

function difference(now,ref,pair){
  const rescued=count(now,(t,i)=>timeout(ref[i])&&won(t))
  const defeated=count(now,(t,i)=>timeout(ref[i])&&!timeout(t)&&!won(t))
  const extra=now.filter((t,i)=>timeout(t)&&!timeout(ref[i]))
  const added=extra.length
  const changed=count(now,(t,i)=>t.actionsSHA256!==ref[i].actionsSHA256)
  for(const [i,t] of now.entries())if(t.actionsSHA256===ref[i].actionsSHA256){
    assert.deepEqual(t.result,ref[i].result)
    assert.deepEqual(t.turns,ref[i].turns)
  }
  assert.equal(count(ref,timeout)-count(now,timeout),rescued+defeated-added)
  return {...pair,changed,rescued,defeated,added,netTimeouts:rescued+defeated-added,
    winningToTimeout:count(now,(t,i)=>timeout(t)&&won(ref[i])),
    addedElimination:count(extra,t=>t.config.victory==='eliminate'),
    addedInFog:count(extra,t=>t.config.fog==='all'),
    addedWithMajority:count(extra,majority),
    addedRemnantsOnly:count(extra,t=>t.result.outAt[t.seat]===null&&
      t.result.lordHP.every((hp,i)=>!hp||i===t.seat)&&t.result.hp.some((hp,i)=>hp&&i!==t.seat)),
    fromMajority:summary(now.filter((_,i)=>majority(ref[i]))),
    addedMajority:count(now,(t,i)=>majority(t)&&!majority(ref[i]))}
}
function matched(r){
  // The historical helper names all opponents v124 internally.
  const {v124Wins:rivalWins,v124Seats:rivalSeats,v124Rate:rivalRate,...metrics}=r
  return {...metrics,rivalWins,rivalSeats,rivalRate}
}

export function report(key,{base,greedy,final}){
  const out={rival:key==='head'?'v138':'v135'}
  for(const [arm,data] of Object.entries({base,greedy,final}))for(const t of data)validateTrace(t,arm)
  const f=evaluate(final),g=evaluate(greedy)
  const fb=paired(final,base),gb=paired(greedy,base),fg=paired(final,greedy)
  for(const [name,accept] of Object.entries(groups)){
    const a=final.filter(accept),b=base.filter(accept),c=greedy.filter(accept)
    if(!a.length)continue
    // Race slices must use the complete rotation to identify a matched
    // opponent. Only custom map-level strata need a separate evaluation.
    if(!f[name])assert.ok(name==='strict'||name==='hard')
    out[name]={base:score(b,'base'),greedy:score(c,'greedy'),final:score(a,'final'),
      finalVsBase:difference(a,b,fb[name]??paired(a,b).all),
      greedyVsBase:difference(c,b,gb[name]??paired(c,b).all),
      finalVsGreedy:difference(a,c,fg[name]??paired(a,c).all),
      matched:matched(f[name]??evaluate(a).all),greedyMatched:matched(g[name]??evaluate(c).all)}
  }
  return out
}

export async function audit(){
  const files={},seen=previousBoards(files)
  const result={files,inventory:seen.summary,training:training(seen,files),
    intervals:'95% paired map bootstrap, 4000 draws stratified by player count. Sparse or constant intervals are null.',
    adoption:'Percent of turns with team proposals where one was selected. Completion counts the final command issued.',
    skills:'All actual casts by this seat. Head base omitted per-seat statistics. Planned skill IDs count selections only.',
    strict:'One town action and one trade per turn. Hard also requires size 4, full fog, elimination and each category capped at one.'}
  const hashes={}
  for(const arm of arms)hashes[arm]=await load(arm)
  result.hashes=hashes
  for(const key of Object.keys(sets)){
    const jobs=schedule(key),maps=count(jobs,t=>!t.seat),data={}
    for(const arm of arms){
      const id=key+'/'+arm,rows=data[arm]=panel(id),meta=json(id)
      files[id]=meta.sha
      assert.equal(meta.digest,hashes[arm],id)
      assert.equal(verifyGames(rows,jobs),maps)
      for(const [k,v] of Object.entries(summary(rows)))assert.equal(meta[k],v)
      const shared=key==='head'&&arm==='base'
      assert.equal(meta.simulations,shared?maps:jobs.length)
      for(const [i,t] of rows.entries()){
        if(shared){
          assert.ok(!t.stats)
          assert.equal(t.actionsSHA256,rows[i-t.seat].actionsSHA256)
          assert.deepEqual(t.result,rows[i-t.seat].result)
        }else for(const n of [t.stats.attacks,t.stats.skills])assert.ok(Number.isSafeInteger(n)&&n>=0)
      }
    }
    seen.register(key,data.base.filter(t=>!t.seat))
    result[key]=report(key,data)
  }
  return result
}
if(import.meta.main)write('audit',await audit())
