// Read-only analysis of two saved passes. No arena games or search jobs run.
// Inputs are cumulative. Candidate records within a pass are alternatives
// from the same incumbent, not edits applied one after another.
import assert from 'node:assert/strict'
import {json,read,path,schedule,write} from './arena-mistvale-v136.mjs'
import {sha,src} from './mistvale-parallel.mjs'

const {clans}=globalThis.MV
const sum=(xs,f)=>xs.reduce((n,x)=>n+Number(f(x)),0)
const count=(xs,key)=>Object.fromEntries(Object.entries(Object.groupBy(xs,key)).map(([k,a])=>[k,a.length]))
const group=(xs,key,measure)=>Object.fromEntries(Object.entries(Object.groupBy(xs,key)).map(([k,a])=>[k,measure(a)]))
const result=(r,seat)=>r.winner===seat?'win':r.reason==='timeout'?'timeout':'loss'
const stages=['initial','pass1','pass2']
const byStage=f=>Object.fromEntries(stages.map(k=>[k,f(k)]))
const affected=(x,k)=>x[k].winner!==x.seat
const values=(xs,k)=>({
  wins:sum(xs,x=>!affected(x,k)),
  losses:sum(xs,x=>result(x[k],x.seat)==='loss'),
  timeouts:sum(xs,x=>x[k].reason==='timeout')
})
function survivors(xs,k){
  const other=xs.filter(x=>affected(x,k))
  const withLord=sum(other,x=>x[k].lordHP[x.seat]>0)
  const remnants=sum(other,x=>!x[k].lordHP[x.seat]&&x[k].outAt[x.seat]===null)
  const eliminated=other.filter(x=>x[k].outAt[x.seat]!==null)
  assert.equal(withLord+remnants+eliminated.length,other.length)
  return {notWon:other.length,withLord,remnants,eliminated:eliminated.length,
    eliminatedBeforeTimeout:sum(eliminated,x=>x[k].reason==='timeout')}
}
function status(x,k){
  const r=x[k],seat=x.seat
  if(r.winner===seat)return 'won'
  if(r.outAt[seat]!==null)return r.reason==='timeout'?'eliminatedBeforeTimeout':'lost'
  return r.lordHP[seat]>0?'lordAlive':'remnant'
}

function load(){
  const jobs=schedule('camp'),files={}
  function loadFile(key){
    const meta=json(key),records=read(key)
    files[key]=sha(src(path(key+'.jsonl')))
    assert.equal(files[key],meta.sha)
    assert.equal(meta.games,records.length)
    assert.equal(records.length,jobs.length)
    return {meta,records}
  }
  const base=loadFile('camp/base')
  const batches=[1,2].map(pass=>{
    const stage=loadFile('search/camp-'+pass)
    const {meta,records}=stage
    assert.equal(meta.pass,pass)
    assert.equal(meta.base,base.meta.sha)
    assert.equal(sum(records,x=>x.attempts.length),meta.attempts)
    assert.equal(sum(records,x=>x.best.winner===x.seat),meta.wins)
    return stage
  })
  assert.equal(batches[0].meta.digest,batches[1].meta.digest)
  const trials=jobs.map(({config,seat,i},j)=>{
    const start=base.records[j],{winner,reason,rounds,hp,lordHP,outAt}=start.result
    const initial={winner,reason,rounds,hp,lordHP,outAt}
    const one=batches[0].records[j],two=batches[1].records[j]
    for(const t of [start,one,two])assert.deepEqual({config:t.config,seat:t.seat,i:t.i},{config,seat,i})
    assert.deepEqual(two.attempts.slice(0,one.attempts.length),one.attempts)
    assert.equal(one.baseline,two.baseline)
    let score=one.baseline,hash=start.actionsSHA256,best=initial
    const plan=[],edits=[],branches=[one.attempts,two.attempts.slice(one.attempts.length)]
    for(const [index,t] of [one,two].entries()){
      assert.deepEqual(t.initial,initial)
      assert.equal(t.initialHash,start.actionsSHA256)
      const parent=hash,parentScore=score
      let selected=null
      for(const a of branches[index]){
        assert.equal(a.pass,index+1)
        assert.equal(a.parent,parent)
        assert.equal(a.parentScore,parentScore)
        assert.equal(a.accepted,a.score>score)
        if(!a.delta)assert.equal(a.hash,parent)
        if(a.accepted){
          assert.ok(a.delta)
          score=a.score
          hash=a.hash
          best=a.result
          selected=a
        }
      }
      if(selected)plan.push({start:selected.start,length:selected.length,arm:selected.arm})
      edits.push(selected)
      assert.deepEqual(t.plan,plan)
      assert.equal(t.score,score)
      assert.equal(t.hash,hash)
      assert.deepEqual(t.best,best)
    }
    const [first,second]=edits
    const route=first?(second?'bothPasses':'onlyFirst'):(second?'onlySecond':'unchanged')
    return {config,seat,race:config.races[seat],initial,pass1:one.best,pass2:two.best,branches,edits,route}
  })
  return {trials,files,rival:base.meta.rival}
}

function changes(xs){
  const data={games:xs.length,maps:new Set(xs.map(x=>x.config.seed)).size,
    ...byStage(k=>values(xs,k)),afterSearch:survivors(xs,'pass2'),
    recoveredTimeouts:sum(xs,x=>x.initial.reason==='timeout'&&!affected(x,'pass2')),
    recoveredLosses:sum(xs,x=>result(x.initial,x.seat)==='loss'&&!affected(x,'pass2')),
    lossesToTimeouts:sum(xs,x=>result(x.initial,x.seat)==='loss'&&x.pass2.reason==='timeout'),
    improvedTwice:sum(xs,x=>x.route==='bothPasses'),
    improvedOnlyOnSecond:sum(xs,x=>x.route==='onlySecond'),
    extraWinsOnSecond:sum(xs,x=>affected(x,'pass1')&&!affected(x,'pass2'))}
  assert.equal(data.pass2.wins-data.initial.wins,data.recoveredTimeouts+data.recoveredLosses)
  return data
}
function incumbentWins(xs,from,to){
  const wins=xs.filter(x=>!affected(x,from))
  assert.ok(wins.every(x=>!affected(x,to)))
  return {games:wins.length,earlier:sum(wins,x=>x[to].rounds<x[from].rounds),
    moreHP:sum(wins,x=>x[to].hp[x.seat]>x[from].hp[x.seat]),
    earlierAndMoreHP:sum(wins,x=>x[to].rounds<x[from].rounds&&x[to].hp[x.seat]>x[from].hp[x.seat]),
    totalRoundsSaved:sum(wins,x=>x[from].rounds-x[to].rounds),
    totalHPChange:sum(wins,x=>x[to].hp[x.seat]-x[from].hp[x.seat])}
}

function analysisOfPass(xs,index){
  const before=stages[index],after=stages[index+1]
  const attempts=xs.flatMap(x=>x.branches[index].map(a=>({x,a})))
  const changed=xs.filter(x=>x.edits[index])
  const retained=changed.filter(x=>!affected(x,before))
  const newlyWon=x=>affected(x,before)&&!affected(x,after)
  return {attempts:attempts.length,diverged:sum(attempts,t=>!!t.a.delta),
    recordsBroken:sum(attempts,t=>t.a.accepted),
    improvedGames:changed.length,additionalWins:sum(changed,newlyWon),
    improvedIncumbentWins:incumbentWins(retained,before,after),
    improvedStillNotWon:sum(changed,x=>affected(x,after)),
    byPlan:group(attempts,t=>t.a.arm,items=>{
      const selected=items.filter(t=>t.x.edits[index]===t.a)
      return {tried:items.length,diverged:sum(items,t=>!!t.a.delta),selected:selected.length,
        additionalWins:sum(selected,t=>newlyWon(t.x)),previousWinsImproved:sum(selected,t=>!affected(t.x,before))}
    })}
}

// A later edit can be earlier on the game clock. A new search pass replaces
// the current plan inside its own window only, including any overlap.
function secondPass(xs){
  const stacked=xs.filter(x=>x.route==='bothPasses')
  const overlap=([a,b])=>Math.max(a.start,b.start)<Math.min(a.start+a.length,b.start+b.length)
  const windows=stacked.map(x=>x.edits)
  const analysis={
    routes:group(xs,x=>x.route,changes),
    addedToEarlierPlan:{
      count:stacked.length,overlappingWindows:sum(windows,overlap),
      earlierStart:sum(windows,([a,b])=>b.start<a.start),
      sameStart:sum(windows,([a,b])=>b.start===a.start),
      laterStart:sum(windows,([a,b])=>b.start>a.start)},
    improvementByFirstArm:count(stacked,x=>x.edits[0].arm),
    addedWinsByArmPair:count(stacked.filter(x=>affected(x,'pass1')&&!affected(x,'pass2')),
      x=>x.edits.map(a=>a.arm).join(' + '))
  }
  return analysis
}

function example(xs,seed,seatNumber){
  const x=xs.find(g=>g.config.seed===seed&&g.seat+1===seatNumber)
  assert.ok(x&&affected(x,'initial')&&!affected(x,'pass2'))
  const change=a=>{
    if(!a)return null
    const decode=command=>{
      if(!command)return null
      const [seat,round,order]=command
      assert.equal(seat,x.seat)
      assert.ok(round>=a.start)
      return {round,order}
    }
    const {at,before,after}=a.delta
    return {arm:a.arm,windowStart:a.start,length:a.length,ownCommandNumber:at+1,
      before:decode(before),after:decode(after)}
  }
  return {config:x.config,seatNumber,faction:clans[x.race].name,route:x.route,
    ...byStage(k=>({outcome:result(x[k],x.seat),rounds:x[k].rounds,hp:x[k].hp,lordHP:x[k].lordHP})),
    firstDifferenceFromPrior:{pass1:change(x.edits[0]),pass2:change(x.edits[1])}}
}

export function study(){
  const {trials:xs,files,rival}=load()
  const opening=x=>result(x.initial,x.seat)
  const outcomes=group(xs,opening,part=>({
    ...changes(part),trajectories:count(part,x=>stages.map(k=>result(x[k],x.seat)).join(' / ')),
    survivors:byStage(k=>survivors(part,k))
  }))
  assert.deepEqual([outcomes.win.games,outcomes.timeout.games,outcomes.loss.games],[79,75,62])
  const one=x=>x.config.townLimits?.actions===1&&x.config.townLimits.trade===1
  return {
    scope:{zh:'离线训练搜索可以反复查看终局。这些数字仅描述训练样本，不能估计模型首次实战的胜率。',
      en:'Offline training search can inspect outcomes repeatedly. These counts describe training samples only and cannot estimate first-play model win rates.'},
    definitions:{en:{
      games:'One map and one controlled seat. Each map rotates all seats. Tables overlap.',
      stages:'Initial V13.5 versus fixed opponents, then the best result after each pass. Trajectories follow that order.',
      improvements:'Only a strict increase in the training score changes a plan. A win can improve on time or surviving HP. A timeout can improve without a win.',
      routes:'Only the final edit of each pass is retained. Both passes means a second edit on the first selected plan. Only second means pass one retained the original plan.',
      examples:'Seat numbers and command numbers start at 1. HP arrays follow seat order. First differing orders compare each selected branch with its parent. They do not isolate the effect of a single order.'
    },zh:{
      games:'一张地图的一个受控座位计为一局。同图轮换所有座位，不同附表之间可能包含相同对局。',
      stages:'起点是 V13.5 对固定对手的结果，随后分别为第一轮和第二轮搜索结束时保留的最佳结果。轨迹按此顺序排列。',
      improvements:'仅当训练分数严格提高时才修改方案。缩短获胜时间、保留更多生命都可能提高胜局分数。超时局分数提高后也可能仍未获胜。',
      routes:'每轮只保留最终选中的改动。两轮改进表示在第一轮方案上继续编辑，只有第二轮改进表示第一轮沿用了初始方案。',
      examples:'席位和命令序号从 1 开始，生命数组按座位排序。每轮首次不同的命令相对上一轮最佳方案比较，不能据此推断单条命令导致的结果。'
    }},
    files,rival,all:changes(xs),outcomes,survivors:byStage(k=>survivors(xs,k)),
    originalWins:incumbentWins(xs,'initial','pass2'),
    byOpeningStatus:group(xs,x=>status(x,'initial'),changes),
    unresolved:group(xs.filter(x=>affected(x,'pass2')),x=>status(x,'pass2'),part=>
      part.map(x=>({seed:x.config.seed,seatNumber:x.seat+1,race:x.race,sides:x.config.sides,
        lordHP:x.pass2.lordHP[x.seat],outAt:x.pass2.outAt[x.seat],lastRound:x.pass2.rounds}))),
    passes:[analysisOfPass(xs,0),analysisOfPass(xs,1)],secondPass:secondPass(xs),
    bySides:group(xs,x=>x.config.sides,changes),
    byMapSize:group(xs,x=>x.config.size,changes),
    byLimits:group(xs,x=>one(x)?'oneActionOneTrade':x.config.townLimits?.actions===2?'twoActionsOneTrade':
      x.config.townLimits?'categoryCaps':'uncapped',changes),
    byMode:group(xs,x=>x.config.mode,changes),
    byGoal:group(xs,x=>x.config.victory,changes),
    byFog:group(xs,x=>x.config.fog,changes),
    bySeat:group(xs,x=>x.seat+1,changes),
    byFaction:group(xs,x=>x.race,g=>({faction:clans[g[0].race].name,...changes(g)})),
    focus:{oneActionFullFog:changes(xs.filter(x=>one(x)&&x.config.fog==='all')),
      tideFour:changes(xs.filter(x=>x.race===4&&x.config.sides===4)),
      duskDuels:changes(xs.filter(x=>x.race===1&&x.config.sides===2))},
    examples:[example(xs,1702069334,2),example(xs,1705646461,1)]
  }
}

if(import.meta.main){
  assert.ok(process.argv.length===3&&['--write','--verify'].includes(process.argv[2]),'Use --write or --verify')
  const report=study()
  write('study',report)
  console.log('Offline search only',report.all,report.passes.map(p=>p.additionalWins))
}
