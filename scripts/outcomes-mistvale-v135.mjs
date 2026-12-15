// Reconstruct V13.5 wins from the V13.4 timeouts. All archived seat numbers
// in this report are one-based. Unit IDs stay fixed as seat labels rotate.
//   node --import ./scripts/mistvale-v13-fast.mjs scripts/outcomes-mistvale-v135.mjs 5 --write
//   node scripts/outcomes-mistvale-v135.mjs 5 --summary --verify
import assert from 'node:assert/strict'
import {workerData} from 'node:worker_threads'
import {batch,output,rows,sha,src} from './mistvale-parallel.mjs'

const file=new URL(import.meta.url)
const path=name=>new URL('../training/mistvale/q-v135/'+name,file)
const casesFile=path('outcomes/cases.jsonl')
const sites=['market','sanctum']
const count=(list,test)=>list.filter(test).length
const damage=list=>list.reduce((s,x)=>s+x.damage,0)
const distinct=list=>new Set(list).size
const timeout=g=>g.result.reason==='timeout'
const win=g=>g.result.winner===g.seat
const header=({record:r,group})=>({seed:r.config.seed,seat:r.seat+1,group,sides:r.config.sides,
  rounds:r.result.rounds,actionsSHA256:r.actionsSHA256})

function inputs(){
  const hashes={}
  const load=key=>{
    const metadata=JSON.parse(src(path(key+'.json')))
    const hash=sha(src(path(key+'.jsonl')))
    assert.equal(hash,metadata.sha,key)
    hashes[key]=hash
    const data=rows(path(key+'.jsonl'))
    assert.equal(data.length,324)
    return data
  }
  const old=load('../q-v133/head/final'),base=load('../q-v134/ember/replay')
  const current=load('replay/final')
  const jobs=[]
  for(const [i,record] of current.entries()){
    for(const ref of [old[i],base[i]])for(const k of ['config','seat','i','openingHash','terrainHash'])
      assert.deepEqual(record[k],ref[k],k)
    if(timeout(base[i]))jobs.push({record,group:timeout(old[i])?'persistent':'added'})
  }
  assert.equal(distinct(jobs.map(j=>j.record.config.seed+'/'+j.record.seat)),126)
  assert.equal(jobs.length,126)
  assert.equal(count(jobs,j=>j.group==='persistent'),98)
  return {hashes,jobs}
}

// The shadow board never supplies observations to the controllers. Its only
// inputs after initialization are the already selected orders, in order.
// Keep every source of damage to an enemy lord so that an opponent's kill
// or a fatal counterattack cannot be mistaken for a friendly attack wave.
export function replay(job,{M,match,createFFA,playFFA}){
  const {record}=job,{i,config,seat}=record
  const game=createFFA(config),{s}=game,me=seat+1
  const lords=new Map(s.units.filter(u=>u.type==='leader').map(u=>[u.id,u.side+1]))
  const plots=new Map(M.mapOf(s).economy.plots.map((p,i)=>[M.villageKey(p),i]))
  const raids=[],deaths=[],shots=[],heals=[],actions={}
  let step=0
  function observe(v,j,a){
    assert.equal(game.side,j)
    assert.equal(s.round,v.round)
    step++
    const round=s.round,physical=side=>side>=0&&side<config.sides?(j+side)%config.sides+1:null
    // A last soldier can die on its own move, causing an implicit rotation.
    const army=new Map(s.units.map(u=>[u.id,{seat:physical(u.side),type:u.type}]))
    const stock=new Map()
    if(j===seat)s.eco.sites.forEach((b,i)=>{
      if(b?.side>0&&sites.includes(b.type))stock.set(i,{from:physical(b.side),level:M.economy.siteLevel(b)})
    })
    // Multiple strikes constitute one attack. Keep misses and attacks stopped
    // by a lethal first strike, but only positive damage counts as a hit.
    const volley=new Map()
    function strike(id,target,hp){
      const victim=lords.get(target)
      if(!victim||victim===me)return
      const actor=army.get(id)
      const by=actor?.seat??null
      const mode=!actor?'wild':by===j+1&&a.id===id?a.kind:'counter'
      // Several neutral guardians can retaliate on the same end-of-turn command.
      const key=target+'/'+id
      if(!volley.has(key))volley.set(key,{step,round,victim,by,id,type:actor?.type??'wild',mode,damage:0})
      volley.get(key).damage+=hp
    }
    if(a.kind==='attack')strike(a.id,a.target,0)
    const events=game.act(a)
    assert.ok(events)
    for(const e of events){
      if(e.kind==='strike'||e.kind==='skill'&&e.damage!==undefined)strike(e.id,e.target,e.damage)
      if(j===seat&&e.kind==='economy'&&e.op==='occupy'&&sites.includes(e.type)){
        const pos=M.villageKey(e),prior=stock.get(plots.get(pos))
        if(prior)raids.push({step,round,pos,type:e.type,...prior,
          lordAlive:!deaths.some(d=>d.victim===prior.from)})
      }
      const victim=lords.get(e.id)
      if(!victim||victim===me)continue
      if(e.kind==='death')deaths.push({step,round,victim})
      if(e.kind==='heal'&&e.amount>0)heals.push({step,round:s.round,victim,amount:e.amount,
        source:a.kind==='use'?a.item:'other'})
    }
    shots.push(...volley.values())
  }
  const track=k=>actions[k]=(actions[k]??0)+1
  const api=Object.assign(Object.create(M),{v13Turn:s=>M.v135Turn(s,{...M.v135Model,track}),
    v12dTurn:s=>M.v131Turn(s)})
  const wrapped=(cfg,players,onTurn,onAction)=>playFFA(cfg,players,onTurn,(v,j,a)=>{
    onAction(v,j,a)
    observe(v,j,a)
  })
  try{
    const played=match({i,config,seat},{M:api,playFFA:wrapped})
    assert.equal(played.actionsSHA256,record.actionsSHA256)
    assert.deepEqual({...played,actions},record)
    // remnantTurns is counted only by the live controllers in playFFA.
    for(const [k,value] of Object.entries(game.result()))
      if(k!=='remnantTurns')assert.deepEqual(value,played.result[k],k)
    return {...header(job),raids,shots,heals,deaths}
  }finally{game.dispose()}
}

export function verify(g,job){
  const {raids,shots,heals,deaths,...meta}=g
  assert.deepEqual(meta,header(job))
  const steps=job.record.result.commands.reduce((n,x)=>n+x,0)
  assert.equal(deaths.length,g.sides-1)
  assert.equal(distinct(deaths.map(d=>d.victim)),deaths.length)
  for(const x of [...raids,...shots,...heals,...deaths]){
    assert.ok(x.step>=1&&x.step<=steps&&x.round>=1&&x.round<=g.rounds)
    const victim=x.victim??x.from
    assert.ok(victim!==g.seat&&victim>=1&&victim<=g.sides)
  }
  for(const x of shots){
    assert.ok(Number.isFinite(x.damage)&&x.damage>=0)
    assert.ok(x.step<=deaths.find(d=>d.victim===x.victim).step)
  }
  for(const x of raids){
    assert.ok(sites.includes(x.type))
    assert.equal(x.lordAlive,x.step<deaths.find(d=>d.victim===x.from).step)
  }
}

// The attack window is the kill round plus the immediately preceding
// world round. Only intentional attacks and offensive skills enter the
// consecutive/focus metrics. A single unit's many strikes count once.
function finish(g,d){
  const shots=g.shots.filter(t=>t.victim===d.victim)
  const killing=shots.findLast(t=>t.step===d.step&&t.damage>0)
  const ours=shots.filter(t=>t.by===g.seat)
  const active=ours.filter(t=>t.mode==='attack'||t.mode==='skill')
  const raids=g.raids.filter(t=>t.from===d.victim&&t.step<d.step)
  function wave(round){
    const fired=active.filter(t=>t.round===round)
    const hits=fired.filter(t=>t.damage>0)
    return {round,attempts:fired.length,units:distinct(fired.map(t=>t.id)),
      hitUnits:distinct(hits.map(t=>t.id)),damage:damage(hits)}
  }
  const last=wave(d.round),prior=wave(d.round-1)
  const healing=g.heals.filter(t=>t.victim===d.victim&&t.round>=d.round-1&&t.step<d.step)
  return {seed:g.seed,seat:g.seat,group:g.group,rounds:g.rounds,victim:d.victim,
    ownKill:killing?.by===g.seat,mode:killing?.mode??'other',prior,last,raids,
    attemptsBoth:prior.attempts>0&&last.attempts>0,hitsBoth:prior.damage>0&&last.damage>0,
    focus:last.hitUnits>=2,damage:damage(ours),activeDamage:damage(active),
    othersDamage:damage(shots)-damage(ours),healing:healing.reduce((s,t)=>s+t.amount,0),
    potions:count(healing,t=>t.source==='potion')}
}

export function summarize(cases,jobs){
  const kills=cases.flatMap(g=>g.deaths.map(d=>finish(g,d)))
  const ours=kills.filter(t=>t.ownKill)
  const raids=cases.flatMap(g=>g.raids)
  const games=xs=>distinct(xs.map(t=>t.seed+'/'+t.seat))
  const summary={timeoutsBefore:jobs.length,wins:cases.length,stillTimedOut:count(jobs,j=>timeout(j.record)),
    lost:count(jobs,j=>!timeout(j.record)&&!win(j.record)),captures:{}}
  assert.equal(summary.wins+summary.stillTimedOut+summary.lost,jobs.length)
  for(const k of ['combined',...sites]){
    const match=t=>k==='combined'||t.type===k
    summary.captures[k]={total:count(raids,match),games:count(cases,g=>g.raids.some(match)),
      lordAlive:count(raids,t=>match(t)&&t.lordAlive),
      gamesLordAlive:count(cases,g=>g.raids.some(t=>match(t)&&t.lordAlive)),
      ownKillsAfterCapture:count(ours,t=>t.raids.some(match))}
  }
  const combined=t=>t.hitsBoth||t.focus
  const afterRaid=t=>combined(t)&&t.raids.length>0
  summary.lords={deaths:kills.length,ownKills:ours.length,counterKills:count(ours,t=>t.mode==='counter'),
    ownKillGames:games(ours),attemptsBoth:count(ours,t=>t.attemptsBoth),hitsBoth:count(ours,t=>t.hitsBoth),
    multiUnitAttempts:count(ours,t=>t.last.units>=2),multiUnitHits:count(ours,t=>t.focus),
    hitsBothOrMultiUnit:count(ours,combined),gamesHitsBothOrMultiUnit:games(ours.filter(combined)),
    hitsBothOrMultiUnitAfterRaid:count(ours,afterRaid),gamesHitsBothOrMultiUnitAfterRaid:games(ours.filter(afterRaid)),
    ownDamage:damage(kills),ownActiveDamage:kills.reduce((n,t)=>n+t.activeDamage,0),
    ownDamageOnOwnKills:damage(ours),ownDamageInFinalTwoOnOwnKills:ours.reduce((n,t)=>n+t.last.damage+t.prior.damage,0)}
  // Examples illustrate verified sequences, not the causal contribution of a
  // building or a particular decision. Prefer uncontested, recent cutoffs.
  const rank=t=>100*Number(afterRaid(t))+20*Number(t.hitsBoth&&t.focus)+10*Number(!t.othersDamage)+
    6*Number(t.raids.some(x=>x.round>=t.last.round-3))+Math.min(5,t.last.hitUnits)
  const seen=new Set()
  summary.examples=[]
  for(const t of ours.sort((a,b)=>rank(b)-rank(a))){
    if(seen.has(t.seed))continue
    seen.add(t.seed)
    summary.examples.push(t)
    if(seen.size===3)break
  }
  return summary
}

async function main(){
  const {jobs,hashes}=inputs(),wins=jobs.filter(j=>win(j.record))
  const offline=process.argv.includes('--summary')
  let cases
  if(offline){
    assert.equal(process.argv.at(-1),'--verify')
    cases=wins.length?rows(casesFile):[]
  }else{
    const {match}=await import('./arena-mistvale-v13.mjs')
    const {createFFA,playFFA}=await import('./mistvale-free-for-all.mjs')
    const {M}=await import('./mistvale-v135-runtime.mjs')
    const runtime={M,createFFA,playFFA,match}
    cases=await batch(file,'outcomes135/'+hashes['replay/final'],wins,j=>replay(j,runtime),process.argv[2])
    if(!cases)return
  }
  assert.equal(cases.length,wins.length)
  cases.forEach((g,i)=>verify(g,wins[i]))
  const lines=cases.map(g=>JSON.stringify(g)+'\n').join('')
  output(casesFile,lines)
  const report={hashes,sha:sha(lines),seats:'one-based',all:summarize(cases,jobs)}
  for(const key of ['persistent','added'])
    report[key]=summarize(cases.filter(g=>g.group===key),jobs.filter(j=>j.group===key))
  output(path('outcomes/summary.json'),JSON.stringify(report,null,2)+'\n')
  console.log(report.sha,report.all.wins,report.all.captures,report.all.lords)
}
if(import.meta.main||workerData?.startsWith?.('outcomes135/'))await main()
