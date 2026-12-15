// Retrospective only. Replay frozen V13.2 confirmation jobs, never feed a
// confirmation board or outcome into a fit, selector or validation contest.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {workerData} from 'node:worker_threads'
import {batch,output,rows,sha,src} from './mistvale-parallel.mjs'
import {match} from './arena-mistvale-v13.mjs'
import './mistvale-v13-fast.mjs'
const {M}=await import('./mistvale-v132-runtime.mjs')
const {createFFA,playFFA}=await import('./mistvale-free-for-all.mjs')
const file=new URL(import.meta.url)
const source=name=>new URL('../training/mistvale/q-v132/confirm/'+name,file)
const dest=name=>new URL('../training/mistvale/q-v133/diagnosis/'+name,file)
const sum=a=>a.reduce((x,y)=>x+y,0)
const round=x=>Math.round(x*1000)/1000
const mean=a=>a.length?round(sum(a)/a.length):null
const net=(a,seat)=>a[seat]*2-sum(a)
const signature=x=>sha(JSON.stringify(x))

// Mirror each legal command on an isolated board to observe exact strike and
// death events, including the last strike when a seat no longer gets a turn.
// No state from this board is supplied to a player.
function replay(record,anchor,firstOnly=false){
  const {i,config,seat}=record,n=config.sides
  const trace=createHash('sha256'),game=createFFA(config),{s}=game
  const plans=[],reply=[],shots=[],points={}
  let count=0,first=anchor,done=false,dealt=0,taken=0,weighted=0
  const model={...M.v132Model,track(t){
    const {moves,gain,q,pair,immediate,before,after}=t
    plans.push({round:s.round,moves,gain:round(gain),q:round(q),pair,immediate:round(immediate),
      potential:Object.fromEntries(Object.keys(after).map(k=>[k,round(after[k]-before[k])]))})
    first??={round:s.round,index:count,prefix:trace.copy().digest('hex'),moves}
  }}
  // Return to the old policy on the next activation. A two-piece plan in
  // the first activation remains intact, including its legality check.
  const api=Object.assign(Object.create(M),{v13Turn:v=>
    anchor||firstOnly&&plans.length?M.v131Turn(v):M.v132Turn(v,model)})
  function snapshot(name){
    if(points[name])return
    const r=game.result(),side=(seat-game.side+n)%n,alive=r.outAt[seat]===null
    const own=s.units.filter(u=>u.side===side),foes=s.units.filter(u=>u.side!==side)
    const leader=own.find(u=>u.type==='leader')
    const dist=(a,b)=>a.length&&b.length?Math.min(...a.flatMap(x=>b.map(y=>M.distance(x,y)))):null
    const actors=own.filter(u=>first.moves.some(a=>a.id===u.id))
    points[name]={hp:r.hp[seat],netHP:net(r.hp,seat),lord:r.lordHP[seat],losses:r.losses[seat],
      foeLosses:sum(r.losses)-r.losses[seat],units:own.length,actors:actors.length,
      nearest:dist(own,foes),actorGap:dist(actors,foes),lordGap:dist(leader?[leader]:[],foes),
      threats:leader?foes.filter(u=>M.distance(leader,u)<=M.stats(u).mp+M.stats(u).reach).length:null,
      goldRate:alive?M.income(s,side):0,sources:alive?s.eco.owners.filter(i=>i===side).length:0,
      dealt,taken,exchange:dealt-taken,weighted,eliminated:!alive,terminal:s.phase!=='playing'}
  }
  function advance(v,j,a){
    assert.equal(j,game.side)
    assert.equal(v.round,s.round)
    if(count===first?.index){
      assert.equal(j,seat)
      assert.equal(first.round,s.round)
      assert.equal(trace.copy().digest('hex'),first.prefix)
      if(anchor)assert.deepEqual(a,{kind:'end'})
      else assert.deepEqual(a,first.moves[0])
      const board=signature({...s,ffaId:0})
      if(anchor)assert.equal(board,anchor.board)
      else first.board=board
      snapshot('before')
    }
    trace.update(JSON.stringify([j,s.round,a])+'\n')
    if(count++<(first?.index??Infinity)||done)return void game.act(a)
    // Count complete cycles from this seat, even across a round boundary or
    // when eliminated opponents are skipped. Stop before advancing past +2.
    const tick=(s.round-first.round)*n+j-seat
    if(tick>=n)snapshot('reply')
    if(tick>n||tick===n&&a.kind==='end')snapshot('one')
    if(tick>2*n||tick===2*n&&a.kind==='end'){
      snapshot('two')
      done=true
      return void game.act(a)
    }
    if(tick>0&&tick<n){
      reply.push([j,a])
      if(a.kind==='attack'||a.kind==='skill')shots.push([j,a.id,a.target])
    }
    const owner=new Map(s.units.map(u=>[u.id,{us:u.side===(seat-j+n)%n,lord:u.type==='leader'}]))
    const events=game.act(a)
    if(a.kind!=='attack'&&a.kind!=='skill')return
    for(const e of events){
      if(!['strike','skill'].includes(e.kind)||!e.damage)continue
      const from=owner.get(e.id),to=owner.get(e.target)
      if(!from||!to||from.us===to.us)continue
      if(from.us)dealt+=e.damage
      else taken+=e.damage
      weighted+=(from.us?1:-1)*e.damage*(to.lord?2:1)
    }
  }
  try{
    const observe=(cfg,players,turn,action)=>playFFA(cfg,players,turn,(v,j,a)=>{
      action(v,j,a)
      advance(v,j,a)
    })
    const played=match({i,config,seat},{M:api,playFFA:observe})
    for(const key of firstOnly?['openingHash','terrainHash']:Object.keys(played))
      assert.deepEqual(played[key],record[key],key)
    assert.equal(trace.digest('hex'),played.actionsSHA256)
    // remnantTurns counts driver creation in playFFA, outside game.act.
    const mirror=game.result()
    for(const key in mirror)if(key!=='remnantTurns')assert.deepEqual(mirror[key],played.result[key],key)
    assert.equal(plans.length,firstOnly?1:record.changes)
    if(!firstOnly)assert.equal(plans.filter(p=>p.pair).length,record.pairs)
    assert.ok(first&&points.before)
    for(const name of ['reply','one','two'])snapshot(name)
    return {first,plans,points,shots,replyHash:signature(reply),actionsSHA256:played.actionsSHA256,
      win:played.result.winner===seat,rounds:played.result.rounds,reason:played.result.reason,
      outAt:played.result.outAt[seat],lord:played.result.lordHP[seat]}
  }finally{game.dispose()}
}

function diagnose({prior,final}){
  const {i,config,seat}=final
  assert.equal(config.fog,'off')
  const b=replay(final),a=replay(prior,b.first)
  const {first,plans}=b,before=b.points.before
  assert.deepEqual(a.points.before,before)
  // A game with no second intervention already is the ablation.
  const isolated=plans.length>1?replay(final,null,true):undefined
  if(isolated){
    assert.deepEqual(isolated.first,first)
    assert.deepEqual(isolated.plans,[plans[0]])
    assert.equal(isolated.replyHash,b.replyHash)
    assert.deepEqual(isolated.points.reply,b.points.reply)
    assert.equal(isolated.points.one.exchange,b.points.one.exchange)
  }
  for(const x of [a,b,isolated].filter(Boolean)){
    delete x.points.before
    delete x.first
    delete x.plans
  }
  const outcome=b.win?(a.win?'kept':'gained'):(a.win?'lost':'neither')
  return {i,config,seat,outcome,first,before,plans,changedReply:a.replyHash!==b.replyHash,
    changedTargets:signature(a.shots)!==signature(b.shots),prior:a,final:b,isolated}
}

const delta=(g,name,key)=>{
  const a=g.prior.points[name][key],b=g.final.points[name][key]
  return a===null||b===null?null:Number(b)-Number(a)
}
function corr(a,b){
  const ax=sum(a)/a.length,by=sum(b)/b.length
  const x=a.map(v=>v-ax),y=b.map(v=>v-by)
  const dot=(a,b)=>sum(a.map((v,i)=>v*b[i]))
  const scale=Math.sqrt(dot(x,x)*dot(y,y))
  return scale?round(dot(x,y)/scale):null
}
function describe(group){
  if(!group.length)return {games:0}
  const count=f=>group.filter(f).length
  const gain=group.map(g=>g.plans[0].gain)
  const outcome=group.map(g=>+g.final.win-Number(g.prior.win))
  const summary={games:group.length,maps:new Set(group.map(g=>g.config.seed)).size,
    gained:count(g=>!g.prior.win&&g.final.win),lost:count(g=>g.prior.win&&!g.final.win),
    priorWins:count(g=>g.prior.win),wins:count(g=>g.final.win),
    changedReply:count(g=>g.changedReply),changedTargets:count(g=>g.changedTargets),
    forecastGain:mean(gain),forecastVsOutcome:corr(gain,outcome)}
  for(const name of ['reply','one','two']){
    const stats={},sample={}
    for(const key in group[0].prior.points[name]){
      const values=group.map(g=>delta(g,name,key)).filter(x=>x!==null)
      stats[key]=mean(values)
      if(values.length!==group.length)sample[key]=values.length
    }
    const exchange=group.map(g=>delta(g,name,'exchange'))
    summary[name]={delta:stats,availablePairs:sample,improved:exchange.filter(x=>x>0).length,
      worse:exchange.filter(x=>x<0).length,forecastVsExchange:corr(gain,exchange),
      forecastVsWeighted:corr(gain,group.map(g=>delta(g,name,'weighted'))),
      potentialVsExchange:corr(group.map(g=>g.plans[0].potential.value),exchange),
      qVsExchange:corr(group.map(g=>g.plans[0].q),exchange),
      exchangeVsOutcome:corr(exchange,outcome)}
  }
  return summary
}
// Conditional intervals on the boards with a changed action. Keep seat
// rotations together and sample within the same number of participants.
function intervals(data){
  const strata=Object.values(Object.groupBy(data,g=>g.config.sides))
    .map(a=>Object.values(Object.groupBy(a,g=>g.config.seed)))
  const samples={first:[],second:[],increment:[],extraLosses:[]}
  let seed=133093
  const choice=a=>a[Math.floor(a.length*((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296))]
  for(let i=0;i<4000;i++){
    const draw=strata.flatMap(maps=>maps.flatMap(()=>choice(maps)))
    const first=draw.map(g=>delta(g,'one','exchange'))
    const second=draw.map(g=>delta(g,'two','exchange'))
    samples.first.push(mean(first))
    samples.second.push(mean(second))
    samples.increment.push(mean(second.map((v,j)=>v-first[j])))
    samples.extraLosses.push(mean(draw.map(g=>delta(g,'two','losses'))))
  }
  return Object.fromEntries(Object.entries(samples).map(([key,a])=>{
    a.sort((u,v)=>u-v)
    return [key,[a[99],a[3900]]]
  }))
}
function summarize(data){
  const groups={all:()=>true,solo:g=>!g.plans.some(p=>p.pair),pair:g=>g.plans.some(p=>p.pair),
    firstPair:g=>g.plans[0].pair,single:g=>g.plans.length===1,repeat:g=>g.plans.length>1,
    changedTargets:g=>g.changedTargets,sameTargets:g=>!g.changedTargets,
    gained:g=>g.outcome==='gained',lost:g=>g.outcome==='lost',
    positive:g=>delta(g,'one','exchange')>0,zero:g=>delta(g,'one','exchange')===0,
    negative:g=>delta(g,'one','exchange')<0,
    liveAtOne:g=>[g.prior,g.final].every(a=>!a.points.one.terminal&&!a.points.one.eliminated)}
  for(const key of ['sides','mode','victory'])
    for(const v of new Set(data.map(g=>g.config[key])))groups[key+'-'+v]=g=>g.config[key]===v
  const grouped=Object.fromEntries(Object.entries(groups).map(([k,f])=>[k,describe(data.filter(f))]))
  const isolated=data.map(g=>({...g,final:g.isolated??g.final}))
  const repeats=data.filter(g=>g.isolated)
  return {...grouped,firstOnly:describe(isolated),subsequent:{games:repeats.length,
    gained:repeats.filter(g=>!g.isolated.win&&g.final.win).length,
    lost:repeats.filter(g=>g.isolated.win&&!g.final.win).length}}
}
async function main(){
  const identity='diagnose-v133/'+sha(src(file))
  if(workerData)return batch(file,identity,null,diagnose)
  const [n]=process.argv.slice(2),mode=process.argv.at(-1)
  assert.ok(['--write','--verify'].includes(mode))
  const read=arm=>{
    const path=source(arm+'.jsonl'),meta=JSON.parse(src(source(arm+'.json')))
    assert.equal(meta.sha,sha(src(path)))
    return {meta,data:rows(path)}
  }
  const prior=read('prior'),final=read('final')
  assert.equal(prior.data.length,final.data.length)
  const jobs=[]
  for(const [j,b] of final.data.entries()){
    const a=prior.data[j]
    for(const key of ['i','seat','config','openingHash','terrainHash'])assert.deepEqual(a[key],b[key])
    assert.equal(!!b.changes,a.actionsSHA256!==b.actionsSHA256)
    if(b.changes)jobs.push({prior:a,final:b})
    else assert.deepEqual(a.result,b.result)
  }
  assert.equal(jobs.length,final.meta.changed)
  const summaryOnly=process.argv.includes('--summary')
  const cases=summaryOnly?rows(dest('cases.jsonl')):await batch(file,identity,jobs,diagnose,n)
  assert.equal(cases.length,jobs.length)
  for(const [j,g] of cases.entries()){
    const {prior:a,final:b}=jobs[j]
    assert.deepEqual([g.i,g.config,g.seat],[b.i,b.config,b.seat])
    assert.deepEqual([g.prior.actionsSHA256,g.final.actionsSHA256],[a.actionsSHA256,b.actionsSHA256])
    assert.equal(g.prior.win,a.result.winner===a.seat)
    assert.equal(g.final.win,b.result.winner===b.seat)
    assert.equal(g.plans.length,b.changes)
    assert.equal(!!g.isolated,b.changes>1)
  }
  const lines=cases.map(r=>JSON.stringify(r)+'\n').join('')
  if(summaryOnly)assert.equal(sha(lines),JSON.parse(src(dest('summary.json'))).sha)
  const summary={prior:prior.meta.sha,final:final.meta.sha,sha:sha(lines),paired:final.meta.paired.all,
    unchanged:final.data.length-cases.length,interventions:sum(cases.map(r=>r.plans.length)),
    intervals:intervals(cases),groups:summarize(cases)}
  output(dest('cases.jsonl'),lines,summaryOnly?'--verify':mode)
  output(dest('summary.json'),JSON.stringify(summary,null,2)+'\n')
  console.log(summary.groups.all)
}
if(import.meta.main||workerData?.startsWith('diagnose-v133/'))await main()
