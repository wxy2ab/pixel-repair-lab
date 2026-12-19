// Retrospective, training controls only. For every direct enemy attack,
// prove which refills changed the actor's MP and were followed by movement.
// Keep full replay labels separate from the public opening observations.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {parseArgs} from 'node:util'
import {read,digest} from './mistvale-v13-auto-jobs.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {traceHash} from './mistvale-evolution-rescue.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {dir as home} from './mistvale-evolution-duty-games.mjs'
import {cohort,danger} from './mistvale-evolution-joint-audit.mjs'
import {open} from './mistvale-v138-ffa.mjs'

const source='5b088c216ca486e66a4845a03faa8b18b580f474cdf49f0babccd58e8e74c462'
const revision=version([import.meta.url,'mistvale-evolution-joint-audit.mjs',
  'mistvale-v138-ffa.mjs','mistvale-free-for-all.mjs','mistvale-v136-forks.mjs',
  '../games/mistvale/items.js','../games/mistvale/economy.js'])
const count=(rows,f)=>rows.filter(f).length
const spot=u=>({x:u.x,y:u.y,z:u.z??0})
const active=u=>u.hp>0&&!u.side
const refills=new Set(['tailwind','elixir','hourglass','skyhorn'])

// A warning only. Never inspect stock, supplies, RNG, IDs of hidden armies,
// or enemies outside the observer's explored map. A shrine is a sign of
// possible production, not evidence of holdings, money or a legal path.
export function warning(M,v){
  const s=M.v4Visible(v),m=M.mapOf(s),lord=s.units.find(u=>active(u)&&u.type==='leader')
  if(!lord)return null
  const publicCell=p=>!s.fog||M.explored(s,p)
  const producers=new Set(),advanced=new Set()
  for(const [i,p] of (m.economy?.plots??[]).entries()){
    if(!publicCell(p))continue
    const b=s.eco?.sites[i]
    if(!b?.side||b.type!=='sanctum'||b.branch!==1)continue
    producers.add(b.side)
    if(b.level>=3)advanced.add(b.side)
  }
  let legs=null,shrineLegs=null
  for(const u of s.units){
    if(!u.side||u.hp<=0||(u.z??0)!==(lord.z??0)||!publicCell(u))continue
    const r=M.stats(u),spells=M.abilities(u).map(k=>M.skills[k]).filter(t=>t.kind==='attack'&&t.spCost<=M.skillPoints(u))
    const left=M.distance(u,lord)-Math.max(r.reach,...spells.map(t=>t.reach))
    if(left>0&&(u.guard||r.mp<=0))continue
    const k=left<=0?0:Math.ceil(left/r.mp)
    legs=Math.min(legs??Infinity,k)
    if(producers.has(u.side))shrineLegs=Math.min(shrineLegs??Infinity,k)
  }
  const observed=danger(M,v)
  const leaders=m.rules.victory==='leaders'
  const exposed=leaders&&s.round>=5&&s.round<=10&&!observed.guards
  const likely=(legs??Infinity)<=1
  const supply=(shrineLegs??Infinity)<=5
  return {leaders,legs,shrineLegs,producers:producers.size,advanced:advanced.size,
    near:observed.near,guards:observed.guards,defenders:observed.defenders,visible:observed.visible,
    likely,supply,exposed}
}

// Per physical turn, record a start square, MP increases and real actions.
// A team refill counts only for recipients whose own MP actually rose.
export function movementTurn(units){
  const log=new Map()
  function state(u){
    if(!log.has(u.id))log.set(u.id,{from:spot(u),moves:[],boosts:[],resets:[],attacks:[]})
    return log.get(u.id)
  }
  for(const u of units.filter(active))state(u)
  return {
    before(units,a,offset){
      if(a.kind!=='use'||!refills.has(a.item))return null
      const before=units.filter(active).map(u=>({u,mp:u.mp,acted:!!u.acted}))
      return ()=>{
        for(const {u,mp,acted} of before){
          const t=state(u),mark={offset,item:a.item,via:a.id}
          if(u.mp>mp)t.boosts.push({...mark,gain:u.mp-mp})
          if(acted&&!u.acted)t.resets.push(mark)
        }
      }
    },
    record(u,a,offset){
      const t=state(u)
      if(a.kind==='move')t.moves.push({offset,...spot(a)})
      if(a.kind==='attack'||a.kind==='skill')t.attacks.push(offset)
    },
    evidence(u){
      const t=state(u),last=t.moves.at(-1)
      const boosts=t.boosts.filter(b=>last&&last.offset>b.offset)
      const resets=t.resets.filter(r=>t.attacks.some(k=>k<r.offset))
      return {from:t.from,to:spot(u),moves:t.moves.slice(),boosts,resets}
    }
  }
}
function summaryOf(trace,offset){
  const [side,round]=trace[offset]
  let start=offset
  while(start&&trace[start-1][0]===side&&trace[start-1][1]===round)start--
  const items=[]
  for(let k=start;k<=offset;k++){
    const a=trace[k][2]
    if(a.kind==='use')items.push({item:a.item,unit:a.id,offset:k})
  }
  return {side,round,start,items}
}
export function replay(M,record,labels){
  const {base,id,proof:{row:{seat,config}}}=record
  const {trace}=base
  assert.equal(id,labels.id)
  assert.equal(labels.source,base.hash)
  assert.equal(traceHash(trace),base.hash)
  const g=open(config),s=g.s
  try{
    assert.equal(s.rng=s.rng>>>0,base.combat)
    assert.equal(digest(M.mapOf(s).tiles),labels.terrain)
    const cycles=[],lord=s.units.find(t=>t.side===seat&&t.type==='leader')
    let first=true,orphan=false,log
    for(const [offset,[actor,round,a]] of trace.entries()){
      assert.equal(s.phase,'playing')
      assert.equal(s.round,round)
      assert.equal(g.side,actor)
      if(!orphan&&!s.units.some(t=>t.type==='leader'&&!t.side)){
        g.remnantTurns[actor]++
        orphan=true
      }
      if(first){
        log=movementTurn(s.units)
        if(actor===seat&&!orphan){
          const publicView=warning(M,g.view()),r=labels.cycles[cycles.length]
          assert.deepEqual([r.offset,r.round,r.opening.near],[offset,round,publicView.near])
          assert.equal(publicView.likely,r.opening.near>0)
          cycles.push({offset,round,opening:publicView,lost:r.lost??0,hits:[]})
        }
      }
      const attacker=s.units.find(u=>u.id===a.id)
      const offensive=a.kind==='attack'||a.kind==='skill'&&M.skills[a.skill].kind==='attack'
      if(actor!==seat&&offensive&&offset<=labels.markers.fall.offset){
        const victim=s.units.find(u=>u.id===a.target)
        if((actor+victim.side)%config.races.length===seat){
          const e=log.evidence(attacker)
          const launchGap=M.distance(e.from,victim)
          const r=M.stats(attacker)
          const reach=a.kind==='attack'?r.attacks[a.attack].reach:M.skills[a.skill].reach
          const bound=(attacker.guard?0:r.mp)+reach
          cycles.at(-1).hits.push({actor,round,offset,attacker:attacker.id,target:a.target,
            kind:a.kind,lord:a.target===lord.id,launchGap,bound,...e})
        }
      }
      if(attacker&&(offensive||a.kind==='move'))log.record(attacker,a,offset)
      const resolve=log.before(s.units,a,offset)
      g.act(a)
      resolve?.()
      first=a.kind==='end'||actor!==g.side
      if(first)orphan=false
    }
    assert.deepEqual(g.result(),base.result)
    assert.equal(cycles.length,labels.cycles.length)
    const fatal=cycles.at(-1).hits.at(-1)
    assert.ok(fatal.lord)
    assert.equal(fatal.offset,labels.markers.fall.offset)
    const lethalTurn=summaryOf(trace,fatal.offset)
    return {id,seat,players:config.races.length,fog:config.fog,victory:config.victory,
      first:labels.markers.first.clock,heavy:labels.heavy,fall:labels.markers.fall.clock,
      firstTarget:labels.markers.target.clock,cycles,lethalTurn}
  }finally{g.dispose()}
}

export const mobility=e=>e.boosts.length>0
export const repeat=e=>e.resets.length>0
export const extended=e=>mobility(e)&&e.launchGap>e.bound
export function signals(rows){
  const windows=rows.flatMap(t=>t.cycles.map(c=>({...c,fall:t.fall,first:t.first})))
  const targets=windows.filter(t=>t.round===t.fall)
  const scope=hits=>({assignments:hits.length,attacks:hits.reduce((n,a)=>n+a.length,0),mapsWithHit:count(hits,a=>a.length>0),
    moved:count(hits,a=>a.some(mobility)),beyond:count(hits,a=>a.some(extended)),
    repeated:count(hits,a=>a.some(repeat)),either:count(hits,a=>a.some(t=>mobility(t)||repeat(t)))})
  const alarms={
    near:t=>t.likely,
    possible:t=>(t.legs??Infinity)<=2,
    knownProduction:t=>t.likely||t.supply,
    unguardedOpening:t=>t.likely||t.exposed,
    either:t=>t.likely||t.supply||t.exposed
  }
  const warning=Object.fromEntries(Object.entries(alarms).map(([k,f])=>{
    const active=windows.filter(t=>f(t.opening))
    return [k,{marked:active.length,atDeath:count(active,t=>t.round===t.fall),
      withinThree:count(active,t=>t.fall-t.round<3),
      beforeDeath:count(rows,t=>t.cycles.some(c=>c.round<t.fall&&t.fall-c.round<3&&f(c.opening))),
      atFirst:count(active,t=>t.round===t.first),
      withRefill:count(active,t=>t.hits.some(mobility)),withExtended:count(active,t=>t.hits.some(extended))}]
  }))
  return {maps:rows.length,intervals:windows.length,heavy:count(rows,t=>t.heavy!=null),
    heavyWithinTwo:count(rows,t=>t.heavy!=null&&t.heavy-t.first<2),
    heavyWithinThree:count(rows,t=>t.heavy!=null&&t.heavy-t.first<3),
    firstTurn:scope(rows.map(t=>t.cycles.find(c=>c.round===t.first).hits)),
    firstHeavy:scope(rows.filter(t=>t.heavy!=null).map(t=>t.cycles.find(c=>c.round===t.heavy).hits)),
    all:scope(rows.map(t=>t.cycles.flatMap(c=>c.hits))),
    lord:scope(rows.map(t=>t.cycles.flatMap(c=>c.hits.filter(e=>e.lord)))),
    fatal:scope(targets.map(t=>[t.hits.at(-1)])),
    intervalsWithRefill:count(windows,t=>t.hits.some(mobility)),
    intervalsBeyond:count(windows,t=>t.hits.some(extended)),warning}
}
export function audit(verify=false){
  const folder=join(home,'joint-audit',source),load=k=>read(join(folder,k+'.json'))
  const plan=load('plan'),labels=load('rows'),summary=load('summary'),inputs=cohort()
  assert.equal(digest(plan),source)
  assert.equal(summary.key,source)
  assert.equal(digest(labels),summary.hash)
  assert.deepEqual(inputs.plan,plan)
  const spec={source,summary:digest(summary),revision}
  const key=digest(spec),dir=join(folder,'mobility',key)
  const M=runtime(),restore=installKnownForts(M)
  try{
    const rows=inputs.rows.map((r,j)=>replay(M,r,labels[j]))
    const instant=rows.filter(t=>t.first===t.fall)
    const examples=instant.map(t=>({id:t.id,seat:t.seat,cycle:t.fall,opening:t.cycles.at(-1).opening,
      turn:t.lethalTurn,hits:t.cycles.at(-1).hits}))
    const stats={all:signals(rows),instant:signals(instant),other:signals(rows.filter(t=>t.first!==t.fall))}
    const result={spec,key,rows:digest(rows),examples:digest(examples),stats,method:{
      units:'Scope counts one set of attacks per map, including maps where no enemy attacked in that window. Only opposing actions against this seat through the death of its lord. Counters and splash excluded.',
      moved:'Attacker gained actual MP from an item, then moved, then attacked in the same physical turn. No causal claim about a single item.',
      beyond:'Additionally the start hex exceeded one nominal move plus attack reach using stats at attack and ignoring obstacles.',
      repeated:'Attack or offensive skill, actual reset of acted flag by an item, then another attack from that unit within one turn.',
      warning:'Opening public view after fog. One nominal move, two nominal moves, production route and up to five moves, and uncovered leader victory starts (rounds 5–10) are retrospective hypotheses.',
      caveat:'Selected historical losses. The five immediate defeats motivated the extra warnings. No estimates of positive value or generalization on independent games.'
    }}
    write(dir,'rows',rows,verify)
    write(dir,'examples',examples,verify)
    write(dir,'summary',result,verify)
    console.log(dir)
    console.log(JSON.stringify(stats.all))
    return {dir,rows,result,examples}
  }finally{restore()}
}
if(import.meta.main)audit(parseArgs({options:{verify:{type:'boolean'}}}).values.verify)
