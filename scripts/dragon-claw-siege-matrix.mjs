// node --import tsx scripts/dragon-claw-siege-matrix.mjs before .local-data/dragon-siege-base --three
// node --import tsx scripts/dragon-claw-siege-matrix.mjs first .local-data/dragon-siege-first --three
// node --import tsx scripts/dragon-claw-siege-matrix.mjs spires .local-data/dragon-siege-core --late
// node --import tsx scripts/dragon-claw-siege-matrix.mjs after --late --three
// node scripts/dragon-claw-siege-matrix.mjs summarize [--checkpoints]
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { constants, copyFileSync, existsSync, writeFileSync, readFileSync, mkdirSync } from 'node:fs'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { deserialize, serialize } from 'node:v8'
import { gunzipSync, gzipSync } from 'node:zlib'
import { isMainThread, workerData } from 'node:worker_threads'
import { runMatrix } from './dragon-claw-matrix.mjs'

const directory=resolve('games/dragon-claw/balance/siege')
const round=n=>Math.round(n*100)/100
const moments=new Set([120,240,360,450,540].map(t=>t*15))
const archive=resolve('.local-data/dragon-siege-checkpoints')
const snapshotFile=job=>resolve(archive,job.plan+'-'+job.band+'-'+job.seed+'.bin.gz')
const direct=process.argv[1] && pathToFileURL(process.argv[1]).href===import.meta.url
const save=direct && (isMainThread ? process.argv[2]==='before' : workerData.label==='before')
if (save) mkdirSync(archive,{recursive:true})
const digest=parts=>createHash('sha256').update(JSON.stringify(parts,(_,v)=>{
  if (v instanceof Set || v instanceof Map) return Array.from(v)
  if (typeof v==='number'&&!Number.isFinite(v)) return String(v)
  return v
})).digest('hex')

// Build the regular save without any reporting hooks. V8 serialization keeps sets, typed
// arrays, Infinity and shared references. No bytes from this cache enter the new simulations.
function inspect(b,general,pilot,job) {
  const methods=['summon','build','batter','raze']
  const original=methods.map(k=>b[k])
  for (const k of methods) delete b[k]
  let snapshot
  try {
    snapshot={battle:b.checkpoint(),general:general.state(),pilot:pilot.state()}
  } finally { methods.forEach((k,i)=>b[k]=original[i]) }
  if (save) writeFileSync(snapshotFile(job),gzipSync(serialize(snapshot),{level:1}))
  return describe(snapshot)
}

function describe(snapshot) {
  const s=snapshot.battle.state
  const army=createHash('sha256')
  for (const k of Object.keys(s).sort()) if (ArrayBuffer.isView(s[k])) {
    army.update(k).update(s[k])
  }
  const { dice, ticks, front, nextId, top, broods, kin, free, guard, turrets, heads, crowd }=s
  const hashes={
    units:army.digest('hex'),
    state:digest({dice,ticks,front,nextId,top,broods,kin,free,guard,turrets,heads,crowd}),
    structures:digest([s.structs,s.slots]),
    economy:digest(s.sides),
    effects:digest([s.strikes,s.zones]),
    orders:digest([snapshot.general,snapshot.pilot].map(({siege,...rest})=>siege?{...rest,siege}:rest)),
  }
  return {hashes, fingerprint:digest(hashes),tick:s.ticks,
    // Keep the human-readable record compact. Full values and production clocks are hashed.
    buildings:s.structs.map(t=>[t.side,t.id,t.slot,t.def?.id??t.kind,t.level,t.lane,round(t.hp),round(t.max),t.queue.map(q=>q.id)]),
    army:s.sides.map(team=>{
      const types={}
      for(let i=0;i<s.top;i++) if (s.alive[i]&&s.side[i]===team.side) types[s.type[i]]=(types[s.type[i]]??0)+1
      return types
    })}
}

export function observe(b,general,pilot,job) {
  const first=[null,null], firstCore=[null,null], lastCore=[null,null]
  const damage=[{},{}], destroyed=[{},{}], frames={}, orders=[], refits=[]
  const active=[null,null], issued=[null,null]
  const officers=general.side===0?[general,pilot]:[pilot,general]
  // Hook only after checkpointing. These record the paid order, not merely an AI intention.
  function traceOrders(){
    if(!b.besiege) return
    const order=b.besiege.bind(b)
    b.besiege=(side,slot,lane)=>{
      const own=b.sides[side],gold=own.gold
      const result=order(side,slot,lane)
      if(result===null) {
        const s=own.siege
        const log={side,at:round(b.time),price:round(gold-own.gold),lane,camp:s.camp,
          starts:round(s.starts),until:round(s.until),active:0,spotted:0,targets:[],hits:0,razed:0}
        active[side]=log
        orders.push(log)
      }
      return result
    }
  }
  function readOrders(){
    for(let side=0;side<2;side++) {
      const report=officers[side].reports.at(-1)
      if (report?.phase==='refit' && report!==issued[side]) {
        refits.push([side,round(report.time),officers[side].deed?.id,report.lane])
        issued[side]=report
      }
      const log=active[side]
      if(!log) continue
      if(b.sides[side].siege?.broken){
        log.broken=round(b.time)
        active[side]=null
        continue
      }
      const s=b.assault(side)
      if(!s) continue
      log.active++
      if(s.spotted) {
        log.spotted++
        if(s.target>=0&&!log.targets.includes(s.target))log.targets.push(s.target)
      }
    }
  }
  let lastChange=0, idle=0, longest=0, central=0, pressure=0, lastHit=null, check
  const batter=b.batter.bind(b),raze=b.raze.bind(b)
  b.batter=(s,amount)=>{
    const hp=s.hp, result=batter(s,amount)
    const lost=hp-s.hp
    if(lost>0) {
      const side=1-s.side, log=active[side]
      if(log) {
        const assault=b.assault(side)
        if(assault?.spotted&&assault.target===s.id) {
          log.hits++
          if(!s.alive) log.razed++
        }
      }
      const group=damage[s.side]
      group[s.kind]=(group[s.kind]??0)+lost
      first[s.side]??=round(b.time)
      if(s.kind==='core') {
        firstCore[s.side]??=round(b.time)
        lastCore[s.side]=round(b.time)
        lastChange=b.ticks
      }
    }
    return result
  }
  b.raze=(s,byEnemy)=>{
    if(s.kind==='core'&&b.winner===null) lastHit=s.hurtAt===b.time?'assault':'burn'
    if(byEnemy && s.kind!=='core') {
      const group=destroyed[s.side]
      group[s.kind]=(group[s.kind]??0)+1
      lastChange=b.ticks
    }
    return raze(s,byEnemy)
  }
  const frame=()=>({
    front:round(b.front),core:b.sides.map(s=>round(100*s.core.hp/s.core.max)),
    gold:b.sides.map(s=>round(s.gold)),points:b.sides.map(s=>s.points),
    counts:b.sides.map(s=>s.count),lost:b.sides.map(s=>s.stats.lost),
    damage:damage.map(g=>Object.fromEntries(Object.entries(g).map(([k,v])=>[k,round(v)]))),
    destroyed:destroyed.map(g=>({...g})),idle,central,pressure,
    armies:b.sides.map(s=>({income:round(b.income(s.side)),level:s.core.level,
      made:s.stats.made,earned:round(s.stats.earned),spent:round(s.stats.spent),
      research:s.done.size,camps:b.camps(s.side),ruined:s.stats.ruined,razed:s.stats.razed,
      rams:b.structs.filter(t=>t.side===s.side&&t.def?.id==='rams').length}))
  })
  return {
    step(){
      if(b.ticks===1801)traceOrders()
      if(b.besiege && b.ticks>1801)readOrders()
      if (b.ticks%15===0 && b.ticks>120*15 && b.ticks<=540*15) {
        const still=b.ticks-lastChange>=45*15
        if(still) idle++
        if(still&&Math.abs(b.front-42)<=7)central++
        if(still&&Math.abs(b.front-42)>14)pressure++
        longest=Math.max(longest,b.ticks-Math.max(120*15,lastChange))
      }
      if(moments.has(b.ticks)) frames[b.ticks/15]=frame()
      if (b.ticks===1800 || b.winner!==null && b.ticks<1800) check=inspect(b,general,pilot,job)
    },
    finish(){
      if(!lastHit || !check) throw Error('Incomplete siege telemetry')
      return {check,frames,...(b.besiege ? {orders,refits} : {}),
        siege:{first,firstCore,lastCore,lastHit,longest:round(longest/15),...frame()}}
    }
  }
}

const count=(rows,p)=>rows.filter(p).length
const median=(rows,fn)=>{
  if(!rows.length) return null
  const a=rows.map(fn).sort((x,y)=>x-y)
  return round((a[Math.floor((a.length-1)/2)]+a[Math.floor(a.length/2)])/2)
}
function summary(rows) {
  const burn=rows.filter(r=>r.burning)
  const orders=rows.flatMap(r=>r.orders??[])
  const refits=rows.flatMap(r=>r.refits??[])
  const bySide=[0,1].map(side=>{
    const group=orders.filter(o=>o.side===side)
    const builds={}
    for(const [who,,type] of refits) if(who===side) builds[type]=(builds[type]??0)+1
    return {orders:group.length,active:count(group,o=>o.active),interrupted:count(group,o=>o.broken),
      withTargets:count(group,o=>o.targets.length),withHits:count(group,o=>o.hits),
      withRaze:count(group,o=>o.razed),builds}
  })
  const frameStats={}
  for(const t of moments) {
    const s=t/15, a=rows.map(r=>r.frames[s]).filter(Boolean)
    if(a.length) frameStats[s]={
      active:a.length, noCoreDamage:count(a,f=>f.damage.every(h=>!h.core)),
      noRaze:count(a,f=>f.armies.every(h=>!h.razed)),
      rams:count(a,f=>f.armies[0].rams>0), bothMax:count(a,f=>f.armies.every(h=>h.level===6)),
      medianPopulation:median(a,f=>f.counts[0]+f.counts[1]),
      medianLoss:median(a,f=>f.lost[0]+f.lost[1]),
    }
  }
  return {
    n:rows.length, playerWins:count(rows,r=>r.won), blueWins:count(rows,r=>r.won===(r.side===0)),
    fastWins:count(rows,r=>r.won&&r.time<=120), time:median(rows,r=>r.time),
    p90:rows.map(r=>r.time).sort((a,b)=>a-b)[Math.ceil(.9*rows.length)-1],
    peak:median(rows,r=>r.peak), thousand:count(rows,r=>r.peak>=1000),
    tier4:count(rows,r=>r.siege.armies.some(s=>s.level>=4)),
    blueTier4:count(rows,r=>r.siege.armies[0].level>=4),redTier4:count(rows,r=>r.siege.armies[1].level>=4),
    over450:count(rows,r=>r.time>450), burning:burn.length, burnFinish:count(burn,r=>r.siege.lastHit==='burn'),
    noHitsInBurn:count(burn,r=>r.siege.firstCore.every(t=>t===null)),
    noHitsBeforeBurn:count(burn,r=>r.siege.firstCore.every(t=>t===null||t>540)),
    medianIdle:median(rows,r=>r.siege.idle), medianCentral:median(rows,r=>r.siege.central),
    medianLongest:median(rows,r=>r.siege.longest),stalled120:count(rows,r=>r.siege.longest>=120),
    orders:orders.length, withOrders:count(rows,r=>r.orders?.length), refits:refits.length, bySide,
    interrupted:count(orders,o=>o.broken), withTargets:count(orders,o=>o.targets.length),
    withHits:count(orders,o=>o.hits),withRaze:count(orders,o=>o.razed),
    firstCoreMedian:median(rows.filter(r=>r.siege.firstCore.some(t=>t!==null)),
      r=>Math.min(...r.siege.firstCore.filter(t=>t!==null))),
    frames:frameStats,
  }
}

const read=name=>readFileSync(resolve(directory,name+'.jsonl'),'utf8').trim().split('\n').map(s=>JSON.parse(s))
const key=r=>[r.map,r.seed,r.side,r.plan,r.band,r.general].join('/')
const index=rows=>new Map(rows.map(r=>[key(r),r]))
const firstFile=resolve(directory,'matrix-first.jsonl')
const lateCutoff=420

// Only the commander's decision after the 420-second tick changes. Use the first
// siege run, not the pre-siege baseline, to decide which games can reach that code.
function retainEarlyGames() {
  assert.ok(['after','spires'].includes(process.argv[2]),'--late only applies to later revisions')
  const archived=existsSync(firstFile)
  const rows=read(archived?'matrix-first':'matrix-after')
  assert.equal(rows.length,125)
  assert.equal(index(rows).size,125)
  for (const r of rows) assert.ok(r.siege && r.check && r.orders && Number.isFinite(r.time))
  if (!archived) copyFileSync(resolve(directory,'matrix-after.jsonl'),firstFile,constants.COPYFILE_EXCL)
  const retained=rows.filter(r=>r.time<lateCutoff)
  console.log('Retained',retained.length,'first-run results. Replaying',rows.length-retained.length,'from time zero.')
  return retained
}

function compare() {
  const old=read('../rebalance/matrix-after'), before=read('matrix-before'), after=read('matrix-after')
  const first=existsSync(firstFile) ? read('matrix-first') : undefined
  const initial=first && index(first)
  const spires=existsSync(resolve(directory,'matrix-spires.jsonl')) ? read('matrix-spires') : undefined
  const upgrade=spires && index(spires)
  if (upgrade) assert.ok(initial,'Missing first siege run')
  const baseline=index(before), latest=index(after)
  for(const rows of [old,before,after,first,spires].filter(Boolean)) {
    assert.equal(rows.length,125)
    assert.equal(index(rows).size,125)
  }
  for(const r of old) {
    const id=key(r), a=baseline.get(id), b=latest.get(id)
    assert.ok(a&&b,'Missing '+id)
    // Identical to last round, including player orders, signals and final result.
    for(const k of Object.keys(r)) assert.deepEqual(a[k],r[k],id+' old '+k)
    for(const k of ['at45','opening','aids','check']) assert.deepEqual(a[k],b[k],id+' '+k)
    assert.deepEqual(a.frames[120],b.frames[120],id+' at 120')
    if (initial) {
      const start=initial.get(id)
      assert.ok(start,'Missing first run '+id)
      for(const trial of upgrade ? [upgrade.get(id),b] : [b]) {
        assert.ok(trial,'Missing later run '+id)
        if (start.time<lateCutoff) assert.deepEqual(start,trial,id+' retained')
        else {
          assert.ok(trial.time>=lateCutoff,id+' ended before late changes')
          for (const k of ['at45','opening','aids','check']) assert.deepEqual(start[k],trial[k],id+' late '+k)
          for (const t of [120,240,360]) assert.deepEqual(start.frames[t],trial.frames[t],id+' late '+t)
          const earlyOrders=r=>r.orders.filter(o=>o.until<=lateCutoff)
          assert.deepEqual(earlyOrders(start),earlyOrders(trial),id+' early siege orders')
        }
      }
    }
    if (process.argv.includes('--checkpoints')) {
      const saved=deserialize(gunzipSync(readFileSync(snapshotFile(r))))
      assert.deepEqual(describe(saved),a.check,id+' local snapshot')
    }
    assert.ok(a.check.tick===1800||a.time<120&&a.time===b.time)
    for(const row of [a,b,initial?.get(id),upgrade?.get(id)].filter(Boolean)) {
      assert.equal(row.check.fingerprint,digest(row.check.hashes))
      for(const t of moments) assert.equal(!!row.frames[t/15],row.time>=t/15)
      const checkpoint=row.frames[120]??row.siege
      assert.deepEqual(row.check.army.map(byType=>Object.values(byType).reduce((n,x)=>n+x,0)),checkpoint.counts)
      assert.deepEqual(row.siege.lost,row.end.lost)
      const defeated=row.won?1-row.side:row.side
      assert.equal(row.end.core[defeated],0)
      if (!row.burning) assert.equal(row.siege.lastHit,'assault')
      if (row.siege.lastHit==='assault') assert.equal(row.siege.lastCore[defeated],row.time)
    }
    for(const order of b.orders) {
      assert.ok(order.at>=165 && order.at<b.time)
      assert.equal(order.price,140)
      assert.ok(order.spotted<=order.active && order.razed<=order.hits)
    }
  }
  const group=r=>r.plan+'-'+r.band
  const report={}
  for (const label of ['all','medium',...new Set(before.map(group)),...new Set(before.map(r=>r.map))]) {
    const a=before.filter(r=>label==='all'||r.band===label||r.map===label||group(r)===label)
    const b=a.map(r=>latest.get(key(r)))
    report[label]={before:summary(a),...(initial ? {first:summary(a.map(r=>initial.get(key(r))))} : {}),
      ...(upgrade ? {spires:summary(a.map(r=>upgrade.get(key(r))))} : {}),after:summary(b),
      shorter:count(a,r=>r.time>latest.get(key(r)).time),longer:count(a,r=>r.time<latest.get(key(r)).time),
      medianSaved:median(a,r=>r.time-latest.get(key(r)).time),
      oldBurnPrevented:count(a,r=>r.burning&&!latest.get(key(r)).burning),
      newBurn:count(a,r=>!r.burning&&latest.get(key(r)).burning),
      winToLoss:count(a,r=>r.won&&!latest.get(key(r)).won),
      lossToWin:count(a,r=>!r.won&&latest.get(key(r)).won)}
    console.log(label,'wins, time, entered, finished on fire, idle',
      [report[label].before,report[label].after].map(s=>[s.playerWins,s.time,s.burning,s.burnFinish,s.medianIdle]))
  }
  report.checks={cases:old.length,at120:count(before,r=>r.check.tick===1800),
    earlyEnd:count(before,r=>r.check.tick<1800), fingerprints:'all identical'}
  if(first) {
    const touched=first.filter(r=>r.time>=lateCutoff)
    report.late={cutoff:lateCutoff,retained:first.length-touched.length,replayed:touched.length,
      shorter:count(touched,r=>r.time>latest.get(key(r)).time),longer:count(touched,r=>r.time<latest.get(key(r)).time),
      prevented:count(touched,r=>r.burning&&!latest.get(key(r)).burning),
      newBurn:count(touched,r=>!r.burning&&latest.get(key(r)).burning),
      first:summary(touched),...(upgrade ? {spires:summary(touched.map(r=>upgrade.get(key(r))))} : {}),
      after:summary(touched.map(r=>latest.get(key(r))))}
  }
  writeFileSync(resolve(directory,'matrix-summary.json'),JSON.stringify(report,null,2)+'\n')
}

if (direct && isMainThread && process.argv[2]==='summarize') compare()
else if (direct) {
  const retained=isMainThread && process.argv.includes('--late') ? retainEarlyGames() : undefined
  await runMatrix({entry:import.meta.url,directory,observe,retained})
}
