// node --import tsx scripts/dragon-claw-rams.mjs before .local-data/dc-muster-base
// node --import tsx scripts/dragon-claw-rams.mjs after
// To update a complete pre-breach trial for changes after 230s:
// node --import tsx scripts/dragon-claw-rams.mjs after --late
// If the existing results already include single-road changes, update only Double City:
// node --import tsx scripts/dragon-claw-rams.mjs after --city-only
// node scripts/dragon-claw-rams.mjs summarize
// node --import tsx scripts/dragon-claw-rams.mjs before .local-data/dc-flank-base --flank
// node --import tsx scripts/dragon-claw-rams.mjs trial --flank --escort-only
// node --import tsx scripts/dragon-claw-rams.mjs second --flank --escort-only
// node --import tsx scripts/dragon-claw-rams.mjs after --flank --meadow
// node --import tsx scripts/dragon-claw-rams.mjs after --flank
// node scripts/dragon-claw-rams.mjs summarize --flank
// Bastion reads the prior release's 75 battles directly. Named trials stay local.
// node --import tsx scripts/dragon-claw-rams.mjs v1 --bastion --focus
// node --import tsx scripts/dragon-claw-rams.mjs v2 --bastion --city-only
// node --import tsx scripts/dragon-claw-rams.mjs after --bastion
// node scripts/dragon-claw-rams.mjs summarize --bastion
// New seeds on 10 escort openings and 10 additional city assaults.
// node --import tsx scripts/dragon-claw-rams.mjs before .local-data/dc-bastion-base --bastion --holdout
// node --import tsx scripts/dragon-claw-rams.mjs after --bastion --holdout
// node scripts/dragon-claw-rams.mjs summarize --bastion --holdout
// Use --validation or --confirm in place of --holdout for all 25 escort
// matchups on seeds +30000 (development) or +60000 (final evaluation).
// When only the follow-up to mixed or city interceptions changed, retest
// every such battle reaching that threshold and verify the opening snapshots:
// node --import tsx scripts/dragon-claw-rams.mjs trial --bastion --escort-after=300
// Crossing compares all four Bastion samples (145 battles) without replaying that release.
// node --import tsx scripts/dragon-claw-rams.mjs v1 .local-data/dc-crossing-v1 --crossing --focus-crossings
// node --import tsx scripts/dragon-claw-rams.mjs after --crossing
// node --import tsx scripts/dragon-claw-rams.mjs before .local-data/dc-crossing-base --crossing --fresh
// node --import tsx scripts/dragon-claw-rams.mjs after --crossing --fresh
// After a change confined to tracking escorts when a second siege yard opens:
// node --import tsx scripts/dragon-claw-rams.mjs after --crossing --second-yard
// node scripts/dragon-claw-rams.mjs summarize --crossing
// node scripts/dragon-claw-rams.mjs summarize --crossing --fresh
// Harvest pairs all 33 Jin Sui games in Crossing and tracks the counterattack.
// node --import tsx scripts/dragon-claw-rams.mjs before .local-data/dc-harvest-base --harvest
// node --import tsx scripts/dragon-claw-rams.mjs after --harvest
// node scripts/dragon-claw-rams.mjs summarize --harvest
// Add --fresh to those three commands to use the 20 new two-map escorts.
// If only the meadow disruption changed, replay every battle reaching
// its start in either version and verify the unaffected records:
// node --import tsx scripts/dragon-claw-rams.mjs after --harvest --meadow-late
import assert from 'node:assert/strict'
import { appendFileSync, constants, copyFileSync, existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { isMainThread, parentPort, Worker, workerData } from 'node:worker_threads'
import { BlueColumn } from './dragon-claw-blue.mjs'

const harvest = isMainThread ? process.argv.includes('--harvest') : workerData.harvest
const crossing = isMainThread && (harvest || process.argv.includes('--crossing'))
const fresh = crossing && process.argv.includes('--fresh')
const meadowLate = isMainThread && process.argv.includes('--meadow-late')
if (meadowLate) assert.ok(harvest && !fresh,'Use the main --harvest set')
const recheckYards = isMainThread && process.argv.includes('--second-yard')
if (recheckYards) assert.ok(crossing && !harvest,'Use --crossing')
const bastion = isMainThread ? crossing || process.argv.includes('--bastion') : workerData.bastion
const holdout = bastion && process.argv.includes('--holdout')
const validation = bastion && process.argv.includes('--validation')
const confirm = bastion && process.argv.includes('--confirm')
assert.ok([crossing,holdout,validation,confirm].filter(Boolean).length <= 1, 'Select one set of seeds')
if (process.argv.includes('--fresh') || process.argv.includes('--focus-crossings')) assert.ok(crossing,'Use --crossing')
const offset = confirm ? 60000 : validation ? 30000 : holdout ? 10000 : 0
const series = fresh ? 'fresh-' : confirm ? 'confirm-' : validation ? 'validation-' : holdout ? 'holdout-' : ''
const flank = bastion || (isMainThread ? process.argv.includes('--flank') : workerData.flank)
const version = harvest ? 'harvest' : crossing ? 'crossing' : bastion ? 'bastion' : flank ? 'flank' : 'muster'
const folder = resolve('games/dragon-claw/balance',version)
const priorSets = new Map([[0,''], [10000,'holdout-'], [30000,'validation-'], [60000,'confirm-']])
function file(tag) {
  if (crossing) {
    if (tag==='before' || tag==='after') return resolve(folder,'ram-'+series+tag+'.jsonl')
    return resolve('.local-data/dc-'+version+'-ram-'+series+tag+'.jsonl')
  }
  if (bastion) {
    if (series && ['before','after'].includes(tag)) return resolve(folder,'ram-'+series+tag+'.jsonl')
    if (tag==='before') return resolve(folder,'../flank/ram-after.jsonl')
    if (tag!=='after') return resolve('.local-data/dc-bastion-ram-'+series+tag+'.jsonl')
  }
  if (flank && ['trial','second'].includes(tag)) return resolve('.local-data/dc-flank-ram-'+tag+'.jsonl')
  if (!flank && ['first','single'].includes(tag)) return resolve('.local-data/dc-muster-ram-'+tag+'.jsonl')
  return resolve(folder,'ram-'+tag+'.jsonl')
}
const maps = ['bridges','fork','pass','double','meadow']
const styles = ['rush','fort','sky','feint','trade']
const plans = flank ? ['escort','double','pure'] : ['double','pure']
const round = value => Math.round(value * 100) / 100
const jobs = []
const crossingMaps = ['bridges','fork']
const transitionSeconds = [120,135,150,165,175,200]
const onCrossing = job=>job.plan==='escort' && crossingMaps.includes(job.map)
const seedSets = harvest ? (fresh ? Array.from({length:10},(_,i)=>150000 + i*30000) : [...priorSets.keys(),90000,120000])
  : fresh ? [90000,120000] : crossing ? [...priorSets.keys()] : [offset]
// The same free battles as dragon-claw-matrix, with only the player's opening changed.
for (const shift of seedSets) {
  for (const [i, map] of maps.entries()) for (const [j, style] of styles.entries()) {
    if (harvest && style!=='trade') continue
    const seed = 8001 + 41*i + 137*((j-i+5)%5) + shift
    for (const plan of plans) {
      if (shift>=30000 && plan!=='escort') continue
      // Two different maps per commander. Each map faces two escort openings.
      if (shift===10000 && (plan==='escort' ? j!==i && j!==(i+2)%5 : map!=='double')) continue
      const job = { map, seed, side:0, band:'medium', general:'red-'+style, plan }
      if (shift<90000 || onCrossing(job)) jobs.push(job)
    }
  }
}
if (crossing) assert.equal(jobs.length,fresh ? 20 : harvest ? 33 : 145)
// Do not substitute baseline results for untested openings in a short trial.
const subsets = {
  '--focus-crossings': onCrossing,
  '--focus': j=>j.plan==='escort'||j.map==='double',
  '--city-only': j=>j.map==='double',
  '--escort-only': j=>j.plan==='escort',
  '--meadow': j=>j.map==='meadow',
}
const filters = bastion ? Object.keys(subsets).filter(k=>process.argv.includes(k)) : []
if (series) assert.equal(filters.length,0,'Run the complete set of additional seeds')
assert.ok(filters.length<=1, 'Choose one subset')
const subset = filters.length ? jobs.filter(subsets[filters[0]]) : jobs
if (filters.includes('--focus-crossings')) assert.equal(subset.length,harvest ? 10 : 34)

// The pure formation from siege/blue-development is now BlueColumn's combined plan.
const openings = {pure:'combined', double:'column', escort:'escort'}

// Only for the escort opening. Use the observed road nearest to the soldier,
// as in the commander's scouting, never the intended route of the camp.
function convoy(b) {
  const units = new Map()
  const events = {ram:{},wolf:{},together:{},samples:[]}
  const roads = b.field.lanes
  const pressure = roads.map(()=>({ram:0,wolf:0}))
  const time = () => round(b.time)
  return {
    events,
    born(i,type) {
      if (type !== 'wolf' && type !== 'ram') return
      units.set(i,type)
      events[type].spawn ??= time()
    },
    lost(i) { units.delete(i) },
    step() {
      if (b.ticks>1800) return
      for (const p of pressure) p.ram = p.wolf = 0
      for (const [i,type] of units) {
        const e = events[type]
        if (b.x[i] >= 42) e.cross ??= time()
        if (b.fighting[i] && b.mark[i] >= 0 && b.target[i] < 0) {
          e.structure ??= time()
          if (b.mark[i]===b.sides[1].core.id) e.core ??= time()
        }
        if (Math.abs(b.x[i]-42)>21) continue
        e.enter ??= time()
        let lane = 0
        for (let j=1;j<roads.length;j++) {
          if (Math.abs(roads[j].way[0][1]-b.y[i]) < Math.abs(roads[lane].way[0][1]-b.y[i])) lane = j
        }
        pressure[lane][type]++
      }
      for (const [lane,{ram,wolf}] of pressure.entries()) {
        for (const [r,w] of [[1,1],[1,4],[2,4],[2,8]]) if (ram>=r && wolf>=w)
          events.together[r+'+'+w] ??= [time(),lane]
      }
      if (b.ticks%75===0 && b.ticks<=900)
        events.samples.push([time(), round(b.front-42), ...pressure.map(p=>[p.ram,p.wolf])])
    }
  }
}

function observe(b, enemy, plan) {
  const escort = plan==='escort' ? convoy(b) : null
  const opening = [], losses = [], coreHit = [null,null], damage = [0,0]
  const live = new Set(), engaged = new Set()
  const rams = {made:0, lost:0, engaged:0, intercepted:0, firstContact:null}
  const time = () => round(b.time)
  const spawn = b.spawn.bind(b), slay = b.slay.bind(b), batter = b.batter.bind(b), raze = b.raze.bind(b)
  const gateRepairs = []
  if (bastion) {
    const repair = b.repair.bind(b)
    b.repair = s => {
      const gold = b.sides[s.side].gold
      const refusal = repair(s)
      if (refusal===null && s.kind==='gate' && s.side===1 && b.ticks<1800)
        gateRepairs.push([time(),s.id,s.x,s.y,round(gold-b.sides[1].gold)])
      return refusal
    }
  }
  // Only observe actual spawns. Each index can be reused after death. A ram has
  // reached a structure once it attacks one, even if a shield absorbs the hit.
  b.spawn = (...args) => {
    const i = spawn(...args)
    if (i>=0 && args[1]===0) escort?.born(i,args[0])
    if (i >= 0 && args[0] === 'ram' && args[1] === 0) {
      live.add(i)
      rams.made++
    }
    return i
  }
  function contact(i) {
    if (b.fighting[i] && b.mark[i] >= 0 && b.target[i] < 0 && !engaged.has(i)) {
      rams.engaged++
      engaged.add(i)
      rams.firstContact ??= time()
    }
  }
  b.slay = (i, reward) => {
    escort?.lost(i)
    if (live.delete(i)) {
      contact(i)
      if (!engaged.delete(i)) rams.intercepted++
      rams.lost++
    }
    return slay(i, reward)
  }
  b.batter = (s, ...args) => {
    const hp = s.hp
    const result = batter(s, ...args)
    if (s.kind === 'core' && hp > s.hp) {
      coreHit[s.side] ??= time()
      damage[s.side] += hp - s.hp
    }
    return result
  }
  b.raze = (s, enemy) => {
    if (s.kind !== 'core' && enemy && b.ticks <= 1800) {
      losses.push([time(),s.side,s.def?.id ?? s.kind,s.slot])
    }
    return raze(s,enemy)
  }
  for (const action of ['summon','build','upgrade','besiege']) {
    const execute = b[action].bind(b)
    b[action] = (first,...args) => {
      const result = execute(first,...args)
      if (result === null && (b.ticks < 1800 || action === 'besiege')) {
        const target = typeof first === 'number' ? [first] : [first.side,first.slot]
        opening.push([time(),action,...target,...args])
      }
      return result
    }
  }
  let at45, at90, at120, ramScreen, escortScreen, inner, furthest = 0
  const defense = []
  const transition = { frames:[] }
  const state = () => ({
    time:time(), advance:round(b.front - 42), furthest:round(furthest),
    core:b.sides.map(s=>round(100 * s.core.hp/s.core.max)), firstCore:[...coreHit], coreDamage:damage.map(round),
    level:b.sides.map(s=>s.core.level), ruined:b.sides.map(s=>s.stats.ruined),
    razed:b.sides.map(s=>s.stats.razed), counts:b.sides.map(s=>s.count),
    lost:b.sides.map(s=>s.stats.lost), spent:b.sides.map(s=>round(s.stats.spent)),
    rams:{...rams, alive:live.size},
  })
  return {
    step() {
      escort?.step()
      if (harvest) {
        const order = enemy.muster
        if (order) transition.muster ??= {start:round(order.start), lane:order.lane, order:order.order, price:order.price}
        if (b.ticks%75===0 && transitionSeconds.includes(b.ticks/15)) {
          transition.frames.push({time:time(),advance:round(b.front-42),sides:b.sides.map((s,side)=>({
            count:s.count, core:s.core.level, gold:round(s.gold), earned:round(s.stats.earned),
            sites:b.slots[side].map(({struct})=>struct ? [struct.def.id,struct.level,struct.lane] : null),
          }))})
        }
      }
      for (const i of live) contact(i)
      const screen = enemy.screen
      if (bastion && screen?.inner!==undefined) inner ??= [time(),screen.inner]
      if (bastion && b.ticks<=1800 && b.ticks%75===0) {
        const lanes = b.field.lanes.map(()=>0)
        for (const camp of b.structs)
          if (camp.side===1 && camp.kind==='camp' && camp.alive) lanes[camp.lane]++
        defense.push([time(),screen?.lane ?? null,...lanes])
      }
      if (screen?.escort) {
        escortScreen ??= {lane:screen.lane, ready:round(screen.ready)}
        if (screen.active) escortScreen.active = true
      } else if (screen?.rams) {
        ramScreen ??= {lane:screen.lane, ready:round(screen.ready)}
        if (screen.active) ramScreen.active = true
      }
      furthest = Math.max(furthest, b.front - 42)
      if (b.ticks === 675) at45 = state()
      if (b.ticks === 1350) at90 = state()
      if (b.ticks === 1800) at120 = state()
      return false
    },
    finish() {
      const end = state()
      return {at45:at45 ?? end, at90:at90 ?? end, at120:at120 ?? end, end, opening, losses,
        ...(harvest && {transition}),
        ...(bastion && {defense,gateRepairs,...(inner && {inner})}),
        ...(escort && {convoy:escort.events}),
        ...(escortScreen && {escortScreen}),
        ...(ramScreen && {ramScreen})}
    }
  }
}

async function worker() {
  const load = id => import(pathToFileURL(resolve(workerData.root,'src/web/minigames/dragon-claw/'+id+'.ts')).href)
  const { Battle, BURNING } = await load('engine')
  const { Commander, playOut } = await load('commander')
  const { freeBattle } = await load('levels')
  for (const job of workerData.jobs) {
    const { seed, general, plan } = job
    const spec = freeBattle({...job,mirror:false,twist:'none'}, seed)
    const battle = new Battle(spec.config,seed)
    const enemy = new Commander(battle,1,{general,seed,wit:spec.wit,doctrine:spec.doctrine})
    const pilot = new Commander(battle,0,{seed:seed+17,wit:1,steward:true})
    // The in-game dispatch panel keeps only the last 16 entries. Record
    // all reports for an audit without changing the panel or the AI's memory.
    const records = new Map()
    if (bastion) for (const actor of [enemy,pilot]) {
      const report = actor.report.bind(actor), entries = actor.reports.slice()
      records.set(actor,entries)
      actor.report = (...args)=>{
        report(...args)
        entries.push(actor.reports.at(-1))
      }
    }
    const player = new BlueColumn(battle,0,pilot,openings[plan])
    const trace = observe(battle,enemy,plan)
    const result = playOut(battle,[enemy,player],1000,trace.step)
    assert.notEqual(result.winner,null)
    const reports = c => (records.get(c) ?? c.reports).map(r=>[round(r.time),r.phase,r.lane,r.text.zh,...(bastion && r.gate ? [r.gate] : [])])
    const row = {...job,won:result.winner === 0,time:round(result.time),peak:result.peak,
      burning:result.time > BURNING,lanes:player.lanes,handoff:player.handoff,
      ...(bastion && result.time>BURNING && {
        lastHit:battle.sides[1-result.winner].core.hurtAt===result.time?'assault':'burn',
      }),
      signals:reports(enemy),pilot:reports(pilot),...trace.finish()}
    validate(row)
    parentPort.postMessage(row)
  }
}

function validate(r) {
  assert.equal(r.end.core[r.won ? 1 : 0], 0)
  assert.equal(r.at120.time, Math.min(r.time,120))
  for (const f of [r.at45,r.at90,r.at120,r.end]) {
    const {made,lost,alive,engaged,intercepted} = f.rams
    assert.equal(made,lost+alive)
    assert.ok(intercepted <= lost && intercepted + engaged <= made)
  }
  assert.equal(r.losses.filter(l=>l[1]===1).length,r.at120.razed[0])
  assert.equal(r.losses.filter(l=>l[1]===0).length,r.at120.razed[1])
  for (const screen of [r.ramScreen,r.escortScreen].filter(Boolean)) {
    const watch = r.signals.find(s=>s[1]==='watch')
    assert.equal(watch[2],screen.lane)
    if (screen.active) {
      const counter = r.signals.find(s=>s[1]==='counter')
      assert.ok(counter[0]>=screen.ready && counter[0]>watch[0])
    }
  }
}

const lateChange = row => ['pass','meadow','double'].includes(row.map) && row.time >= 230
const cityChange = row => row.map==='double' && row.time >= 230
const sameGame = (a,b) => a.seed === b.seed && a.plan === b.plan
const encode = rows => rows.map(row=>JSON.stringify(row)+'\n').join('')

// All purchases before 120s are logged. A replacement after a yard was
// destroyed also counts here, so the replay set errs on the side of inclusion.
function secondYard(row) {
  return row.opening.filter(o=>o[1]==='build' && o[2]===0 && o[4]==='rams')[1]?.[0]
}

function revisitYards(row) {
  if (row.plan==='double' && crossingMaps.includes(row.map)) return true
  if (!row.escortScreen) return false
  const end = row.signals.find(s=>s[1]==='release')?.[0] ?? row.time
  return end>=120 || secondYard(row)<=end
}

function verifyYards(history,updated) {
  for (const [i,r] of history.entries()) {
    const next = updated[i]
    assert.ok(sameGame(r,next))
    if (!revisitYards(r)) {
      assert.deepEqual(next,r)
      continue
    }
    assert.equal(secondYard(next),secondYard(r))
    const until = secondYard(r) ?? 120
    for (const key of ['opening','signals','pilot','losses','defense','gateRepairs']) {
      const early = row=>row[key].filter(o=>o[0]<until)
      assert.deepEqual(early(next),early(r))
    }
  }
}

// Reuse a control game only if a mixed screen was impossible. The first alarm
// locks the threat, and after release or 75s the general stops scouting.
function checkControl(row) {
  const wolfCamp = row.opening.find(([,action,side,,id])=>action==='build' && side===0 && id==='wolves')
  assert.ok(!row.escortScreen)
  if (row.plan==='pure') {
    assert.ok(!wolfCamp || wolfCamp[0]>75)
  } else {
    assert.equal(row.plan,'double')
    const watch = row.signals.find(s=>s[1]==='watch')
    assert.ok(row.ramScreen?.active && watch && (!wolfCamp || watch[0]<wolfCamp[0]))
  }
}

async function retainClosedMaps(root) {
  const load = name=>import(pathToFileURL(resolve(root,'src/web/minigames/dragon-claw/'+name+'.ts')).href)
  const { Battle } = await load('engine')
  const { freeBattle } = await load('levels')
  const saved = loadRun('second'), baseline = loadRun('before')
  for (const map of maps) {
    const job = saved.find(r=>r.map===map)
    const spec = freeBattle({...job,mirror:false,twist:'none'},job.seed)
    const probe = new Battle(spec.config,job.seed)
    assert.equal(probe.openApproach,map==='meadow',map)
  }
  return saved.filter((r,i)=>{
    if (r.map==='meadow') return false
    if (r.plan==='escort') assert.ok(r.escortScreen, 'Missing escort trial')
    else {
      assert.deepEqual(r,baseline[i])
      checkControl(r)
    }
    return true
  })
}

async function run(label,root) {
  assert.match(label,/^[a-z0-9-]+$/)
  mkdirSync(folder,{recursive:true})
  if (bastion) {
    if (!series && !harvest) assert.notEqual(label,'before','The previous release is read-only')
    else if (label==='before') assert.notEqual(resolve(root),resolve('.'),'Supply a baseline snapshot')
    assert.ok(!['before','after'].includes(label) || subset===jobs,'Use a trial label for subsets')
    assert.ok(!process.argv.includes('--late'))
    mkdirSync('.local-data',{recursive:true})
    const target = file(label+'-pending')
    const threshold = process.argv.find(arg=>arg.startsWith('--escort-after='))
    const after = Number(threshold?.split('=')[1])
    if (threshold) assert.ok(label!=='before' && !filters.length && Number.isFinite(after) && after>=120)
    if (recheckYards) assert.ok(!threshold && !filters.length && label!=='before')
    if (meadowLate) assert.ok(!threshold && !filters.length && label==='after')
    const history = threshold || recheckYards || meadowLate ? loadRun('after') : []
    const original = meadowLate ? loadRun('before') : []
    const meadows = [...original,...history].filter(r=>r.map==='meadow' && r.time>=390)
    const affected = meadowLate ? r=>meadows.some(m=>sameGame(r,m)) : recheckYards ? revisitYards :
      row=>(row.escortScreen?.active || row.map==='double' && row.ramScreen?.active) && row.time>=after
    if (recheckYards) console.log('Replaying after second yard change:',history.filter(affected).map(r=>[r.seed,r.plan]))
    if (meadowLate) console.log('Replaying late meadow battles:',history.filter(affected).map(r=>[r.seed,r.plan]))
    const rows = process.argv.includes('--resume') ? readFileSync(target,'utf8').trim().split('\n').filter(Boolean).map(JSON.parse) :
      history.filter(r=>!affected(r))
    const pending = subset.filter(job=>!rows.some(r=>sameGame(r,job)))
    assert.equal(pending.length+rows.length,subset.length)
    await simulate(root,pending,rows,target)
    assert.equal(rows.length,subset.length)
    // Compare both histories after serialization. An omitted upgrade path in
    // a command array is encoded as null on disk.
    if (threshold) verifyLate(history,loadRun(label+'-pending'),affected,after)
    if (recheckYards) verifyYards(history,loadRun(label+'-pending'))
    if (meadowLate) {
      const updated = loadRun(label+'-pending')
      // Preserve every battle outside this retest byte for byte. Also check
      // the controls against the old release, excluding multi-gate convoys
      // where Jin Sui now makes different decisions during the opening.
      const control = r=>!crossingMaps.includes(r.map) || r.plan==='pure'
      verifyLate(history,updated,affected,390)
      verifyLate(original.filter(control),updated.filter(control),affected,390)
    }
    renameSync(target,file(label))
    summarize(label==='before'?['before']:['before',label])
    return
  }
  if (flank && process.argv.includes('--escort-only')) mkdirSync('.local-data',{recursive:true})
  const out = file(label)
  const city = process.argv.includes('--city-only')
  const late = city || process.argv.includes('--late')
  const meadow = process.argv.includes('--meadow')
  if (meadow) assert.ok(flank && !late && label==='after' && !process.argv.includes('--escort-only'))
  const archive = city ? 'single' : 'first'
  const affected = city ? cityChange : lateChange
  if (late) {
    assert.equal(label,'after')
    if (!existsSync(file(archive))) {
      loadRun('after')
      copyFileSync(out,file(archive),constants.COPYFILE_EXCL)
    }
  }
  const rows = meadow ? await retainClosedMaps(root) : late ? loadRun(archive).filter(r=>!affected(r)) : []
  if (flank && (label==='before' || process.argv.includes('--escort-only'))) {
    const previous = readFileSync(resolve(folder,'../muster/ram-after.jsonl'),'utf8').trim().split('\n').map(s=>JSON.parse(s))
    assert.equal(previous.length,50)
    previous.forEach(validate)
    rows.push(...previous)
  }
  const pending = jobs.filter(job=>!rows.some(r=>sameGame(r,job)))
  assert.equal(pending.length + rows.length, jobs.length)
  const target = late || meadow ? file('pending') : out
  if (late || meadow) console.log('Retained',rows.length,'replaying',pending.length)
  await simulate(root,pending,rows,target)
  assert.equal(rows.length,jobs.length)
  if (late) {
    verifyLate(loadRun(archive),loadRun('pending'),affected)
    renameSync(target,out)
  } else if (meadow) {
    loadRun('pending')
    renameSync(target,out)
  }
}

async function simulate(root,pending,rows,target) {
  writeFileSync(target,encode(rows))
  // Alternate openings between workers so both queues contain short and long games.
  const workers = process.argv.includes('--serial') || pending.length<2 ? 1 : process.argv.includes('--three') ? 3 : 2
  await Promise.all(Array.from({length:workers},(_,index)=>new Promise((done,fail)=>{
    const queue = pending.filter((_,i)=>(i+Math.floor(i/workers))%workers === index)
    const thread = new Worker(new URL(import.meta.url), {execArgv:['--import','tsx'],workerData:{root,flank,bastion,harvest,jobs:queue}})
    thread.on('message',row=>{
      rows.push(row)
      appendFileSync(target,JSON.stringify(row)+'\n')
      console.log(rows.length,row.plan,row.map,row.general,row.won?'win':'loss',row.time)
    })
    thread.on('error',fail)
    thread.on('exit',code=>code?fail(Error('Worker exit '+code)):done())
  })))
  rows.sort((a,b)=>a.seed-b.seed || a.plan.localeCompare(b.plan))
  writeFileSync(target,encode(rows))
}

const count = (rows,p) => rows.filter(p).length
const total = (rows,fn) => round(rows.reduce((n,r)=>n+fn(r),0))
function median(rows,fn) {
  if (!rows.length) return null
  const a = rows.map(fn).sort((x,y)=>x-y)
  return round((a[Math.floor(a.length/2)] + a[Math.floor((a.length-1)/2)])/2)
}

function milestones(rows) {
  const timing = fn => {
    const observed = rows.filter(r=>Number.isFinite(fn(r)))
    return {n:observed.length, medianSeconds:median(observed,fn)}
  }
  const pair = r=>r.convoy.together['2+4']?.[0]
  const first = r=>r.at120.firstCore[1]
  const formation = who=>Object.fromEntries(['spawn','cross','structure','core'].map(key=>
    [key,timing(r=>r.convoy[who][key])]))
  return {
    ram:formation('ram'), wolf:formation('wolf'),
    stable:timing(r=>r.opening.find(o=>o[1]==='build' && o[2]===0 && o[4]==='wolves')?.[0]),
    twoRamsFourWolves:timing(pair),
    secondsUntilWolfCrossing:timing(r=>r.convoy.wolf.cross-pair(r)),
    secondsUntilFirstCoreHit:timing(r=>first(r)===null ? null : first(r)-pair(r)),
    wolfAtFirstHit:count(rows,r=>r.convoy.wolf.core===first(r)),
    ramAtFirstHit:count(rows,r=>r.convoy.ram.core===first(r)),
    interceptBeforeCrossing:count(rows,r=>r.signals.find(s=>s[1]==='counter')?.[0]<r.convoy.wolf.cross),
    bombCampBefore60:count(rows,r=>r.opening.some(o=>o[1]==='build' && o[2]===1 && o[4]==='bombers' && o[0]<60)),
    twoSummonsDuringCounter:count(rows,r=>{
      const active = r.signals.find(s=>s[1]==='counter')?.[0]
      const released = r.signals.find(s=>s[1]==='release')?.[0] ?? r.time
      return count(r.opening,o=>o[1]==='summon' && o[2]===1 && o[0]>=active && o[0]<released)>=2
    }),
  }
}

function sample(rows) {
  const victories = rows.filter(r=>r.won)
  const counter = rows.filter(r=>r.ramScreen?.active || r.escortScreen?.active)
  const phase = (r,id) => r.signals.find(s=>s[1] === id)
  const firstHit = rows.filter(r=>r.at120.firstCore[1] !== null)
  const intercepted = total(rows,r=>r.at120.rams.intercepted)
  const engaged = total(rows,r=>r.at120.rams.engaged)
  const drake = r=>r.opening.find(o=>o[1]==='build' && o[2]===1 && o[4]==='drakes')?.[0]
  return {
    n:rows.length, wins:victories.length, wonUnder120:count(victories,r=>r.time<120),
    wonUnder165:count(victories,r=>r.time<165),
    medianSeconds:median(rows,r=>r.time), medianWinSeconds:median(victories,r=>r.time),
    burning:count(rows,r=>r.burning), siege:count(rows,r=>r.opening.some(o=>o[1]==='besiege')),
    medianPeak:median(rows,r=>r.peak),
    ...(bastion && {thousand:count(rows,r=>r.peak>=1000),
      long:count(rows,r=>r.time>450),
      redFirstCore:count(rows,r=>r.at120.level[1]===1),
      redThirdCore:count(rows,r=>r.at120.level[1]>=3),
      drakesBefore60:count(rows,r=>drake(r)<60),
      drakesBefore120:count(rows,r=>drake(r)<120),
      drakesDuringScreen:count(rows,r=>drake(r)>=phase(r,'counter')?.[0] &&
        drake(r)<(phase(r,'release')?.[0] ?? r.time)),
      blueFourthCore:count(rows,r=>r.at120.level[0]>=4),
      redOverHalfAt90:count(rows,r=>r.time>=90 && r.at90.advance<0),
      lostAfterRedAdvance:count(rows,r=>r.time>=90 && r.at90.advance<0 && !r.won),
      city:cityStats(rows.filter(r=>r.map==='double'))}),
    at120:{
      blueAdvance:[45,90,120].map(sec=>median(rows,r=>r['at'+sec].advance)),
      furthest:median(rows,r=>r.at120.furthest),
      redLostStructures:total(rows,r=>r.at120.razed[0]), blueLostStructures:total(rows,r=>r.at120.razed[1]),
      redSitesRazed:total(rows,r=>count(r.losses,l=>l[1]===1 && l[3]>=0)),
      blueSitesRazed:total(rows,r=>count(r.losses,l=>l[1]===0 && l[3]>=0)),
      redLostSites:total(rows,r=>r.at120.ruined[1]), blueLostSites:total(rows,r=>r.at120.ruined[0]),
      redLostAtLeastOne:count(rows,r=>r.at120.ruined[1]>0), blueLostAtLeastOne:count(rows,r=>r.at120.ruined[0]>0),
      redCoreHits:firstHit.length, medianFirstRedCoreHit:median(firstHit,r=>r.at120.firstCore[1]),
      redCorePercent:median(rows,r=>r.at120.core[1]), blueCorePercent:median(rows,r=>r.at120.core[0]),
      redCoreDamage:total(rows,r=>r.at120.coreDamage[1]),
      rams:total(rows,r=>r.at120.rams.made), engaged, intercepted,
      interceptPercent:engaged+intercepted ? round(100*intercepted/(intercepted+engaged)) : null
    },
    screen:{
      watch:count(rows,r=>r.ramScreen || r.escortScreen),counter:counter.length,
      release:count(counter,r=>phase(r,'release')),
      ...(flank && {escort:count(rows,r=>r.escortScreen),double:count(rows,r=>r.ramScreen)}),
      medianWatch:median(counter,r=>phase(r,'watch')[0]),
      medianCounter:median(counter,r=>phase(r,'counter')[0]),
    },
    ...(rows[0].plan==='escort' && {convoy:milestones(rows)}),
    losses:rows.filter(r=>!r.won).map(r=>[r.seed,r.map,r.general,r.time]),
    byMap:maps.map(map=>count(victories,r=>r.map===map)),
    byStyle:styles.map(style=>count(victories,r=>r.general==='red-'+style)),
  }
}

function cityStats(rows) {
  const breached = rows.map(r=>r.losses.filter(l=>l[1]===1 && l[2]==='gate').map(l=>l[0]))
  return {
    n:rows.length,
    wins:count(rows,r=>r.won),
    wonUnder120:count(rows,r=>r.won && r.time<120),
    wonUnder165:count(rows,r=>r.won && r.time<165),
    medianSeconds:median(rows,r=>r.time),
    firstGateLost:count(breached,g=>g.length>0),
    secondGateLost:count(breached,g=>g.length>1),
    redHit:count(rows,r=>r.at120.firstCore[1]!==null),
    thousand:count(rows,r=>r.peak>=1000),
    long:count(rows,r=>r.time>450),
    burning:count(rows,r=>r.burning),
    ...(rows.length && rows.every(r=>r.gateRepairs) && {
      repairs:total(rows,r=>r.gateRepairs.length),
      spentOnGates:total(rows,r=>total(r.gateRepairs,j=>j[4])),
      redirected:count(rows,r=>r.inner),
    }),
  }
}

function loadRun(label) {
  assert.match(label,/^[a-z0-9-]+$/)
  const read = path=>readFileSync(path,'utf8').trim().split('\n').map(s=>JSON.parse(s))
  const rows = crossing && !harvest && !fresh && label==='before'
    ? [...priorSets].flatMap(([shift,prefix])=>{
      const archive = read(resolve(folder,'../bastion/ram-'+prefix+'after.jsonl'))
      assert.ok(archive.every(r=>r.seed>=shift && r.seed<shift+10000))
      return archive
    }) : read(file(label))
  const expected = label==='before' || label==='after' ? jobs : subset
  assert.equal(rows.length,expected.length)
  const oldTrade = harvest && !fresh && label==='before'
    ? ['','fresh-'].flatMap(prefix=>read(resolve(folder,'../crossing/ram-'+prefix+'after.jsonl')))
      .filter(r=>r.general==='red-trade') : null
  if (oldTrade) assert.equal(oldTrade.length,expected.length)
  return expected.map(job=>{
    const row = rows.find(r=>Object.keys(job).every(k=>r[k]===job[k]))
    assert.ok(row, 'Missing '+JSON.stringify(job))
    validate(row)
    if (harvest) {
      const {transition,...base} = row
      if (oldTrade) assert.deepEqual(base,oldTrade.find(r=>sameGame(r,row)))
      const first = row.signals.find(s=>s[1]==='prepare')
      assert.equal(first?.[0],transition.muster?.start)
      assert.equal(first?.[2],transition.muster?.lane)
      assert.deepEqual(transition.frames.map(f=>f.time),transitionSeconds.filter(t=>t<=row.time))
      const opening = transition.frames[0]
      if (opening) {
        assert.deepEqual(opening.sides.map(s=>s.count),row.at120.counts)
        assert.deepEqual(opening.sides.map(s=>s.core),row.at120.level)
      }
    }
    if (bastion) {
      // Verify what was actually purchased and routed, including the two
      // sites that distinguish an escort from the other columns.
      const plan = new BlueColumn(null,0,null,openings[row.plan]).plan
      for (const [slot,unit] of plan) {
        const built = row.opening.find(o=>o[1]==='build' && o[2]===0 && o[3]===slot)
        assert.equal(built?.[4],unit)
        assert.ok(row.lanes.some(([tick,index])=>index===slot && round(tick/15)===built[0]))
      }
      assert.ok(row.lanes.every(([,,lane])=>lane===(row.map==='meadow' || row.map==='pass' ? 0 : 1)))
    }
    if (crossing || (bastion && label!=='before')) {
      const repairs = row.gateRepairs ?? []
      for (const [time,id,,,price] of repairs) {
        assert.ok(time<120 && Number.isInteger(id) && price>0)
      }
      assert.equal(row.defense.length, Math.floor(row.at120.time/5))
      assert.ok(row.defense.every(([time,lane,...counts],i)=>time===(i+1)*5 &&
        (lane===null || Number.isInteger(lane) && lane>=0 && lane<counts.length) &&
        counts.every(n=>Number.isInteger(n) && n>=0)))
    }
    const start = row.opening.filter(o=>o[0]===0 && o[2]===0)
    assert.deepEqual(start,[
      [0,'upgrade',0,-1],[0,'summon',0,'airdrop'],[0,'summon',0,'famine'],
      [0,'summon',0,'statues'],[0,'summon',0,'blockade'],
      [0,'build',0,2,'rams'],[0,'build',0,0,'talons'],[0,'build',0,1,'galers'],
    ])
    return row
  })
}

function verifyLate(first,after,affected=lateChange,seconds=230) {
  for (const [i,r] of first.entries()) {
    const latest = after[i]
    assert.ok(sameGame(r,latest))
    if (!affected(r)) assert.deepEqual(latest,r)
    else {
      assert.ok(affected(latest))
      for (const field of ['at45','at90','at120','losses','ramScreen'])
        assert.deepEqual(latest[field],r[field])
      if (meadowLate) {
        assert.ok(latest.time>=seconds)
        for (const field of ['transition','defense','gateRepairs','convoy','escortScreen','inner'])
          assert.deepEqual(latest[field],r[field])
      }
      for (const field of ['signals','pilot','opening']) {
        const early = row => row[field].filter(o=>o[0]<seconds)
        assert.deepEqual(early(latest),early(r))
      }
    }
  }
}

function overview(rows) {
  return {
    n:rows.length, wins:count(rows,r=>r.won),
    wonUnder120:count(rows,r=>r.won && r.time<120),
    wonUnder165:count(rows,r=>r.won && r.time<165),
    medianSeconds:median(rows,r=>r.time), thousand:count(rows,r=>r.peak>=1000),
    burning:count(rows,r=>r.burning), burnFinish:count(rows,r=>r.lastHit==='burn'),
    long:count(rows,r=>r.time>450),
  }
}

function crossingStats(rows) {
  const focus = rows.filter(onCrossing)
  const onMap = rows.filter(r=>crossingMaps.includes(r.map))
  const signal = (r,phase)=>r.signals.find(s=>s[1]===phase)?.[0]
  const medianTime = (sample,fn)=>median(sample.filter(r=>Number.isFinite(fn(r))),fn)
  const detail = sample=>({
    ...overview(sample),
    medianWatch:medianTime(sample,r=>signal(r,'watch')),
    medianCounter:medianTime(sample,r=>signal(r,'counter')),
    medianWolfSpawn:medianTime(sample,r=>r.convoy.wolf.spawn),
    watchBeforeWolfSpawn:count(sample,r=>signal(r,'watch')<r.convoy.wolf.spawn),
    gateRepairs:total(sample,r=>r.gateRepairs.length),
    spentOnGates:total(sample,r=>total(r.gateRepairs,g=>g[4])),
    sabotageBefore18:count(sample,r=>r.opening.some(o=>o[0]<18 && o[1]==='summon' && o[2]===1 && o[3]==='sabotage')),
    raidBefore18:count(sample,r=>r.opening.some(o=>o[0]<18 && o[1]==='summon' && o[2]===1 && o[3]==='raid')),
    redCoreHitBy45:count(sample,r=>r.at45.firstCore[1]!==null),
    redBuildingLostBy45:count(sample,r=>r.at45.razed[0]>0),
    redAheadAt90:count(sample,r=>r.time>=90 && r.at90.advance<0),
    redWonAfterLead:count(sample,r=>r.time>=90 && r.at90.advance<0 && !r.won),
    redUpgradedBy120:count(sample,r=>r.at120.level[1]>=2),
  })
  return {
    all:detail(focus),
    byMap:Object.fromEntries(crossingMaps.map(map=>[map,detail(focus.filter(r=>r.map===map))])),
    byStyle:Object.fromEntries(styles.map(s=>[s,detail(focus.filter(r=>r.general==='red-'+s))])),
    otherOpenings:Object.fromEntries(['pure','double'].map(p=>[p,overview(onMap.filter(r=>r.plan===p))])),
    outside:overview(rows.filter(r=>!crossingMaps.includes(r.map))),
  }
}

function harvestStats(rows) {
  const focus = rows.filter(onCrossing)
  const orders = {}
  const firstSiege = r=>r.opening.find(o=>o[1]==='besiege' && o[2]===1)
  for (const r of focus) {
    const id = r.transition.muster?.order ?? 'none'
    orders[id] = (orders[id] ?? 0) + 1
  }
  return {
    orders,
    redSiege:count(focus,firstSiege),
    redFirstSiegeOnOpeningLane:count(focus,r=>firstSiege(r)?.[4]===r.lanes[0][2]),
    redNoRazes:count(focus,r=>r.end.razed[1]===0),
    redFinalLevel4:count(focus,r=>r.end.level[1]===4),
    blueFinalLevel4:count(focus,r=>r.end.level[0]===4),
    // Report only surviving battles at each deadline, never terminal
    // counts from a game that has already ended.
    samples:transitionSeconds.map(time=>{
      const frames = focus.flatMap(r=>r.transition.frames.filter(f=>f.time===time))
      const sites = (f,id)=>f.sides[1].sites.filter(s=>s?.[0]===id).length
      return {
        time, n:frames.length, redAhead:count(frames,f=>f.advance<0),
        medianAdvance:median(frames,f=>f.advance),
        redTwoFlames:count(frames,f=>sites(f,'flames')>=2),
        redBureau:count(frames,f=>sites(f,'bureau')>0),
        redMagmas:count(frames,f=>sites(f,'magmas')>0),
        sides:[0,1].map(i=>({
          medianCount:median(frames,f=>f.sides[i].count),
          medianCore:median(frames,f=>f.sides[i].core),
          medianEarned:median(frames,f=>f.sides[i].earned),
          medianGold:median(frames,f=>f.sides[i].gold),
        })),
      }
    }),
  }
}

function summarize(labels=process.argv.slice(3).filter(t=>!t.startsWith('--'))) {
  if (!labels.length) labels.push('before','after')
  const original = readFileSync(resolve(folder,'../siege/matrix-after.jsonl'),'utf8')
    .trim().split('\n').map(s=>JSON.parse(s))
  // Every seed shift is a multiple of 10000. Validate the original 8xxx
  // matchup for each archived, repeated or fresh battle.
  for (const {map,seed,general,band,side} of jobs) {
    assert.ok(original.some(r=>r.plan==='infantry' && r.band===band && r.side===side
      && r.map===map && r.general===general && r.seed===seed%10000))
  }
  const sets = labels.map(label=>loadRun(label).filter(row=>subset.some(job=>sameGame(job,row))))
  if (!bastion && flank && labels[0]==='before') {
    const prior = readFileSync(resolve(folder,'../muster/ram-after.jsonl'),'utf8').trim().split('\n').map(s=>JSON.parse(s))
    for (const [i,row] of sets[0].entries()) if (row.plan!=='escort') {
      assert.deepEqual(row,prior.find(p=>sameGame(row,p)))
      if (row.map!=='meadow' && labels.includes('after')) {
        checkControl(row)
        assert.deepEqual(row,sets[labels.indexOf('after')][i])
      }
    }
  }
  const results = {maps,styles}
  for (const [i,label] of labels.entries()) {
    results[label] = {}
    if (bastion) {
      const rows = sets[i]
      results[label].all = { ...overview(rows), city:cityStats(rows.filter(r=>r.map==='double')) }
      if (crossing) results[label].crossings = crossingStats(rows)
      if (harvest) results[label].harvest = harvestStats(rows)
    }
    for (const plan of plans) {
      const rows = sets[i].filter(r=>r.plan===plan)
      if (!rows.length) continue
      const earlier = sets[0].filter(r=>r.plan===plan)
      const metrics = sample(rows)
      if (i) {
        const pair = rows.map((r,j)=>({old:earlier[j],now:r}))
        metrics.paired = {
          winToLoss:count(pair,p=>p.old.won && !p.now.won),
          lossToWin:count(pair,p=>!p.old.won && p.now.won),
          fastToSlow:count(pair,p=>p.old.won && p.old.time<120 && (!p.now.won || p.now.time>=120)),
          slowToFast:count(pair,p=>p.now.won && p.now.time<120 && (!p.old.won || p.old.time>=120)),
          slower:count(pair,p=>p.now.time>p.old.time),
          ...(bastion ? {sameOutcomeAndPeak:count(pair,p=>p.old.won===p.now.won && p.old.time===p.now.time &&
            p.old.peak===p.now.peak)} : {identical:count(pair,p=>JSON.stringify(p.old)===JSON.stringify(p.now))}),
          sameEarlySamples:count(pair,p=>['at45','at90','at120'].every(k=>
            JSON.stringify(p.old[k])===JSON.stringify(p.now[k]))),
          medianTimeDelta:median(pair,p=>p.now.time-p.old.time),
        }
      }
      results[label][plan] = metrics
      if (bastion) console.log(label,plan,metrics.wins+'/'+metrics.n,'<120',metrics.wonUnder120,
        'city',metrics.city.wins+'/'+metrics.city.n,'<120',metrics.city.wonUnder120,
        'median',metrics.medianSeconds,'thousand',metrics.thousand,'>450s',metrics.long,'burning',metrics.burning)
      else console.log(label,plan,JSON.stringify(metrics))
    }
  }
  if (!bastion && flank && labels.includes('second') && labels.includes('after')) {
    const source = sets[labels.indexOf('second')]
    const final = sets[labels.indexOf('after')]
    for (const [i,r] of source.entries()) if (r.map!=='meadow') {
      if (r.plan!=='escort') checkControl(r)
      assert.deepEqual(r,final[i])
    }
  }
  if (!flank && labels.includes('first') && labels.includes('after')) {
    const first = sets[labels.indexOf('first')]
    verifyLate(first, sets[labels.indexOf('after')])
    results.replayed = count(first, lateChange)
  }
  if (labels[0]==='before' && labels.at(-1)==='after' && subset===jobs)
    writeFileSync(resolve(folder,'ram-'+series+'summary.json'),JSON.stringify(results,null,2)+'\n')
  else if (bastion && labels.length>1 && labels.at(-1)!=='after')
    writeFileSync(file(labels.at(-1)).replace(/\.jsonl$/,'.json'),JSON.stringify(results,null,2)+'\n')
}

if (!isMainThread) await worker()
else if (process.argv[2] === 'summarize') summarize()
else await run(process.argv[2] ?? 'after', process.argv[3]?.startsWith('--') ? '.' : process.argv[3] ?? '.')
