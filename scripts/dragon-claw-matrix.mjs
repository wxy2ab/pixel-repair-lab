// node --import tsx scripts/dragon-claw-matrix.mjs [label] [source root] [--wolves-only|--bombers-only] [--serial]
// node scripts/dragon-claw-matrix.mjs summarize
// Hold the player, general, map and seed fixed across balance revisions.
import assert from 'node:assert/strict'
import { appendFileSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads'

const [label='after', ...options] = process.argv.slice(2)
const root=options.length && !options[0].startsWith('--') ? options.shift() : '.'
if (!/^[a-z0-9-]+$/.test(label)) throw Error('Expected a short run label')
const folder = resolve(options.includes('--local') ? '.local-data' : 'games/dragon-claw/balance/rebalance')
const maps = ['bridges','fork','pass','double','meadow']
const generals = ['rush','fort','sky','feint','trade']
const plans = options.includes('--wolves-only') ? [['wolves','medium']] : options.includes('--bombers-only') ? [['bombers','medium']] : [
  ['wolves','medium'], ['wolves','expert'], ['infantry','medium'],
  ['infantry-pack','medium'], ['bombers','medium'],
]
const round = n => Math.round(n * 100) / 100
const jobs=[]
for (const [i,map] of maps.entries()) for (const [j,style] of generals.entries()) {
  // Five diagonal cells reproduce the map and commander combinations from compare.jsonl.
  const seed=8001+41*i+137*((j-i+5)%5)
  for (const [plan,band] of plans) {
    const side=Number(plan==='bombers')
    jobs.push({map,seed,side,plan,band,general:(side?'blue-':'red-')+style})
  }
}

function summarize() {
  const read=name=>readFileSync(resolve(folder,name+'.jsonl'),'utf8').trim().split('\n').map(s=>JSON.parse(s))
  const before=read('matrix-before'), after=read('matrix-after'), units=read('matrix-units-only'), interim=read('matrix-interim')
  const matches=(r,job)=>Object.keys(job).every(k=>r[k]===job[k])
  for (const rows of [before,after,units,interim]) {
    const expected=rows===units?jobs.filter(r=>r.plan==='wolves'&&r.band==='medium')
      : rows===interim?jobs.filter(r=>r.plan==='bombers'):jobs
    assert.equal(rows.length,expected.length)
    for (const job of expected) {
      const [r]=rows.filter(candidate=>matches(candidate,job))
      assert.ok(r,'Missing '+JSON.stringify(job))
      assert.equal(r.at45.points[r.side],0)
      assert.equal(r.end.core[r.won?1-r.side:r.side],0)
    }
  }
  const count=(rows,p)=>rows.filter(p).length
  const median=(rows,metric)=>{
    const values=rows.map(metric).sort((a,b)=>a-b), i=Math.floor(values.length/2)
    return values.length%2 ? values[i] : (values[i-1]+values[i])/2
  }
  for (const [plan,band] of plans) {
    const subset=rows=>rows.filter(r=>r.plan===plan&&r.band===band)
    const [first,second]=[subset(before),subset(after)]
    console.log(plan,band)
    for (const rows of [first,subset(units),subset(interim),second]) {
      if (!rows.length) continue
      const advance=r=>(r.at45.front-42)*(r.side?-1:1)
      const phase=(r,id)=>r.signals.find(s=>s[1]===id)
      const counter=rows.filter(r=>phase(r,'counter'))
      console.log({
        revision:rows===first?'before':rows===second?'after':plan==='wolves'?'units-only':'interim',
        wins:count(rows,r=>r.won),finish120:count(rows,r=>r.won&&r.time<=120),
        medianTime:median(rows,r=>r.time),medianPush:round(median(rows,advance)),
        beyond14:count(rows,r=>advance(r)>14),enemyLoss:count(rows,r=>r.at45.ruined[1-r.side]>0),
        medianNumbers:median(rows,r=>r.at45.counts[r.side]-r.at45.counts[1-r.side]),
        burn:count(rows,r=>r.burning),
        watch:count(rows,r=>phase(r,'watch')),counter:counter.length,
        release:count(rows,r=>phase(r,'release')),
        medianCounter:counter.length?median(counter,r=>phase(r,'counter')[0]):null,
        medianNotice:counter.length?round(median(counter,r=>phase(r,'counter')[0]-phase(r,'watch')[0])):null,
        byStyle:generals.map(style=>count(rows,r=>r.won&&r.general.endsWith('-'+style))),
        byMap:maps.map(m=>count(rows,r=>r.won&&r.map===m)),
      })
    }
    const id=r=>first.find(old=>old.seed===r.seed)
    console.log('win→loss',count(second,r=>id(r).won&&!r.won),'loss→win',count(second,r=>!id(r).won&&r.won))
  }
}

// Same order cadence, strategic points, rally point and handoff as the original Raid.
// Infantry replaces the first two stables with a barracks and range.
// Only infantry-pack retains the opening summon of 22 wolves.
function raid(b,side,plan,pilot) {
  const line=plan==='wolves' ? ['wolves','wolves','talons','galers']
    : plan==='bombers' ? ['bombers','bombers','bombers','bombers','wardens','gunners']
    : ['talons','galers','talons','galers']
  const aids=side ? ['treasury','sabotage','tuskers','giants']
    : ['airdrop','blockade',plan==='infantry'?'famine':'wolfpack','statues']
  let next=0
  return { update() {
    if (b.time>=85) return pilot.update()
    if (b.time<next) return
    if (!next) for (const id of aids) assert.equal(b.summon(side,id),null,id)
    next=b.time+1
    const slots=b.slots[side], core=b.sides[side].core
    for (const [i,id] of line.entries()) {
      const j=[2,0,1,3,4,5][i], slot=slots[j]
      if (!slot.struct && b.build(side,j,id)==='gold') return
      if (slot.struct) slot.struct.lane=Math.floor(b.field.lanes.length/2)
    }
    if (core.level<2 && b.upgrade(core)==='gold') return
    for (const s of slots) if (s.struct && s.struct.level<3 && b.upgrade(s.struct)==='gold') return
  } }
}

// Keep the exact same start, handoff and opponent for optional read-only diagnostics.
export async function runMatrix({entry=import.meta.url, directory=folder, observe, retained, select, suffix=''}={}) {
  const out=resolve(directory,'matrix-'+label+suffix+'.jsonl')
  if (!isMainThread) {
    const load = name => import(pathToFileURL(resolve(workerData.root,'src/web/minigames/dragon-claw/'+name+'.ts')).href)
    const { Commander,playOut }=await load('commander')
    const { Battle,BURNING }=await load('engine')
    const { freeBattle }=await load('levels')
    for (const job of workerData.jobs) {
      const { side,seed,general,plan }=job
      const spec=freeBattle({...job,mirror:false,twist:'none'},seed)
      const b=new Battle(spec.config,seed)
      const generalAI=new Commander(b,1-side,{general,seed,wit:spec.wit,doctrine:spec.doctrine})
      const pilot=new Commander(b,side,{seed:seed+17,wit:1,steward:true})
      const aids=[],opening=[],order=b.summon.bind(b),build=b.build.bind(b)
      b.summon=(who,id)=>{
        const result=order(who,id)
        if (result===null && b.time<85) aids.push([round(b.time),who,id])
        return result
      }
      b.build=(who,site,id)=>{
        const result=build(who,site,id)
        if (result===null && b.time<45) opening.push([round(b.time),who,id,site])
        return result
      }
      let at45=null
      const state=()=>({
        front:round(b.front), counts:b.sides.map(s=>s.count), lost:b.sides.map(s=>s.stats.lost),
        ruined:b.sides.map(s=>s.stats.ruined), core:b.sides.map(s=>round(s.core.hp/s.core.max)),
        spent:b.sides.map(s=>round(s.stats.spent)), earned:b.sides.map(s=>round(s.stats.earned)),
        points:b.sides.map(s=>s.points),
      })
      const trace=observe?.(b,generalAI,pilot,job)
      const result=playOut(b,[generalAI,raid(b,side,plan,pilot)],1000,()=>{
        if (b.ticks===45*15) at45=state()
        trace?.step()
        return false
      })
      assert.notEqual(result.winner,null)
      parentPort.postMessage({...job,won:result.winner===side,time:round(result.time),peak:result.peak,
        burning:result.time>BURNING,at45:at45??state(),end:state(),aids,opening,
        signals:generalAI.reports.map(r=>[round(r.time),r.phase,r.lane]),...trace?.finish()})
    }
  } else if (label==='summarize') {
    summarize()
  } else {
    mkdirSync(directory,{recursive:true})
    const rows=retained?.slice()??[]
    const selected=select ? select(jobs.slice()) : jobs
    const pending=selected.filter(job=>!rows.some(row=>Object.keys(job).every(k=>job[k]===row[k])))
    assert.equal(pending.length+rows.length,selected.length,'Invalid retained results')
    // Keep a complete run readable until the last replacement has finished.
    const target=retained ? resolve(directory,'matrix-'+label+suffix+'-pending.jsonl') : out
    writeFileSync(target,rows.map(r=>JSON.stringify(r)+'\n').join(''))
    const threads=options.includes('--serial')?1:options.includes('--two')?2:options.includes('--three')?3:4
    await Promise.all(Array.from({length:threads},(_,i)=>new Promise((done,fail)=>{
      const worker=new Worker(new URL(entry),{execArgv:['--import','tsx'],workerData:{root,label,jobs:pending.filter((_,j)=>j%threads===i)}})
      worker.on('error',fail)
      worker.on('exit',code=>code?fail(Error('Worker exit '+code)):done())
      worker.on('message',row=>{
        rows.push(row)
        // A concurrent Windows reader can briefly deny new file handles.
        // Retry only the open, never a possibly partial write.
        for(let retry=0;;retry++) {
          try { appendFileSync(target,JSON.stringify(row)+'\n'); break }
          catch(error) {
            if(error.syscall!=='open' || error.code!=='EBUSY' || retry===60) throw error
            Atomics.wait(new Int32Array(new SharedArrayBuffer(4)),0,0,250)
          }
        }
        console.log(rows.length,row.plan,row.band,row.general,row.map,row.won?'win':'loss',row.time)
      })
    })))
    assert.equal(rows.length,selected.length)
    rows.sort((a,b)=>a.seed-b.seed||a.plan.localeCompare(b.plan)||a.band.localeCompare(b.band))
    writeFileSync(target,rows.map(row=>JSON.stringify(row)).join('\n')+'\n')
    if (target!==out) renameSync(target,out)
    for (const [plan,band] of plans) {
      const sample=rows.filter(r=>r.plan===plan&&r.band===band)
      console.log(plan,band,sample.filter(r=>r.won).length+'/'+sample.length,'wins')
    }
  }
}
if (process.argv[1] && pathToFileURL(process.argv[1]).href===import.meta.url) await runMatrix()
