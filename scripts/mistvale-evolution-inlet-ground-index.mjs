// A separate, single-designated-seat SEARCH ledger. A full baseline game
// does not turn the other physical seats into training observations.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {readFileSync} from 'node:fs'
import {home,save,get,digest} from './mistvale-evolution-inlet-purse-data.mjs'
import {improves} from './mistvale-evolution-inlet-purse-fit.mjs'
import {indexSeat} from './mistvale-evolution-inlet-frontier.mjs'
import {capture,load} from './mistvale-evolution-inlet-ground-index-source.mjs'
import {signals} from './mistvale-evolution-inlet-ground-index-view.mjs'

export const root=join(home,'../inlet-ground-index')
const revision=digest(['','-source','-view'].map(s=>readFileSync(
  new URL('./mistvale-evolution-inlet-ground-index'+s+'.mjs',import.meta.url),'utf8').replaceAll('\r\n','\n')))
const unique=xs=>new Set(xs).size
const count=(xs,f)=>xs.filter(f).length
const labels=['guild','line']

// Treat timing shifts and alternate axes as executions of the same idea.
// The first turn at which a policy can influence play includes pre-saving.
export function describe({stream,arm,q}){
  if(arm==='base')return {strategy:'base',variant:'base',start:1}
  if(stream==='ground-play')return {strategy:q.program,variant:q.mode,start:q.start}
  if(stream==='ground-line')return {strategy:'hold',
    variant:[q.until,q.radius,q.hire??'none'].join('/'),start:1}
  if(stream==='ground-counter')return {strategy:'counter-'+q.kind,variant:q.parent+'/'+q.at,start:q.at}
  if(q.family==='defend')return {strategy:'defend',variant:q.move?'move':'stay',start:2}
  if(q.kind==='team')return {strategy:'team',variant:'axis/'+q.axis,start:q.start}
  assert.ok(['rider','bow'].includes(q.kind))
  return {strategy:'rush-'+q.kind,variant:'at/'+q.at,start:q.at-(q.save??1)}
}

function record(t,seat){
  const {one,...source}=t,{observations,orders,data}=one
  const firstTurns=[],actions=[]
  for(const [offset,[k,r,a]] of data.trace.entries()){
    if(k!==seat)continue
    if(firstTurns.at(-1)?.[0]!==r)firstTurns.push([r,offset])
    if(a.kind==='recruit'||a.kind==='hireHero')actions.push([offset,a.kind])
  }
  for(const e of observations)assert.ok(Number.isInteger(e.offset)&&data.trace[e.offset][0]===seat)
  const notified=orders[seat].map(o=>[o.offset,o.stage])
  return {...source,...describe(t),firstTurns,actions,notified,
    observations:observations.map(o=>[o.offset,o.value.stage??null]),observationDigest:digest(observations)}
}

export function coverage(attempts){
  const groups={}
  for(const k of new Set(attempts.map(t=>t.strategy))){
    const arms=attempts.filter(t=>t.strategy===k)
    const changed=arms.filter(t=>t.diff)
    groups[k]={attempts:arms.length,variants:unique(arms.map(t=>t.variant)),
      trajectories:unique(arms.map(t=>t.hash)),changed:unique(changed.map(t=>t.hash)),
      reached:count(arms,t=>t.frames.entry),notified:count(arms,t=>t.notified.length)}
  }
  return groups
}

function seatRecord({map,model,n,trials,pair},cut){
  const {i,seat}=map,base=trials[0].y
  const {attempts,traces,frontier}=indexSeat(trials.map(t=>record(t,seat)))
  for(const a of attempts)assert.equal(a.weight,+a.novel)
  const original=base.win,rescued=!original&&!!frontier.length
  const improved=original&&traces.some(t=>improves(base,t))
  return {n,i,seat,pair,map,model,closed:pair<=cut.closed,rescueClosed:pair<=cut.rescue,
    original,rescued,improved,attempts,traces,frontier,coverage:coverage(attempts)}
}
function brief(r){
  const {i,seat,pair,original,rescued,improved,frontier,traces,attempts,coverage:c}=r
  const keys=Object.keys(c).filter(k=>k!=='base')
  const wins=traces.filter(t=>t.win),victors=new Set(wins.map(t=>t.hash))
  const result=arm=>+victors.has(attempts.find(t=>t.arm===arm).hash)
  return {i,seat,pair,players:r.map.players,attempts:attempts.length,unique:traces.length,
    wins:wins.length,timeouts:count(traces,t=>t.timeout),frontier:frontier.length,original,rescued,improved,
    winningArms:attempts.filter(t=>victors.has(t.hash)).map(t=>t.arm),
    single:keys.filter(k=>c[k].variants===1),same:keys.filter(k=>c[k].variants>1&&c[k].trajectories===1),
    unchanged:keys.filter(k=>!c[k].changed),
    reserveDelta:Object.fromEntries(labels.map(k=>[k,result(k+'-reserve')-result(k+'-cover')]))}
}
export function summarize(records,closed){
  const seats=records.map(brief)
  const flips=[]
  for(let j=0;j<closed;j++){
    const [a,b]=seats.slice(2*j,2*j+2)
    for(const k of labels)if(a.reserveDelta[k]*b.reserveDelta[k]<0)flips.push({pair:j+1,strategy:k})
  }
  const totals={designated:records.length}
  for(const k of ['attempts','unique','wins','timeouts','frontier','original','rescued','improved'])
    totals[k]=seats.reduce((n,t)=>n+Number(t[k]),0)
  const unresolved=seats.filter(t=>!t.frontier).map(t=>[t.i,t.seat])
  assert.equal(totals.designated,totals.original+totals.rescued+unresolved.length)
  const streams={}
  for(const r of records)for(const t of r.attempts){
    const x=streams[t.stream]??={attempts:0,newTraces:0,newWins:0}
    x.attempts++;x.newTraces+=t.weight
    if(r.traces.find(y=>y.hash===t.hash).win)x.newWins+=t.weight
  }
  return {totals,streams,unresolved,flips,seats}
}

export function project(cut=capture()){
  const {proof,sessions}=load(cut)
  const observations=signals(sessions,describe),records=sessions.map(s=>seatRecord(s,cut))
  const report=summarize(records,cut.closed)
  const plan={revision,split:'search',scope:'designated-seat-only',usage:'offline-only',cut,proof,
    records:digest(records),signals:digest(observations),report:digest(report)}
  const key=digest(plan),summary={key,cut,frames:observations.length,...report}
  return {plan,records,signals:observations,summary}
}
export function build(verifyKey){
  if(verifyKey!==undefined)assert.match(verifyKey,/^[a-f0-9]{64}$/)
  const cut=verifyKey?get(join(root,verifyKey),'plan').cut:capture()
  const data=project(cut),{key}=data.summary
  if(verifyKey)assert.equal(key,verifyKey)
  for(const [name,x] of Object.entries(data))save(join(root,key),name,x,!!verifyKey)
  return data.summary
}
if(import.meta.main){
  const flags=process.argv.slice(2)
  let result
  if(flags.length===1&&flags[0]==='--snapshot')result=build()
  else if(flags.length===2&&flags[0]==='--verify')result=build(flags[1])
  else if(!flags.length)result=project().summary
  else throw Error('Expected --snapshot or --verify <key>')
  const {key,cut,frames,totals,streams,unresolved,flips}=result
  console.log(JSON.stringify({key,cut,frames,totals,streams,unresolved,flips}))
}
