// Replay only the command archives in the frozen 17/18 comparison. The
// policy never receives control. All post-treatment splits are descriptive.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {parseArgs} from 'node:util'
import {workerData,isMainThread} from 'node:worker_threads'
import {read,digest} from './mistvale-v13-auto-jobs.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {batch} from './mistvale-parallel.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {teamModel} from './mistvale-evolution-rendezvous-front-fit.mjs'
import {trials as first} from './mistvale-evolution-duty-first-games.mjs'
import {trials as march} from './mistvale-evolution-march-games.mjs'
import {folder as home,trained} from './mistvale-evolution-march-fit.mjs'
import {inspect,describe} from './mistvale-evolution-duty-first-audit.mjs'

const source='ed609539288f07ac52ab23d93fab96c9cbce708ded49b10bd7a6fbe42de95ae4'
const revision=version([import.meta.url,...['duty-audit','duty-first-audit','duty-first-games','duty-trial',
  'march-games','march-review','march-fit','known-forts','rendezvous-play','runtime'].map(s=>'mistvale-evolution-'+s+'.mjs')])
const tag='march-execution/'+revision
const arms={first,march}
const count=(xs,f)=>xs.filter(f).length
const hist=(xs,f)=>Object.fromEntries(Object.entries(Object.groupBy(xs,f)).map(([k,v])=>[k,v.length]))

function replayGroup({group,mode,expected,refs}){
  const db=arms[mode].readTrial(group,mode),{model,seal}=teamModel()
  assert.equal(digest(db.summary),refs.games[mode])
  assert.equal(db.plan.source,refs.book)
  assert.equal(db.plan.policy,refs.games.policy)
  assert.deepEqual(db.plan.model,seal)
  assert.equal(db.rows.length,expected.length)
  const M=runtime(),remove=installKnownForts(M)
  try{
    const rows=db.rows.map((entry,j)=>{
      const t=expected[j]
      assert.deepEqual([entry.i,entry.seat,entry.players,entry.terrain,entry.link],
        [t.i,t.seat,t.players,t.terrain,t.links[mode]])
      assert.deepEqual(entry.results,{control:t.results.shared,trial:t.results[mode]})
      // inspect uses the generic duty-trial unpacker, then track + replay.
      // This checks the actual end state, combat RNG and the action hash.
      const r=inspect(M,model,db,j)
      assert.equal(r.win,t.results[mode].win)
      assert.equal(r.link,t.links[mode])
      return {...r,id:t.i+'/'+t.seat,i:t.i}
    })
    return {rows,tasks:digest(db.plan.tasks)}
  }finally{remove()}
}
if(workerData===tag)await batch(new URL(import.meta.url),tag,null,replayGroup)

const method={
  population:'All physical seats from dev-17 and dev-18. Gains and losses compare march with first and are selected after play. No causal interpretation. IDs use map/seat.',
  units:'A placement is a completed guard command next to its assigned rear. Repeated assignments count. Original members are tracked even after a later replacement. Seats and placements have different denominators.',
  contact:'Player attack or offensive skill as attacker or primary target. First means the seat’s first contact. Member means either member’s first subsequent contact. Handoff is after the remaining non-end orders of that turn.',
  split:'A first separation can be temporary, including a planned move followed by reassembly. The original splitBeforeMemberContact also includes pairs never engaged again. AtContact restricts to actual member contacts and measures distance immediately before the attack.',
  screen:'Predicted facing and visible lines are opportunities. Planned Screen requires a physical ranged strike on the rear, including counterstrikes and misses, a -25 Screen tactic and a designated guard in position. Count once per command. Latest and firstCycle restrict provider recency.',
  cooperation:'After placement through that turn, including fallback. BothFired means both members used attack or offensive skill. Joint kills require positive damage to the same primary target by two distinct allies including one member and a death. JointByBoth requires both members. No credit for splash, rout, or counterattack as an order.',
  attribution:'The generic replay’s non-trigger diagnostics are excluded. A temporal association between a formation and an outcome cannot isolate the contribution of a particular order.'
}

export function execution(rows){
  const {gained,lost,...stats}=describe(rows)
  const pairs=rows.flatMap(r=>r.pairs)
  const engaged=pairs.filter(p=>p.member)
  const split=engaged.filter(p=>p.split&&p.split.offset<p.member.offset)
  const latest=rows.flatMap(r=>r.pairs.filter(p=>p.atFirst).slice(-1))
  const state=(xs,key)=>({n:xs.length,adjacent:count(xs,p=>p[key].gap===1),
    apart:count(xs,p=>p[key].alive&&p[key].gap!==1),lostMember:count(xs,p=>!p[key].alive),
    facingActual:count(xs,p=>p[key].aligned),physicalOpportunity:count(xs,p=>p[key].possible)})
  const sameTarget=p=>p.shots.some(t=>t.id===p.gun&&p.shots.some(u=>u.id===p.guard&&u.target===t.target))
  return {...stats,wins:count(rows,t=>t.win),vsShared:{gained,lost},
    contact:{seatsWithClash:count(rows,t=>t.first),seatsFirstPlacementAfter:count(rows,r=>r.pairs.length&&!r.pairs[0].pre),
      seatsPlacedWithoutClash:count(rows,r=>r.pairs.length&&!r.first),latestAtFirst:state(latest,'atFirst'),
      placementsWithForecast:count(pairs,p=>p.forecast),everVisibleLine:count(pairs,p=>p.visible),
      noMemberContact:pairs.length-engaged.length,splitBeforeActualContact:split.length,
      source:hist(split,p=>p.split.tag??'between'),restoredAtContact:count(split,p=>p.member.gap===1),
      atContact:state(engaged,'member'),atRear:state(pairs.filter(p=>p.rear),'rear')},
    firing:{bothSameTarget:count(pairs,sameTarget),seatsJointKill:count(rows,r=>r.pairs.some(p=>p.kills.length)),
      seatsBothJointKill:count(rows,r=>r.pairs.some(p=>p.kills.some(k=>k.both)))}}
}

export function summarize(rows){
  const seen=new Set()
  for(const {first:a,march:b} of rows){
    assert.deepEqual([a.group,a.j,a.i,a.id,a.seat,a.players],[b.group,b.j,b.i,b.id,b.seat,b.players])
    assert.equal(a.id,a.i+'/'+a.seat)
    assert.ok(!seen.has(a.id),'Repeated seat')
    seen.add(a.id)
    assert.deepEqual(a.results.control,b.results.control)
    for(const t of [a,b])assert.equal(t.results.trial.win,t.win)
    if(a.results.trial.hash===b.results.trial.hash)assert.deepEqual(a.results.trial,b.results.trial)
  }
  const group=xs=>({first:execution(xs.map(t=>t.first)),march:execution(xs.map(t=>t.march))})
  const gained=rows.filter(t=>!t.first.win&&t.march.win),lost=rows.filter(t=>t.first.win&&!t.march.win)
  return {all:group(rows),gained:{ids:gained.map(t=>t.first.id),...group(gained)},
    lost:{ids:lost.map(t=>t.first.id),...group(lost)}}
}

export async function audit({verify=false,threads=2}={}){
  assert.ok([1,2].includes(threads))
  const dir=join(home,'evaluation',source),load=k=>read(join(dir,k+'.json'))
  const plan=load('plan'),summary=load('summary'),expected=load('rows')
  assert.equal(digest(plan),source)
  assert.equal(summary.plan,source)
  assert.equal(digest(expected),summary.hash)
  assert.deepEqual(plan.model,trained().seal)
  assert.deepEqual(plan.fresh,[17,18])
  assert.equal(expected.length,216)
  const tasks=plan.fresh.flatMap(i=>{
    const group='dev-'+i,subset=expected.filter(t=>t.group===group)
    assert.equal(subset.length,108)
    return Object.keys(arms).map(mode=>({group,mode,expected:subset,refs:plan.sources[group]}))
  })
  const refs={revision,source,summary:digest(summary),method}
  const key=digest(refs),folder=join(dir,'execution',key)
  const results=await batch(new URL(import.meta.url),tag,tasks,null,threads)
  const rows=plan.fresh.flatMap((_,k)=>{
    const a=results[2*k],b=results[2*k+1]
    assert.equal(a.tasks,b.tasks)
    return a.rows.map((first,j)=>({first,march:b.rows[j]}))
  })
  const stats=summarize(rows)
  for(const mode of Object.keys(arms))assert.equal(stats.all[mode].wins,summary.live.all.arms[mode].wins)
  for(const kind of ['gained','lost'])assert.equal(stats[kind].ids.length,summary.live.all.pairs.marchVsFirst[kind])
  write(folder,'rows',rows,verify)
  write(folder,'summary',{key,refs,hash:digest(rows),stats},verify)
  return {folder,stats}
}
if(import.meta.main&&isMainThread){
  const {values:o}=parseArgs({options:{verify:{type:'boolean'},threads:{type:'string',default:'2'}}})
  const {folder,stats}=await audit({...o,threads:Number(o.threads)})
  console.log(folder)
  for(const [name,s] of Object.entries(stats))for(const mode of Object.keys(arms)){
    const t=s[mode]
    console.log(name,mode,JSON.stringify({seats:t.seats,formed:t.formed,pairs:t.pairs,
      handoff:t.formation.adjacentAtHandoff,contact:t.contact,actual:t.actual,sameTurn:t.sameTurn,firing:t.firing}))
  }
}
