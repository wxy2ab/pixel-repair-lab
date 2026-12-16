// Attribution on preserved V13.6 panels. No fitting or new candidate search.
// Replay stored teacher commands to observe public states; the only fresh AI
// executions are the first map of each size, all seats, checked by hash.
import assert from 'node:assert/strict'
import {isDeepStrictEqual} from 'node:util'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {M} from './mistvale-v136-runtime.mjs'
import {createFFA,playFFA} from './mistvale-free-for-all.mjs'
import {match} from './arena-mistvale-v13.mjs'
import {json,read,lines,path} from './arena-mistvale-v136.mjs'
import {src,sha,output} from './mistvale-parallel.mjs'

const sources={}
function panel(id){
  const meta=json(id),rows=read(id)
  sources[id]=sha(lines(rows))
  assert.equal(sources[id],meta.sha,id)
  assert.equal(rows.length,meta.games)
  return rows
}
function info(id){
  sources[id]=sha(src(path(id+'.json')))
  return json(id)
}
const seed=t=>t.config.seed+'/'+t.seat
const sum=(a,f)=>a.reduce((v,t,i)=>v+Number(f(t,i)),0)
const round=x=>Math.round(x*1e6)/1e6
const distinct=a=>new Set(a).size
const group=(a,key,f)=>Object.fromEntries(Object.entries(Object.groupBy(a,key)).map(([k,v])=>[k,f(v)]))
const win=t=>t.result.winner===t.seat
const action=f=>M.v136Pick(f)
const mapCount=a=>distinct(a.map(t=>t.config.seed))
const differs=(t,b)=>t.actionsSHA256!==b.actionsSHA256
const camp=panel('camp/base'),league=panel('league/base')
const first=panel('search/camp-1'),second=panel('search/camp-2')
const fit=info('fit/pass-2'),selection=info('fit/selection-2')
const start=M.v136Weights.policy.start
assert.deepEqual({...fit.weights,policy:fit.candidates[selection.selected]},M.v136Weights)
assert.equal(fit.policy,sha(src(new URL('../games/mistvale/v136-policy.js',import.meta.url))))
function frames(id,base){
  const data=panel('frames/'+id)
  return data.map((t,i)=>{
    assert.equal(t.actionsSHA256,base[i].actionsSHA256)
    return t.frames
  })
}
const campFrames=frames('camp',camp),leagueFrames=frames('league',league)

function decisions(rows){
  const eligible=rows.map(seq=>seq.filter(t=>t.round>=start))
  const active=eligible.filter(seq=>seq.length)
  const windows=active.map(seq=>seq.map(f=>f.pick??action(f)))
  const adjacent=windows.flatMap(seq=>seq.slice(1).map((next,i)=>({old:seq[i],next})))
  const picks=windows.flat()
  const switches=adjacent.filter(t=>t.next!==t.old)
  return {games:rows.length,eligible:active.length,turns:picks.length,
    interventions:sum(picks,a=>a!=='base'),picks:group(picks,x=>x,a=>a.length),
    adjacent:adjacent.length,switches:switches.length,
    optionToOption:sum(switches,t=>t.old!=='base'&&t.next!=='base'),
    atLeastFive:sum(windows,seq=>sum(seq,(x,i)=>i>0&&x!==seq[i-1])>=5)}
}

// For both passes, the first four alternatives share the same parent,
// observation, start and duration. The other two may change all but parent.
// The restricted selector takes a measured edit only when that exact arm
// was sampled; otherwise it keeps the parent. It never extrapolates a win.
function campPass(pass){
  const cases=second.map((t,i)=>{
    const a=first[i],base=camp[i],end=pass===1?a:t
    assert.equal(seed(t),seed(a))
    assert.equal(seed(t),seed(base))
    assert.equal(t.initialHash,base.actionsSHA256)
    assert.deepEqual(t.attempts.slice(0,a.attempts.length),a.attempts)
    const parent=pass===1?t.initial:a.best,score=pass===1?t.baseline:a.score
    const hash=pass===1?t.initialHash:a.hash
    const six=t.attempts.filter(x=>x.pass===pass)
    assert.equal(six.length,6)
    assert.ok(six.every(x=>x.parent===hash&&x.parentScore===score&&x.x.round===x.start))
    const four=six.slice(0,4),head=four[0]
    assert.equal(distinct(four.map(x=>x.arm)),4)
    for(const alt of four){
      assert.deepEqual(alt.x,head.x)
      assert.equal(alt.length,head.length)
    }
    const observed=campFrames[i].find(f=>f.round===head.start)
    if(pass===1&&observed)assert.deepEqual(observed,head.x)
    const best=six.reduce((prev,x)=>x.score>prev.score?x:prev,{score,hash,result:parent})
    assert.equal(end.hash,best.hash)
    assert.deepEqual(end.best,best.result)
    assert.equal(end.score,best.score)
    const label=action(head.x)
    const chosen=four.find(x=>x.arm===label)
    const wins=x=>x.result.winner===t.seat
    const edits=six.map(x=>({arm:x.arm,win:wins(x),delta:x.score-score,vsStart:x.score-t.baseline,
      startsLate:x.delta?.after?.[1]>x.start,changed:x.hash!==hash,duration:x.length}))
    return {base:win(base),parent:parent.winner===t.seat,editedParent:hash!==t.initialHash,
      final:best.result.winner===t.seat,better:end.score>score,scoreGain:end.score-score,
      edits,pick:chosen?wins(chosen):parent.winner===t.seat,used:!!chosen,unsupported:!chosen&&label!=='base'}
  })
  function outcomes(a){
    const edits=a.flatMap(t=>t.edits)
    const four=a.flatMap(t=>t.edits.slice(0,4))
    return {games:a.length,initial:sum(a,t=>t.base),parent:sum(a,t=>t.parent),
      four:{fixed:group(four,t=>t.arm,v=>({n:v.length,wins:sum(v,t=>t.win)})),
        meanWins:sum(four,t=>t.win)/4,anyWins:sum(a,t=>t.edits.slice(0,4).some(x=>x.win)),
        bestWithParent:sum(a,t=>t.parent||t.edits.slice(0,4).some(x=>x.win)),
        supportedPicks:sum(a,t=>t.used),unsupported:sum(a,t=>t.unsupported),pickOrParentWins:sum(a,t=>t.pick)},
      six:{branches:edits.length,wins:sum(edits,x=>x.win),meanWins:round(sum(edits,x=>x.win)/6),
        improved:sum(edits,x=>x.delta>0),worse:sum(edits,x=>x.delta<0),
        fromNonwin:sum(a,t=>!t.parent&&sum(t.edits,x=>x.win)),
        lostWins:sum(a,t=>t.parent&&sum(t.edits,x=>!x.win)),
        meanVsStart:round(sum(edits,x=>x.vsStart)/edits.length),
        meanVsParent:round(sum(edits,x=>x.delta)/edits.length),
        changed:sum(edits,x=>x.changed),delayed:sum(edits,x=>x.startsLate),
        durations:group(edits,x=>x.duration,v=>v.length)},
      keptBest:{wins:sum(a,t=>t.final),improved:sum(a,t=>t.better),net:sum(a,t=>t.final&&!t.parent),
        meanGain:round(sum(a,t=>t.scoreGain)/a.length)}}
  }
  return {all:outcomes(cases),byParent:group(cases,t=>t.editedParent?'edited':'original',outcomes)}
}

function compare(base,next){
  assert.equal(base.length,next.length)
  for(const [j,t] of next.entries())for(const k of ['config','seat','openingHash','terrainHash'])
    assert.deepEqual(t[k],base[j][k])
  return {maps:mapCount(base),games:base.length,before:sum(base,win),wins:sum(next,win),
    gained:sum(next,(t,i)=>win(t)&&!win(base[i])),lost:sum(next,(t,i)=>!win(t)&&win(base[i])),
    timeoutBefore:sum(base,t=>t.result.reason==='timeout'),timeoutAfter:sum(next,t=>t.result.reason==='timeout'),
    changed:sum(next,(t,i)=>differs(t,base[i]))}
}
function fixedOptions(){
  const arms=Object.keys(fit.sources).filter(k=>k.startsWith('league/')&&k!=='league/base').map(k=>k.split('/')[1])
  const tests=Object.fromEntries(arms.map(k=>[k,panel('league/'+k)]))
  const fixed=Object.fromEntries(arms.map(k=>[k,compare(league,tests[k])]))
  const at17=leagueFrames.map(seq=>seq.find(f=>f.round===17))
  const winners=league.map((t,i)=>arms.filter(k=>win(tests[k][i])).length)
  const picks=at17.map(f=>f?action(f):'base')
  const chosen=league.map((t,i)=>tests[picks[i]]?.[i]??t)
  return {fixed,available:sum(at17,Boolean),uniformWins:round(sum(winners,x=>x)/arms.length),
    bestWithBase:sum(league,(t,i)=>win(t)||winners[i]>0),
    unsupported:sum(picks,k=>k!=='base'&&!tests[k]),pickOrBase:compare(league,chosen)}
}

// Measure agreement on actual teacher states, not on later states of the
// unedited match. No fresh decisions enter the board. The model gets only
// view(), while true HP is read separately for retrospective visibility.
function teacherTrajectory(g){
  const {seat,config,orders,plan}=g
  assert.equal(sha(lines(orders)),g.actionsSHA256)
  const game=createFFA(config),{s}=game
  const steps=[]
  const converted=win(g)&&g.initial.winner!==seat
  let orphan=false,seen=0,driver
  try{
    for(const [j,round,a] of orders){
      assert.equal(game.side,j)
      assert.equal(s.round,round)
      const live=s.units.some(u=>!u.side&&u.type==='leader')
      if(!orphan&&!live){game.remnantTurns[j]++;orphan=true}
      if(j===seat&&round!==seen&&live){
        seen=round
        const view=game.view(),f=M.v136Frame(view)
        const pick=action(f)
        const teacher=plan.findLast(t=>round>=t.start&&round<t.start+t.length)?.arm??'base'
        const trueHp=sum(s.units,u=>u.side?u.hp:0)
        assert.ok(trueHp>=f.opposition)
        steps.push({round,teacher,pick,hidden:trueHp>f.opposition,foes:f.foes,
          flip:f.hp>f.opposition&&f.hp<=trueHp,visible:f.opposition,trueHp})
        // For the conversions also compare actual orders. Reset on teacher
        // states each turn. Once an order differs, later decisions from the
        // same driver would depend on a board that was never reached.
        driver=null
        if(converted&&teacher!=='base'){
          driver=M.v136Turn(view)
          assert.equal(driver.plan.name,pick)
          Object.assign(steps.at(-1),{orders:0,prefix:0})
        }
      }
      if(j===seat&&live&&driver){
        const t=steps.at(-1)
        if(t.prefix===t.orders){
          const predicted=driver.next(game.view())
          if(predicted&&isDeepStrictEqual(JSON.parse(JSON.stringify(predicted)),a))t.prefix++
        }
        t.orders++
      }
      assert.ok(game.act(a))
      if(game.side!==j||a.kind==='end')orphan=false
    }
    assert.deepEqual(game.result(),g.result)
  }finally{game.dispose()}
  return {steps,fog:config.fog,converted}
}

function teacher(){
  const id='replays/camp-2',meta=json(id)
  const stream=gunzipSync(readFileSync(path(id+'.jsonl.gz'))).toString('utf8')
  sources[id]=sha(stream)
  assert.equal(sources[id],meta.sha)
  assert.equal(meta.source,sources['search/camp-2'])
  const games=stream.trimEnd().split('\n').map(JSON.parse)
  const retained=second.filter(t=>t.score>t.baseline)
  assert.equal(games.length,retained.length)
  for(const [i,t] of games.entries()){
    assert.equal(seed(t),seed(retained[i]))
    assert.deepEqual(t.plan,retained[i].plan)
    assert.equal(t.actionsSHA256,retained[i].hash)
  }
  const data=games.map(teacherTrajectory)
  const segments=seq=>{
    const runs=[]
    for(const [i,s] of seq.entries()){
      if(s.teacher==='base')continue
      if(s.teacher!==seq[i-1]?.teacher||s.round!==seq[i-1]?.round+1)runs.push([])
      runs.at(-1).push(s)
    }
    return runs
  }
  const right=t=>t.pick===t.teacher
  function similarity(rows){
    const runs=rows.flatMap(g=>segments(g.steps)),all=rows.flatMap(g=>g.steps)
    const active=runs.flat()
    const agree=t=>right(t)&&t.round>=start
    return {games:rows.length,frames:all.length,teacherActive:active.length,
      matched:sum(active,right),beforeStart:sum(active,s=>s.round<start),
      matchedAfterStart:sum(active,agree),substitutedBase:sum(active,t=>t.pick==='base'),
      extraOnBase:sum(all,t=>t.teacher==='base'&&t.pick!=='base'),
      runs:runs.length,firstAgreed:sum(runs,r=>right(r[0])),allAgreed:sum(runs,r=>r.every(right)),
      length3:sum(runs,r=>r.length>=3),first3:sum(runs,r=>r.length>=3&&r.slice(0,3).every(right)),
      any3:sum(runs,r=>r.some((t,i)=>i>=2&&right(t)&&right(r[i-1])&&right(r[i-2]))),
      byArm:group(active,s=>s.teacher,a=>({turns:a.length,agreed:sum(a,right)}))}
  }
  function visibility(rows){
    const x=rows.flatMap(t=>t.steps).filter(t=>t.round>=start)
    return {games:rows.length,turns:x.length,hidden:sum(x,t=>t.hidden),flipped:sum(x,t=>t.flip),
      flippedInterventions:sum(x,t=>t.flip&&t.pick!=='base'),
      unseen:sum(x,t=>t.hidden&&!t.foes),hp:sum(x,t=>t.trueHp),visible:sum(x,t=>t.visible)}
  }
  const converted=data.filter(t=>t.converted)
  const runs=converted.flatMap(t=>segments(t.steps))
  const active=runs.flat()
  assert.ok(active.every(t=>t.orders>0))
  const same=t=>t.prefix===t.orders
  const orders={turns:active.length,firstOrder:sum(active,t=>t.prefix>=1),allOrders:sum(active,same),
    matchingOrdersDifferentArm:sum(active,t=>same(t)&&t.pick!==t.teacher),
    matchingArmDifferentOrders:sum(active,t=>!same(t)&&t.pick===t.teacher),
    exactRuns:sum(runs,r=>r.every(same)),first3:sum(runs,r=>r.length>=3&&r.slice(0,3).every(same)),
    any3:sum(runs,r=>r.some((t,i)=>i>=2&&same(t)&&same(r[i-1])&&same(r[i-2])))}
  return {agreement:similarity(data),converted:similarity(converted),orders,
    switches:decisions(data.map(t=>t.steps)),visibility:group(data,t=>t.fog,visibility)}
}

// A small fixed replay check of the actual dynamic controller. Aggregate
// action counters cannot recover its turn labels. Choose by map order only.
function sample(data){
  const cases=data.filter(g=>g.i===0)
  assert.equal(cases.length,9)
  const logs=cases.map(t=>{
    const {i,config,seat}=t,steps=[]
    const api=Object.assign(Object.create(M),{
      v13Turn(s){
        const turn=M.v136Turn(s)
        steps.push({round:s.round,pick:turn.plan.name})
        return turn
      },v12dTurn:s=>M.v131Turn(s)
    })
    const tested=match({i,config,seat},{M:api,playFFA})
    assert.equal(tested.actionsSHA256,t.actionsSHA256)
    assert.deepEqual(tested.result,t.result)
    return {seed:config.seed,seat,steps}
  })
  return {ids:logs.map(g=>g.seed+'/'+(g.seat+1)),...decisions(logs.map(g=>g.steps))}
}

const fresh=panel('fresh/final')
const evidence={start,fit:{maps:fit.maps,frames:fit.states,edits:fit.edits,risk:fit.risk,arms:fit.arms,
  selection:selection.selected},camp:{one:campPass(1),two:campPass(2)},league:fixedOptions(),
  decisions:{camp:decisions(campFrames),league:decisions(leagueFrames),combined:decisions([...campFrames,...leagueFrames])},
  teacher:teacher(),freshSample:sample(fresh),panels:{
    chosen:compare(panel('advanced/base'),panel('advanced/pass2-'+selection.selected)),
    fresh:compare(panel('fresh/base'),fresh),transfer:compare(panel('transfer/base'),panel('transfer/final')),
    finisher:compare(panel('safety/base'),panel('safety/safe'))}}
for(const [id,hash] of Object.entries(fit.sources))assert.equal(sources[id],hash,id)
output(path('../q-v137/diagnosis.json'),JSON.stringify({sources,...evidence},null,2)+'\n')
console.log('Verified V13.7 diagnostics',sha(JSON.stringify(evidence)))
