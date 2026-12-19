import assert from 'node:assert/strict'
import test from 'node:test'
import {fitModel,inputs,names,predict,probes} from '../scripts/mistvale-evolution-race-learn.mjs'
import {allocate,alternatives,archive,choose,summary} from '../scripts/mistvale-evolution-race-search.mjs'

const forbidden=()=>assert.fail('Read a hidden or unpaid observation')
function frame(round,offset,score=0){
  const x={score,powerLead:0,power:240,hp:185,lordHealth:1,lordHp:48,lordLethal:0,
    lordDamage:0,lordReachRisk:0,lordKill:0,lordAttack:0,visibleLords:0,weakestLordHealth:0,
    lordGuards:1,lordExits:3,lordHealers:0,exploredShare:.3,landContact:.2,passLead:0,
    ridgeLead:0,bridgeLead:0,passGuards:1,ownCover:16,ownGround:4,highFire:0,shielded:2,
    trios:1,isolated:0,heroes:1,readyDamage:10,hostileDamage:15,killTargets:0,atRisk:1,
    freeShots:0,gold:13,income:5,buildings:2,project:0,troopOptions:1,potion:0,potionReady:0,
    remaining:42-round,city:0,fog:1}
  return {round,offset,x}
}
function query(arms=['line','hire']){
  return {players:3,original:{actions:100,losses:12,win:false,timeout:false},
    control:[frame(4,12),frame(5,22),frame(7,29),frame(8,36),frame(10,50,-.7)],
    options:Object.fromEntries(arms.map((arm,i)=>[arm,{round:4,offset:18+i}]))}
}
const plan=q=>Object.keys(q.options).map(arm=>({arm,marginal:.5}))
const trial=(actions,win,...turns)=>({turns,result:{actions,win,hash:'trace-'+actions}})
// Tie the opening scores and make a paid checkpoint less attractive
// than a fresh branch. No fitted weights or external games are required.
function model(q,arm='line'){
  const head=(x,bias)=>({win:x.map((_,i)=>i?0:bias),cost:x.map(()=>0)})
  return {version:1,open:head(inputs(q,arm),0),roll:head(inputs(q,arm,frame(7,31)),-6)}
}

test('charge the entire opening on every new branch and count an exact last-command victory',()=>{
  const q=query(),games={line:trial(40,false),hire:trial(28,true)}
  const run=n=>allocate(q,plan(q),null,'reference',n,k=>archive(games[k]))
  const short=run(67)
  assert.deepEqual([short.winner,short.spent,short.completed,short.branches],[null,67,1,2])
  assert.deepEqual(short.log.map(t=>[t.before,t.spent,t.limit]),[[0,40,67],[0,27,27]])
  assert.ok(short.log[1].cut)
  assert.ok(!('win' in short.log[1])&&!('hash' in short.log[1]))
  for(const budget of [68,120]){
    const full=run(budget)
    assert.deepEqual([full.winner,full.spent,full.completed],['hire',68,2])
  }
  // A new learned branch needs at least the prefix plus the first edit.
  const one=query(['line']),m=model(one)
  const skip=allocate(one,plan(one),m,'compare',18,forbidden)
  assert.deepEqual([skip.spent,skip.branches,skip.log],[0,0,[]])
  const hit=allocate(one,plan(one),m,'compare',19,()=>archive(trial(19,true)))
  assert.deepEqual([hit.spent,hit.winner],[19,'line'])
})

test('exact checkpoint boundary does not expose the next turn or unpaid terminal label',()=>{
  const turns=[{round:7,offset:32,get x(){return forbidden()}}]
  const result={actions:33,get win(){return forbidden()},get hash(){return forbidden()}}
  const q=query(['line'])
  const run=allocate(q,plan(q),model(q),'compare',32,()=>archive({turns,result}))
  assert.ok(run.log[0].cut)
  assert.deepEqual([run.spent,run.winner,run.completed],[32,null,0])
  assert.ok(!('turn' in run.log[0])&&!('score' in run.log[0]))
  // Opposite future outcomes and durations give exactly the same log.
  for(const t of [trial(33,false,frame(7,32,-1)),trial(999,true,frame(7,32,1))])
    assert.deepEqual(allocate(q,plan(q),model(q),'compare',32,()=>archive(t)),run)
})

test('switch and resume the same cursor, billing each paid prefix only once',()=>{
  const q=query(),made=[],closed=[],games={
    line:trial(55,true,frame(7,32,-.3),frame(10,42,.4)),hire:trial(29,false)}
  const run=allocate(q,plan(q),model(q),'compare',84,arm=>{
    made.push(arm)
    const cursor=archive(games[arm])
    return {advance:cursor.advance,dispose(){closed.push(arm);cursor.dispose()}}
  })
  assert.deepEqual(made,['line','hire'])
  assert.deepEqual(closed,['hire','line'])
  assert.deepEqual(run.log.map(t=>[t.arm,t.before,t.limit,t.spent,t.until]),[
    ['line',0,84,32,7],['hire',0,52,29,7],['line',32,23,10,10],['line',42,13,13,14]
  ])
  assert.deepEqual([run.winner,run.spent,run.switched,run.branches,run.completed],['line',84,1,2,2])
  assert.equal(run.log[0].score,-.3)
  assert.ok(run.log[2].estimate.p<run.log[0].estimate.p)
})

test('stop at first victory and release suspended cursors even if a later branch fails',()=>{
  const q=query(),m=model(q)
  for(const fail of [false,true]){
    const closed=[]
    const run=()=>allocate(q,plan(q),m,'compare',100,arm=>{
      const late={round:10,offset:65,get x(){return forbidden()}}
      const cursor=archive(arm==='line'?trial(80,true,frame(7,32),late):trial(30,true))
      return {advance(...args){
        if(fail&&arm==='hire')throw Error('interrupted')
        return cursor.advance(...args)
      },dispose(){closed.push(arm);cursor.dispose()}}
    })
    if(fail)assert.throws(run,/interrupted/)
    else{
      const r=run()
      assert.deepEqual([r.winner,r.spent,r.completed,r.switched],['hire',62,1,1])
      assert.ok(!('win' in r.log[0]))
    }
    assert.deepEqual(closed.sort(),['hire','line'])
  }
  const r=allocate(q,plan(q),m,'estimate',100,arm=>{
    assert.equal(arm,'line')
    return archive(trial(24,true))
  })
  assert.equal(r.branches,1)
})

test('reject invalid plans, budgets and premature results, and close the offending cursor',()=>{
  const q=query(),p=plan(q),m=model(q)
  for(const n of [0,-1,.25,Infinity,NaN])
    assert.throws(()=>allocate(q,p,m,'compare',n,forbidden))
  for(const malformed of [[p[0]],[p[0],p[0]]])
    assert.throws(()=>allocate(q,malformed,m,'compare',100,forbidden))
  for(const bad of [{spent:0,offset:0},{spent:101,offset:101},{offset:33},
    {ended:true},{win:false},{point:frame(6,32)},{point:frame(7,33)},
    {spent:100,offset:100,point:frame(7,100)}]){
    let closed=0
    assert.throws(()=>allocate(q,p,m,'compare',100,()=>({
      advance:()=>({spent:32,offset:32,ended:false,...bad}),dispose(){closed++}
    })))
    assert.equal(closed,1)
  }
})

test('all modes obey the same command budget and deterministic probe schedule',()=>{
  const q=query(['line']),m=model(q),p=plan(q)
  const turns=probes.map((age,i)=>frame(4+age,22+7*i))
  for(const mode of ['reference',...alternatives]){
    const run=budget=>allocate(q,p,m,mode,budget,()=>archive(trial(75,true,...turns)))
    for(const budget of [20,22,23,36,52,74,75,100]){
      const r=run(budget)
      assert.deepEqual(r,run(budget))
      assert.equal(r.spent,Math.min(budget,75))
      assert.equal(!!r.winner,budget>=75)
      assert.equal(r.spent,r.log.reduce((s,t)=>s+t.spent,0))
    }
    const first={scout:1,patient:6,compare:3,protect:3}[mode]??Infinity
    assert.deepEqual(run(75).log.filter(t=>!t.ended).map(t=>t.turn),
      probes.filter(n=>n>=first).map(n=>n+4))
  }
})

test('predictors use public fields, match control rounds and fall back only past the control horizon',()=>{
  const q=query(),p=frame(7,32,.9),late=frame(12,73,.9)
  const before=inputs(q,'line'),during=inputs(q,'line',p),after=inputs(q,'line',late)
  for(const obj of [q,q.options.line,p,p.x])for(const key of ['seed','seat','id','terrain','result','hash','trials','rng'])
    Object.defineProperty(obj,key,{get:forbidden})
  assert.deepEqual(inputs(q,'line'),before)
  assert.deepEqual(inputs(q,'line',p),during)
  q.control.at(-1).x.score=.1
  assert.deepEqual(inputs(q,'line',p),during)
  assert.notDeepEqual(inputs(q,'line',late),after)
  q.control.find(t=>t.round===7).x.score=-.5
  assert.notDeepEqual(inputs(q,'line',p),during)
  assert.throws(()=>inputs(q,'line',frame(4,27)))
  assert.throws(()=>inputs(q,'line',frame(7,18)))
})

test('finite features for each arm and prefix floor only on unopened branches',()=>{
  const q=query(names),p=frame(7,32)
  q.options.hire.features={direction:'hireHero',screens:2,shooters:3,reserve:0,saving:-5}
  q.options.line.features={triosBefore:0,screen:2,gold:16,cost:10,incoming:1,reason:'vacancy'}
  q.options.hold.features={style:'hold',gain:9,before:{attack:4,block:0,exposure:9,cooperation:1},
    after:{attack:3,block:10,exposure:3,cooperation:4}}
  q.options.growth.features={payback:3,reason:'income'}
  const m=model(q)
  for(const head of [m.open,m.roll])head.cost[0]=-100
  for(const arm of names){
    for(const point of [null,p])
      assert.ok(inputs(q,arm,point).every(v=>Number.isFinite(v)&&Math.abs(v)<=2))
    const offer=q.options[arm]
    assert.equal(predict(m,q,arm).cost,offer.offset+1)
    assert.ok(predict(m,q,arm,p).cost<offer.offset)
  }
})

test('fit only earlier losses and sampled observations, with deterministic serializable predictions',()=>{
  const q=query(['line']),good=frame(7,32,.93),bad=frame(7,32,-.93)
  const unused={round:6,offset:29,get x(){return forbidden()}}
  const train=[
    {q,trials:{line:trial(47,true,unused,good)}},
    {q,trials:{line:trial(130,false,unused,bad)}},
    {q:{original:{win:true}},trials:{get line(){return forbidden()}}}
  ]
  const m=fitModel(train)
  assert.deepEqual(m.stats,{open:2,observations:2})
  assert.deepEqual(m,fitModel(train))
  assert.deepEqual(m,JSON.parse(JSON.stringify(m)))
  const a=predict(m,q,'line',good),b=predict(m,q,'line',bad)
  assert.ok(a.p>b.p&&a.cost<b.cost)
  assert.equal(predict(m,q,'line').p,.5)
  assert.throws(()=>fitModel([{q,trials:{line:trial(32,true,good)}}]))
})

test('strategy selection accounts for seat count and command cost, with paired gains and losses',()=>{
  const score=(win,spent)=>({winner:win?'hire':null,spent,branches:2,completed:1,switched:1})
  const row=(players,better)=>({players,budget:100,methods:{
    ...Object.fromEntries(alternatives.map(k=>[k,score(false,100)])),
    reference:score(!better,20),patient:score(better,60),compare:score(!better,60),
    protect:score(better,100)}})
  const history=[row(2,true),row(4,false)]
  assert.equal(choose([]).selected,'compare')
  const {selected,tally}=choose(history)
  assert.equal(selected,'patient')
  assert.ok(tally.patient>tally.protect&&tally.protect>tally.compare)
  assert.deepEqual(summary(history,'patient'),{wins:1,gained:1,lost:1,
    spent:120,branches:4,completed:2,switched:2})
})
