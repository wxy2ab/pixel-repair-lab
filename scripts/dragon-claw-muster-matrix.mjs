// node --import tsx scripts/dragon-claw-muster-matrix.mjs before .local-data/dragon-muster-base --two
// node --import tsx scripts/dragon-claw-muster-matrix.mjs after --three
// Optional split run:
// node --import tsx scripts/dragon-claw-muster-matrix.mjs after --meadow
// node --import tsx scripts/dragon-claw-muster-matrix.mjs after --other
// node scripts/dragon-claw-muster-matrix.mjs merge after
// Or split by number of roads, so that only the single-road changes need replaying:
// node --import tsx scripts/dragon-claw-muster-matrix.mjs final --single --three
// node --import tsx scripts/dragon-claw-muster-matrix.mjs final --multi --three
// node --import tsx scripts/dragon-claw-muster-matrix.mjs final --double --two
// node scripts/dragon-claw-muster-matrix.mjs merge after --single --from=final --replace-double
// node scripts/dragon-claw-muster-matrix.mjs summarize
// Meadow balance comparisons read the previous 125 outcomes, never overwrite them:
// node --import tsx scripts/dragon-claw-muster-matrix.mjs after --flank --meadow --three
// node scripts/dragon-claw-muster-matrix.mjs summarize after --flank --meadow
// node --import tsx scripts/dragon-claw-muster-matrix.mjs after --flank --other --three
// node scripts/dragon-claw-muster-matrix.mjs merge after --flank
// Add --resume to an interrupted simulation with the same label, map group and sources.
// If changes are confined to the 25 meadow configurations, merge the unaffected
// reference rows instead of replaying the remaining 100 with --reuse-other.
// node scripts/dragon-claw-muster-matrix.mjs summarize --flank
// With the original local siege 120 s saves, also verify changes to localized tips:
// node --import tsx scripts/dragon-claw-muster-matrix.mjs summarize --flank --checkpoints
// Bastion: replay all 125 matches with --bastion, or split by affected formations.
// node --import tsx scripts/dragon-claw-muster-matrix.mjs after --bastion --meadow-wolves
// node --import tsx scripts/dragon-claw-muster-matrix.mjs after --bastion --double
// node --import tsx scripts/dragon-claw-muster-matrix.mjs after --bastion --rest
// node scripts/dragon-claw-muster-matrix.mjs merge after --bastion --meadow-wolves
// node scripts/dragon-claw-muster-matrix.mjs summarize --bastion
// Extra seeds are excluded from the 125 fixed comparisons.
// node --import tsx scripts/dragon-claw-muster-matrix.mjs extra-before .local-data/dc-bastion-base --bastion --holdout
// node --import tsx scripts/dragon-claw-muster-matrix.mjs extra-after --bastion --holdout
// node scripts/dragon-claw-muster-matrix.mjs summarize --bastion --holdout
// Crossing: --late selects matches reaching 390s in the previous revision.
// node --import tsx scripts/dragon-claw-muster-matrix.mjs trial --crossing --late --three
// node --import tsx scripts/dragon-claw-muster-matrix.mjs after --crossing --three
// node scripts/dragon-claw-muster-matrix.mjs summarize --crossing
// Harvest: the 25 meadow matchups include every plan and commander.
// node --import tsx scripts/dragon-claw-muster-matrix.mjs after --harvest --meadow --three
// node --import tsx scripts/dragon-claw-muster-matrix.mjs after --harvest --other --three
// node scripts/dragon-claw-muster-matrix.mjs merge after --harvest
// node scripts/dragon-claw-muster-matrix.mjs summarize --harvest
// node --import tsx scripts/dragon-claw-muster-matrix.mjs extra-before .local-data/dc-harvest-base --harvest --holdout --three
// node --import tsx scripts/dragon-claw-muster-matrix.mjs extra-after --harvest --holdout --three
// node scripts/dragon-claw-muster-matrix.mjs summarize --harvest --holdout
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { isDeepStrictEqual as equal } from 'node:util'
import { deserialize } from 'node:v8'
import { isMainThread } from 'node:worker_threads'
import { gunzipSync } from 'node:zlib'
import { runMatrix } from './dragon-claw-matrix.mjs'
import { observe as siege } from './dragon-claw-siege-matrix.mjs'

const harvest=process.argv.includes('--harvest')
const crossing=harvest || process.argv.includes('--crossing')
const bastion=crossing || process.argv.includes('--bastion')
const flank=bastion || process.argv.includes('--flank')
const dir=resolve('games/dragon-claw/balance',harvest?'harvest':crossing?'crossing':bastion?'bastion':flank?'flank':'muster')
const prior=resolve(dir,'..',harvest?'crossing':crossing?'bastion':bastion?'flank':flank?'muster':'siege','matrix-after.jsonl')
const hz=15, cutoff=120*hz
const key=r=>[r.seed,r.map,r.side,r.general,r.plan,r.band].join('/')
const load=file=>readFileSync(file,'utf8').trim().split('\n').map(line=>JSON.parse(line))
const path=label=>resolve(dir,'matrix-'+label+'.jsonl')
const reference=new Map(load(prior).map(r=>[key(r),r]))
assert.equal(reference.size,125)
const round=n=>Math.round(n*100)/100

// Count frames of simulated time, including the terminal tick just as playOut does.
// Keep integer tick counts so exact durations can be reconstructed at 15 Hz.
function windowStats() {
  let ticks=0, consecutive=0, longest=0, start=null, first=null, peak=0, at=null, sides=null
  return {
    record(t,a,b,active) {
      if(!active) { consecutive=0; return }
      ticks++
      first??=t
      if(++consecutive>longest) {longest=consecutive;start=t+1-longest}
      if(a+b>peak) {peak=a+b;at=t;sides=[a,b]}
    },
    finish() {
      return {ticks,first,longest,start,peak,at,sides,seconds:round(ticks/hz),continuous:round(longest/hz)}
    }
  }
}

function observe(b,general,pilot,job) {
  const trace=siege(b,general,pilot,job)
  const thousand=windowStats(), contested=windowStats()
  const early=new Uint16Array(2*cutoff)
  let peak=0,at=null,sides=null,at120
  let mobilizedAt=null,mobilizedTicks=0,mobilizedThousand=0,mobilizedContested=0
  return {
    step() {
      trace.step()
      const t=b.ticks, a=b.sides[0].count, c=b.sides[1].count, n=a+c
      if(n>peak) {peak=n;at=t;sides=[a,c]}
      thousand.record(t,a,c,n>=1000)
      contested.record(t,a,c,n>=1000 && a>=300 && c>=300)
      if(b.mobilizedUntil>0) {
        mobilizedAt??=t
        if(t/hz<b.mobilizedUntil) {
          mobilizedTicks++
          if(n>=1000) {
            mobilizedThousand++
            if(a>=300 && c>=300) mobilizedContested++
          }
        }
      }
      if(t<=cutoff) {
        early[2*t-2]=a
        early[2*t-1]=c
        if(t===cutoff || b.winner!==null) {
          at120={tick:t,peak,at,sides,thousand:thousand.finish(),contested:contested.finish(),
            counts:createHash('sha256').update(early.subarray(0,2*t)).digest('hex')}
        }
      }
    },
    finish() {
      assert.ok(at120)
      const extra=b.mobilizedUntil===undefined ? {} : {mobilizedUntil:round(b.mobilizedUntil),
        mobilizedAt,mobilizedTicks,mobilizedThousand,mobilizedContested}
      return {...trace.finish(),muster:{peak,at,sides,thousand:thousand.finish(),contested:contested.finish(),at120,...extra}}
    }
  }
}

const meadowWolves=(map,job)=>map==='meadow' && job.plan==='wolves' && job.band==='medium'
// The earlier +30000 sample was used with escorts. Keep those pairings, and
// report the previously unused +111000 seeds separately.
const harvestOffsets=[111000,30000]
const groups={
  '-late':[[...reference.values()].filter(r=>r.time>=390).length,(_,job)=>reference.get(key(job)).time>=390],
  '-meadow-wolves':[5,meadowWolves],
  '-rest':[95,(map,job)=>map!=='double' && !meadowWolves(map,job)],
  '-meadow':[25,map=>map==='meadow'],'-other':[100,map=>map!=='meadow'],
  '-single':[50,map=>map==='meadow'||map==='pass'],'-multi':[75,map=>map!=='meadow'&&map!=='pass'],
  '-double':[25,map=>map==='double'],'-pass':[25,map=>map==='pass'],
  '':[125,()=>true],
}
const flags=Object.keys(groups).filter(s=>s&&process.argv.includes('-'+s))
assert.ok(flags.length<=1)
const suffix=flags[0]??''
function select(jobs) {
  if(bastion && process.argv.includes('--holdout')) {
    assert.equal(suffix,'')
    assert.ok(['extra-before','extra-after','summarize'].includes(process.argv[2]))
    const extra=harvest ? harvestOffsets.flatMap(offset=>jobs.filter(j=>j.map==='meadow').map(j=>({...j,seed:j.seed+offset}))) :
      jobs.filter(j=>meadowWolves(j.map,j)).flatMap(j=>[10000,20000].map(offset=>({...j,seed:j.seed+offset})))
    assert.equal(extra.length,harvest?25*harvestOffsets.length:10)
    assert.ok(extra.every(j=>!reference.has(key(j))))
    if(harvest && process.argv[2]==='extra-after' && existsSync(path('extra-before'))) {
      const times=new Map(load(path('extra-before')).map(r=>[key(r),r.time]))
      // Resolve the previously longest battles first without changing the set of games.
      return extra.sort((x,y)=>(times.get(key(y))??0)-(times.get(key(x))??0))
    }
    return extra
  }
  const rows=jobs.filter(j=>groups[suffix][1](j.map,j))
  assert.equal(rows.length,groups[suffix][0])
  // Resolve the slow single-road cases early, to avoid a long tail of idle workers.
  const work=j=>{const r=reference.get(key(j));return r.time*r.peak}
  const priority=r=>{
    if(crossing) return reference.get(key(r)).time
    if(suffix==='-single' && [8576,8439].includes(r.seed)) return r.plan==='wolves' && r.band==='medium' ? 3 : 2
    if(suffix==='-double' && [8672,8261].includes(r.seed)) return r.seed===8672&&r.plan==='bombers' || r.seed===8261&&r.band==='expert' ? 3 : 2
    return Number(r.map==='meadow')
  }
  return rows.sort((a,b)=>priority(b)-priority(a) || work(b)-work(a))
}

const count=(rows,test)=>rows.filter(test).length
const sum=(rows,value)=>rows.reduce((n,r)=>n+value(r),0)
// Recover integer ticks before adding short overruns from many games.
const beyond=(rows,t)=>round(sum(rows,r=>Math.max(0,Math.round(r.time*hz)-t*hz))/hz)
const median=(rows,value)=>{
  const a=rows.map(value).sort((x,y)=>x-y)
  return a.length ? round((a[Math.floor((a.length-1)/2)]+a[Math.floor(a.length/2)])/2) : null
}
const seconds=(rows,value)=>median(rows,r=>value(r)/hz)

// The archived 120 s structures hash serializes full definitions, including localized tips.
// Keep both raw hashes. Count a structure-only difference separately from an observable
// difference in buildings, troops, orders, economics, effects or any other checkpoint data.
function withoutStructureHash(row) {
  const {fingerprint,hashes,...check}=row.check
  const {structures,...rest}=hashes
  return {...row,check:{...check,hashes:rest}}
}
const openingState=r=>[r.opening,r.aids,r.at45,r.check,r.frames[120],r.muster.at120]
function structureOnly(a,b) {
  return a.check.hashes.structures!==b.check.hashes.structures &&
    a.check.fingerprint!==b.check.fingerprint &&
    a.check.buildings.some(s=>['wolves','storms','meteors'].includes(s[3])) &&
    equal(openingState(withoutStructureHash(a)),openingState(withoutStructureHash(b)))
}

// Optional cross-check against the original local saves. Replace only translated
// descriptions in a deserialized copy, then require an exact match to the new digest.
async function verifyTips(rows) {
  const { BUILDS }=await import('../src/web/minigames/dragon-claw/content.ts')
  const digest=parts=>createHash('sha256').update(JSON.stringify(parts,(_,v)=>{
    if (v instanceof Set || v instanceof Map) return Array.from(v)
    if (typeof v==='number'&&!Number.isFinite(v)) return String(v)
    return v
  })).digest('hex')
  let checked=0
  for(const row of rows) {
    const old=reference.get(key(row))
    for(const x of [old,row]) assert.equal(x.check.fingerprint,digest(x.check.hashes))
    if(!structureOnly(old,row)) continue
    const save=resolve('.local-data/dragon-siege-checkpoints',row.plan+'-'+row.band+'-'+row.seed+'.bin.gz')
    const s=deserialize(gunzipSync(readFileSync(save))).battle.state
    assert.equal(digest([s.structs,s.slots]),old.check.hashes.structures,key(row)+' baseline save')
    for(const t of s.structs) if(t.def) t.def.tip=BUILDS.find(b=>b.id===t.def.id).tip
    assert.equal(digest([s.structs,s.slots]),row.check.hashes.structures,key(row)+' after updating tips')
    checked++
  }
  console.log('Verified tip-only digest changes',checked)
}

function check(rows,scope='',baseline=false) {
  const index=new Map(rows.map(r=>[key(r),r]))
  assert.equal(index.size,rows.length,'Duplicate matchup')
  assert.equal(index.size,groups[scope][0])
  for(const row of rows) {
    const {muster,...game}=row
    const id=key(game), old=reference.get(id)
    assert.ok(old,'Unknown matchup '+id)
    assert.ok(groups[scope][1](game.map,game),id)
    if(baseline) assert.deepEqual(flank?row:game,old,id+' baseline differs from previous run')
    // The fixed openings do not build rams during scouting. Only the meadow
    // meets the open-road condition; its earliest investment change is at 60s.
    if(flank && !bastion && !baseline) {
      assert.deepEqual(game.at45,old.at45,id+' changed first 45 seconds')
      assert.deepEqual(game.opening,old.opening,id+' changed opening buildings')
      const earlyAids=r=>r.aids.filter(([t])=>t<45)
      assert.deepEqual(earlyAids(game),earlyAids(old),id+' changed early orders')
      if(game.map!=='meadow') {
        const comparable=structureOnly(row,old)?withoutStructureHash:r=>r
        assert.deepEqual(comparable(row),comparable(old),id+' changed on a control map')
      }
    }
    assert.equal(game.peak,muster.peak,id)
    assert.equal(muster.peak,muster.sides[0]+muster.sides[1],id)
    assert.equal(muster.at120.tick,game.check.tick,id)
    assert.equal(muster.at120.tick,Math.min(cutoff,Math.round(game.time*hz)),id)
    assert.equal(game.burning,game.time>540,id)
    assert.equal(game.end.core[game.won?1-game.side:game.side],0,id)
    if(!game.burning) assert.equal(game.siege.lastHit,'assault',id)
    if(muster.mobilizedUntil>0) {
      assert.ok(muster.mobilizedAt>cutoff && muster.mobilizedAt/hz<muster.mobilizedUntil,id)
      assert.ok(muster.mobilizedContested<=muster.mobilizedThousand && muster.mobilizedThousand<=muster.mobilizedTicks,id)
    }
    for(const m of [muster,muster.at120]) {
      assert.equal(m.peak>=1000,m.thousand.ticks>0,id)
      assert.ok(m.contested.ticks<=m.thousand.ticks && m.contested.longest<=m.thousand.longest,id)
      if(m.contested.sides) assert.ok(Math.min(...m.contested.sides)>=300,id)
      for(const w of [m.thousand,m.contested]) {
        const ticks=m.tick??Math.round(game.time*hz)
        assert.ok(w.ticks<=ticks && w.ticks>=w.longest,id)
        assert.equal(w.seconds,round(w.ticks/hz),id)
        assert.equal(w.continuous,round(w.longest/hz),id)
        if(w.ticks) {
          assert.ok(w.first>0 && w.first<=w.start && w.start+w.longest-1<=ticks,id)
          assert.ok(w.peak>=1000 && w.peak<=m.peak && w.at>=w.first && w.at<=ticks,id)
          assert.equal(w.peak,w.sides[0]+w.sides[1],id)
        }
      }
    }
  }
  return index
}

// Splitting the maps lets an isolated meadow tuning pass run before the rest.
// Compare whole match keys and only assemble complete, disjoint result sets.
function merge(label) {
  assert.match(label,/^[a-z0-9-]+$/)
  const from=process.argv.find(t=>t.startsWith('--from='))?.slice(7)??label
  assert.match(from,/^[a-z0-9-]+$/)
  const parts=suffix==='-meadow-wolves'?['-meadow-wolves','-double','-rest']:
    ['-single','-multi'].includes(suffix)?['-single','-multi']:['-meadow','-other']
  const reuse=(flank && !bastion || harvest) && process.argv.includes('--reuse-other')
  if(reuse) assert.equal(parts[1],'-other','Only the meadow may change when reusing the other maps')
  const rows=[]
  for(const part of parts) {
    const split=reuse && part==='-other'
      ? [...reference.values()].filter(r=>groups[part][1](r.map)) : load(path(from+part))
    check(split,part,label==='before')
    rows.push(...split)
  }
  if(process.argv.includes('--replace-double')) {
    const patch=check(load(path(from+'-double')),'-double',label==='before')
    let replaced=0
    for(const [i,r] of rows.entries()) if(r.map==='double') {
      const match=patch.get(key(r))
      assert.deepEqual(match.check,r.check,key(r)+' pre-siege state')
      assert.deepEqual(match.muster.at120,r.muster.at120,key(r)+' pre-siege population')
      rows[i]=match
      replaced++
    }
    assert.equal(replaced,25)
  }
  const all=check(rows,'',label==='before')
  const ordered=[...reference.keys()].map(id=>all.get(id))
  writeFileSync(path(label),ordered.map(r=>JSON.stringify(r)).join('\n')+'\n')
  assert.deepEqual(load(path(label)),ordered)
  console.log('Combined',label,rows.length,'matchups')
}

function activity(rows,field) {
  const active=rows.filter(r=>r.muster[field].ticks)
  const ticks=r=>r.muster[field].ticks
  const longest=r=>r.muster[field].longest
  return {
    cases:active.length,firstMedian:seconds(active,r=>r.muster[field].first),
    before120:count(rows,r=>r.muster.at120[field].ticks),
    by360:count(active,r=>r.muster[field].first<=360*hz),
    by450:count(active,r=>r.muster[field].first<=450*hz),
    totalTicks:sum(rows,ticks),totalSeconds:round(sum(rows,ticks)/hz),
    meanSeconds:round(sum(rows,ticks)/hz/rows.length),medianSeconds:seconds(rows,ticks),
    whenActiveMedian:seconds(active,ticks),longestMedianWhenActive:seconds(active,longest),
    cumulative10:count(active,r=>ticks(r)>=10*hz),continuous10:count(active,r=>longest(r)>=10*hz),
    continuous30:count(active,r=>longest(r)>=30*hz),
    fraction:round(100*sum(rows,ticks)/sum(rows,r=>Math.round(r.time*hz))),
  }
}

function summary(rows) {
  const strikes=rows.flatMap(r=>r.orders)
  const called=rows.filter(r=>r.muster.mobilizedUntil>0)
  const p90=rows.map(r=>r.time).sort((x,y)=>x-y)[Math.ceil(.9*rows.length)-1]
  const first=rows.filter(r=>r.siege.firstCore.some(t=>t!==null))
  return {
    n:rows.length, wins:count(rows,r=>r.won),blueWins:count(rows,r=>r.won===(r.side===0)),
    fastWins:count(rows,r=>r.won && r.time<=120),
    medianTime:median(rows,r=>r.time),p90,over450:count(rows,r=>r.time>450),
    ...(harvest ? {maxTime:Math.max(...rows.map(r=>r.time)),over450Seconds:beyond(rows,450)} : {}),
    burning:count(rows,r=>r.burning),burnFinish:count(rows,r=>r.siege.lastHit==='burn'),
    medianPeak:median(rows,r=>r.peak),maxPeak:Math.max(...rows.map(r=>r.peak)),
    thousand:activity(rows,'thousand'),contested:activity(rows,'contested'),
    mobilized:called.length,medianMobilizedAt:seconds(called,r=>r.muster.mobilizedAt),
    thousandDuring:count(called,r=>r.muster.mobilizedThousand>0),
    contestedDuring:count(called,r=>r.muster.mobilizedContested>0),
    stalled:count(rows,r=>r.siege.longest>=120),medianIdle:median(rows,r=>r.siege.idle),
    medianFirstCore:median(first,r=>Math.min(...r.siege.firstCore.filter(t=>t!==null))),
    orders:strikes.length,withOrders:count(rows,r=>r.orders.length),
    ordersHit:count(strikes,o=>o.hits),ordersRaze:count(strikes,o=>o.razed),
    ordersBroken:count(strikes,o=>o.broken),
  }
}

function compareHoldout() {
  const pair=label=>{
    const rows=load(path(label))
    const jobs=select([...reference.values()])
    const index=new Map(rows.map(r=>[key(r),r]))
    assert.equal(rows.length,jobs.length)
    const ordered=jobs.map(j=>index.get(key(j)))
    for(const r of ordered){
      assert.ok(r,'Missing extra meadow match')
      assert.equal(r.end.core[r.won?1-r.side:r.side],0)
      assert.equal(r.peak,r.muster.peak)
      assert.equal(r.burning,r.time>540)
    }
    return ordered
  }
  const a=pair('extra-before'), b=pair('extra-after')
  const report={before:summary(a),after:summary(b)}
  if(harvest) {
    for(const [i,r] of a.entries()) {
      assert.equal(key(r),key(b[i]))
      // No opening in this suite sends a siege train before the scouting window closes.
      // Also compare the last whole-minute frame before the new 390-second rule.
      for(const t of [120,240,360]) assert.deepEqual(r.frames[t],b[i].frames[t],key(r)+' at '+t)
    }
    const comparePairs=(old,recent)=>{
      const paired=test=>count(old,(r,i)=>test(r,recent[i]))
      return {
        same:paired(equal),shorter:paired((x,y)=>x.time>y.time),longer:paired((x,y)=>x.time<y.time),
        flips:paired((x,y)=>x.won!==y.won),
        newThousand:paired((x,y)=>x.peak<1000 && y.peak>=1000),
        lostThousand:paired((x,y)=>x.peak>=1000 && y.peak<1000),
        newBurn:paired((x,y)=>!x.burning && y.burning),avoidedBurn:paired((x,y)=>x.burning && !y.burning)
      }
    }
    Object.assign(report,comparePairs(a,b))
    report.byOffset=harvestOffsets.map(offset=>{
      const matches=r=>reference.has(key({...r,seed:r.seed-offset}))
      const old=a.filter(matches), recent=b.filter(matches)
      assert.equal(old.length,25)
      return {offset,before:summary(old),after:summary(recent),...comparePairs(old,recent)}
    })
  }
  writeFileSync(resolve(dir,'matrix-extra-summary.json'),JSON.stringify(report,null,2)+'\n')
  console.log('Extra meadow seeds, blue wins, thousand, burn', ...[report.before,report.after].map(r=>
    [r.n,r.blueWins,r.thousand.cases,r.burning].join('/')))
}

async function compare() {
  const label=process.argv[3]?.startsWith('--')?'after':process.argv[3]??'after'
  assert.match(label,/^[a-z0-9-]+$/)
  const subset=rows=>rows.filter(r=>groups[suffix][1](r.map,r))
  const sample=name=>subset(load(path(suffix && existsSync(path(name+suffix)) ? name+suffix : name)))
  const old=flank?subset([...reference.values()]):sample('before'), recent=sample(label)
  check(old,suffix,true)
  const latest=check(recent,suffix)
  if(flank && !bastion && process.argv.includes('--checkpoints')) await verifyTips(recent)
  const plan=r=>r.plan+'-'+r.band
  const report={}
  const extra=flank?['meadow-medium','pass-medium','other-medium','other','attacking-blue','attacking-red']:[]
  if(bastion) extra.push('meadow-wolves','double-medium','double-blue','rest')
  if(crossing) extra.push('late')
  for(const group of ['all','medium','single','multi',...extra,...new Set(recent.map(plan)),...new Set(recent.map(r=>r.map))]) {
    const a=old.filter(r=>latest.has(key(r)) && (group==='all' || group===r.band || group===plan(r) ||
      group===r.map || groups['-'+group]?.[1](r.map,r) ||
      group==='double-blue' && r.map==='double' && r.side===0 && r.band==='medium' ||
      group==='attacking-blue' && r.side===0 && r.band==='medium' ||
      group==='attacking-red' && r.side===1 && r.band==='medium' ||
      group.endsWith('-medium') && r.band==='medium' && groups['-'+group.slice(0,-7)]?.[1](r.map,r)))
    if(!a.length) continue
    const b=a.map(r=>latest.get(key(r)))
    const paired=test=>count(a,r=>test(r,latest.get(key(r))))
    const early={
      state45:paired((x,y)=>equal(x.at45,y.at45)),
      aiAndArmy120:paired((x,y)=>equal(x.check,y.check)),
      population120:paired((x,y)=>equal(x.muster.at120,y.muster.at120)),
      changesByField:Object.fromEntries(Object.keys(a[0].check.hashes).map(field=>
        [field,paired((x,y)=>x.check.hashes[field]!==y.check.hashes[field])])),
      unchanged:paired((x,y)=>equal(openingState(x),openingState(y)))
    }
    const before=summary(a),after=summary(b)
    report[group]={before,after,early,
      newThousand:paired((x,y)=>x.peak<1000 && y.peak>=1000),
      lostThousand:paired((x,y)=>x.peak>=1000 && y.peak<1000),
      newContested:paired((x,y)=>!x.muster.contested.ticks && y.muster.contested.ticks),
      lostContested:paired((x,y)=>x.muster.contested.ticks && !y.muster.contested.ticks),
      newBurn:paired((x,y)=>!x.burning && y.burning),avoidedBurn:paired((x,y)=>x.burning && !y.burning),
      wonToLost:paired((x,y)=>x.won && !y.won),lostToWon:paired((x,y)=>!x.won && y.won),
      shorter:paired((x,y)=>x.time>y.time),longer:paired((x,y)=>x.time<y.time)}
    if(flank) {
      const blue=r=>r.won===(r.side===0)
      early.onlyStructureHashChanged=paired(structureOnly)
      early.observedSameAt120=early.unchanged+early.onlyStructureHashChanged
      Object.assign(report[group],{
        same:paired(equal),
        changedAt120:a.filter(r=>!equal(r.check,latest.get(key(r)).check)).map(key),
        changedObservableAt120:a.filter(r=>{
          const t=latest.get(key(r))
          return !equal(openingState(r),openingState(t)) && !structureOnly(r,t)
        }).map(key),
        blueToRed:paired((x,y)=>blue(x)&&!blue(y)),redToBlue:paired((x,y)=>!blue(x)&&blue(y)),
        late:[120,240,360,450,540].map(t=>{
          const at=rows=>{
            const frames=rows.map(r=>r.frames[t]).filter(Boolean)
            return {alive:frames.length,medianFront:median(frames,f=>f.front),blueAhead:count(frames,f=>f.front>42),
              bySide:[0,1].map(i=>({coreHit:count(frames,f=>f.damage[i].core),razed:median(frames,f=>f.armies[i].razed),
                troops:median(frames,f=>f.counts[i]),lost:median(frames,f=>f.lost[i])}))}
          }
          return {t,before:at(a),after:at(b)}
        })
      })
      for(const [rows,stats] of [[a,before],[b,after]]) {
        if(bastion) {
          stats.beforeAssault=rows.filter(r=>r.time<165).length
          stats.blueBeforeAssault=rows.filter(r=>blue(r) && r.time<165).length
          stats.coreHitsBy120=[0,1].map(i=>count(rows,r=>r.siege.firstCore[i]!==null && r.siege.firstCore[i]<=120))
          stats.armies=[120,240].map(t=>{
            const frames=rows.map(r=>r.frames[t]).filter(Boolean)
            return {t,active:frames.length,bySide:[0,1].map(i=>({
              secondLevel:count(frames,f=>f.armies[i].level>=2),
              medianCamps:median(frames,f=>f.armies[i].camps),
              medianEarned:median(frames,f=>f.armies[i].earned),
              ahead:count(frames,f=>f.armies[i].earned>f.armies[1-i].earned)
            }))}
          })
          if(crossing) {
            const orders=rows.flatMap(r=>r.orders.filter(q=>q.at>=390))
            stats.late={
              past390:count(rows,r=>r.time>=390),past480:count(rows,r=>r.time>480),maxTime:Math.max(...rows.map(r=>r.time)),
              lateSeconds:beyond(rows,390),over450Seconds:beyond(rows,450),burningSeconds:beyond(rows,540),
              originalOver450:count(rows,r=>reference.get(key(r)).time>450),
              stillOver450:count(rows,r=>r.time>450 && reference.get(key(r)).time>450),
              newOver450:count(rows,r=>r.time>450 && reference.get(key(r)).time<=450),
              orders:orders.length,withScouts:count(orders,q=>q.spotted>0),
              hits:count(orders,q=>q.hits>0),razed:count(orders,q=>q.razed>0),
            }
          }
        }
        stats.wyvernsBy120=count(rows,r=>r.check.buildings.some(t=>t[0]===0 && t[3]==='wyverns'))
        stats.bySide=[0,1].map(i=>{
          const orders=rows.flatMap(r=>r.orders.filter(o=>o.side===i))
          const earlyOrders=orders.filter(o=>o.until<=230)
          const refits=rows.flatMap(r=>r.refits.filter(q=>q[0]===i))
          const builds={}
          for(const [,,id] of refits) builds[id]=(builds[id]??0)+1
          return {orders:orders.length,hits:count(orders,o=>o.hits),razed:count(orders,o=>o.razed),
            broken:count(orders,o=>o.broken),builds,
            earlyOrders:earlyOrders.length,earlyHits:count(earlyOrders,o=>o.hits),
            batteryBy230:count(refits,q=>q[1]<230 && ['storms','meteors'].includes(q[2]))}
        })
      }
    }
    console.log(group,'identical opening',early.unchanged+'/'+a.length,...(flank?['only structure hash differs',early.onlyStructureHashChanged]:[]),
      'peak, 1000, contested, seconds, >450, burning, fire kills',
      [before,after].map(s=>[s.medianPeak,s.thousand.cases,s.contested.cases,s.medianTime,s.over450,s.burning,s.burnFinish].join(', ')).join(' -> '))
  }
  const name=label==='after'?'summary':label+'-summary'
  writeFileSync(resolve(dir,'matrix-'+name+suffix+'.json'),JSON.stringify(report,null,2)+'\n')
}

if (isMainThread && process.argv[2]==='merge') merge(process.argv[3]??'after')
else if (isMainThread && process.argv[2]==='summarize' && bastion && process.argv.includes('--holdout')) compareHoldout()
else if (isMainThread && process.argv[2]==='summarize') await compare()
else {
  let retained
  if(isMainThread && process.argv.includes('--resume')) {
    const label=process.argv[2]+suffix
    const file=existsSync(path(label+'-pending'))?path(label+'-pending'):path(label)
    retained=existsSync(file) && readFileSync(file,'utf8').trim() ? load(file) : []
    assert.equal(new Set(retained.map(key)).size,retained.length)
    for(const r of retained) assert.ok(r.muster && (reference.has(key(r)) || (bastion && process.argv.includes('--holdout'))))
    console.log('Continuing after',retained.length,'completed games.')
  }
  await runMatrix({entry:import.meta.url,directory:dir,observe,select,suffix,retained})
}
