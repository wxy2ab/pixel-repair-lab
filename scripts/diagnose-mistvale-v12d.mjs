// node scripts/diagnose-mistvale-v12d.mjs 2 --verify
// Historical, paired diagnosis only. It does not read V12.4 games or fit a
// controller. Compare BOTH newly won games and former wins now lost to V11.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {M} from './mistvale-v12c-runtime.mjs'
import {playLeague} from './mistvale-league.mjs'
import {dir,faction} from './mistvale-v12c-maps.mjs'
import {batch,rows,output,src,sha} from './mistvale-parallel.mjs'

const file=new URL(import.meta.url)
const read=name=>rows(new URL(name+'.jsonl',dir))
const won=t=>t.result.winner===t.seat
const clan=t=>faction(t.config,t.seat)
const cap=t=>t.config.townLimits?.actions??0
const bucket=t=>[clan(t)===4?'tide':'other',t.config.fog==='all'?'full':'partialOrClear',cap(t)].join('/')
const prior=read('baseline-duel'),current=read('test-duel'),coast=read('coast-test')
const primary=current.map((g,i)=>[prior[i],g])
const followup=coast.filter((_,i)=>i%2).map((g,i)=>[coast[2*i],g])
const training=[...read('train-duel'),...read('train-reserves'),...read('coast-train')]
  .filter(t=>clan(t)===4&&['standard','column'].includes(t.plan))
const trials=Object.values(Object.groupBy(training,g=>g.config.seed+'/'+g.seat))
  .map(g=>['standard','column'].map(p=>g.find(t=>t.plan===p)))
assert.deepEqual([primary.length,followup.length,trials.length],[160,80,150])
for(const [a,b] of [...primary,...followup,...trials]){
  assert.deepEqual([a.config,a.seat,a.openingHash],[b.config,b.seat,b.openingHash])
}
function summary(pairs){
  const wins=pairs.filter(([,b])=>won(b)).length
  const gained=pairs.filter(([a,b])=>!won(a)&&won(b)).length
  const lost=pairs.filter(([a,b])=>won(a)&&!won(b)).length
  return {games:pairs.length,priorWins:wins+lost-gained,wins,gained,lost,
    draws:pairs.filter(([,b])=>b.result.winner===null).length}
}
function profile(pairs){
  return {all:summary(pairs),byFogAndActions:Object.fromEntries(
    Object.entries(Object.groupBy(pairs,([a])=>bucket(a))).map(([k,g])=>[k,summary(g)]))}
}

// Read the acting player's own observation before each command. No changes
// to movement, visibility, search, seed, loadout or opponent are permitted.
function replay(row,prior){
  const {config,seat}=row
  const hash=createHash('sha256'),trace=[]
  const first={move:null,attack:null,hitLord:null,enemyTargetsLord:null,wind:null,enemyWind:null}
  const early={build:0,trade:0,recruit:0,craft:0,windMade:0,windSpent:0}
  const total={...early}
  let plan,last,opening
  const players=[0,1].map(j=>s=>{
    if(j!==seat)return M.v11Turn(s)
    const driver=prior?M.v12bTurn(s):M.v12cTurn(s)
    plan??=driver.plan.name
    return driver
  })
  const result=playLeague(config,players,s=>{
    opening??=sha(JSON.stringify([M.mapOf(s),s.units,s.gold,s.eco]))
  },(s,j,a)=>{
    const r=s.round
    hash.update(JSON.stringify([j,r,a])+'\n')
    const attack=a.kind==='attack',wind=a.kind==='use'&&a.item==='tailwind'
    const targetsLord=attack&&s.units.find(u=>u.id===a.target)?.type==='leader'
    if(j!==seat){
      if(targetsLord)first.enemyTargetsLord??=r
      if(wind)first.enemyWind??=r
      return
    }
    trace.push({round:r,a})
    if(a.kind==='move')first.move??=r
    if(attack)first.attack??=r
    if(targetsLord)first.hitLord??=r
    if(wind)first.wind??=r
    const inc=key=>{total[key]++;if(r<=6)early[key]++}
    if(['capital','build','upgrade'].includes(a.op))inc('build')
    if(['buy','sell'].includes(a.op))inc('trade')
    if(a.kind==='recruit')inc('recruit')
    if(a.op==='craft')inc('craft')
    if(a.op==='craft'&&a.type==='tailwind')inc('windMade')
    if(wind)inc('windSpent')
    if(a.kind==='end')last={round:r,wind:s.bag.tailwind??0,gold:s.gold[0],
      units:s.units.filter(t=>!t.side).length}
  })
  assert.equal(opening,row.openingHash)
  assert.deepEqual(result,row.result)
  assert.equal(hash.digest('hex'),row.actionsSHA256)
  const record={plan,rounds:result.rounds,result:won(row)?'win':result.winner===null?'draw':'loss',
    first,throughRound6:early,total,lastCompletedTurn:last,actionsSHA256:row.actionsSHA256}
  return {trace,record}
}
function compare({panel,pair:[a,b]}){
  const old=replay(a,true),next=replay(b,false)
  const n=old.trace.findIndex((cmd,i)=>JSON.stringify(cmd)!==JSON.stringify(next.trace[i]))
  assert.ok(n>=0)
  return {panel,seed:a.config.seed,seat:a.seat,race:clan(a),enemy:faction(a.config,1-a.seat),
    fog:a.config.fog,actionLimit:cap(a),change:won(a)?'lost':'gained',
    firstDifference:{index:n,prior:old.trace[n],next:next.trace[n]},
    prior:old.record,next:next.record}
}
const changes=Object.entries({primary,followup}).flatMap(([panel,pairs])=>pairs
  .filter(([a,b])=>won(a)!==won(b)).map(pair=>({panel,pair})))
const traces=await batch(file,sha(src(file)),changes,compare,process.argv[2]??2)
if(traces){
  const report={trainingStandardVsColumn:profile(trials),
    v12bVsV12c:{primary:profile(primary),followup:profile(followup)},traces}
  output(new URL('../q-v12d/duel-diagnosis.json',dir),JSON.stringify(report,null,2)+'\n')
  console.log('Verified paired replays',traces.length)
}
