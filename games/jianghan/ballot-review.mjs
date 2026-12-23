// Reproduce all V9 holdout runs that missed the selected political objective.
// Usage and field definitions are in design/ballot-review-v9.md.
import assert from 'node:assert/strict'
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs'
import {dirname,resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {Worker,isMainThread,parentPort} from 'node:worker_threads'

const arg=key=>process.argv.find(v=>v.startsWith('--'+key+'='))?.slice(key.length+3)
const source=arg('source')?pathToFileURL(resolve(arg('source'))+'/'):new URL('./',import.meta.url)
const load=name=>import(new URL(name+'.js',source))
const {newGame,order,advance,proceed}=await load('engine')
const {monthlyPlan,visitDecision}=await load('advisor-plan')
const {votes}=await load('realm')
const {support,willing,backing,affinity}=await load('politics-shared')
const {pop,pair,hostile}=await load('core')

function settlement(s,orders){
  const month=s.month,a=s.player,f=s.factions[a],r=f.stats
  const regions=votes(s).map(row=>{
    const towns=row.ballots.map(({id,choice})=>{
      const c=s.cities[id],blocked=[]
      if(!pop(c))blocked.push('无人')
      if(c.approval<55)blocked.push('民心'+c.approval)
      if(c.order<50)blocked.push('治安'+c.order)
      if(c.foodGap)blocked.push('缺粮')
      return {name:c.name,owner:c.owner,choice,blocked}
    })
    return {name:row.name,won:row.winner===a,count:towns.filter(c=>c.choice===a).length,towns}
  })
  const won=regions.filter(x=>x.won).map(x=>x.name)
  assert.equal(won.length,r.votes)
  const pacts={}
  for(const b of Object.keys(s.factions)){
    if(a===b||!s.factions[b].alive)continue
    const rel=s.deals[pair(a,b)],g=s.factions[b]
    pacts[b]={name:g.name,affinity:affinity(s,a,b),war:hostile(s,a,b),rep:g.rep,
      alliance:willing(s,a,b,'alliance')?rel.until.alliance:0,
      endorse:backing(s,b)===a?rel.until.endorse:0,pledge:backing(s,b),support:support(s,b),
      votes:g.stats?.votes,streak:g.stats?{...g.streak}:undefined}
  }
  return {month,ballot:month%12===9,won,votes:r.votes,owned:r.owned,seats:r.seats,rep:f.rep,
    streak:f.streak.politics,econ:f.streak.economy,breach:f.breach===month,pledged:support(s,a),
    trade:r.trade,exports:r.exports,peers:r.peers,reach:r.reach,cash:f.cash,
    supporters:Object.keys(pacts).filter(b=>pacts[b].support===a),
    regions,pacts,orders,
    battles:s.clashes.filter(b=>b.winner===a||b.loser===a).map(({winner,loser,city,conquest})=>
      ({winner,loser,city:s.cities[city].name,conquest})),
    journal:s.logs.filter(l=>l.month===month&&/未成|生效|违约|毁约|失约/.test(l.zh)).map(l=>l.zh)}
}

function replay(ref){
  const {scenario,player}=ref,seed=Number(ref.seed)
  const s=newGame({scenario,player,seed,manual:false}),history=[]
  s.target='politics'
  let issued=0,attacks=0
  while(s.phase==='plan'){
    assert(!s.auto&&!s.testing&&s.month<=120)
    const month=s.month,orders=[]
    function follow(plan){
      for(const {o,label} of plan.steps){
        assert(label&&o)
        assert.equal(order(s,structuredClone(o)),undefined,JSON.stringify({scenario,player,seed,month,o}))
        issued++
        if(o.type==='war.march'&&o.mission==='assault')attacks++
        if(['politics.letter','politics.gift','politics.reply','politics.help','politics.break',
          'politics.war','politics.intrigue','politics.sell','war.march'].includes(o.type))orders.push({o,label})
      }
    }
    follow(monthlyPlan(s,{legacyV9:true}))
    if(s.adventure.trip?.choice===null)follow(visitDecision(s))
    // Observe the local history append after judge and before nextMonth.
    // Preserve Array.push and detach before planning the next turn.
    Object.defineProperty(s.history,'push',{configurable:true,value(...rows){
      const n=Array.prototype.push.apply(this,rows)
      assert.equal(rows[0].month,month)
      history.push(settlement(s,orders))
      return n
    }})
    try{
      advance(s)
      while(s.phase==='asylum')proceed(s,false)
    }finally{
      delete s.history.push
    }
    assert.equal(history.length,month)
  }
  assert.equal(s.phase,'over')
  const {winner,paths,month}=s.result
  const peak=k=>Math.max(...history.map(h=>h[k]||0))
  assert.deepEqual([month,winner,paths.join('+'),issued,attacks,s.adventure.trips,
    peak('owned'),peak('votes'),peak('rep'),peak('streak')],
    [Number(ref.month),ref.winner,ref.paths,Number(ref.orders),Number(ref.attacks),Number(ref.trips),
      Number(ref.owned),Number(ref.votes),Number(ref.reputation),Number(ref.streak)],
    'V9 reference mismatch '+[scenario,player,seed].join('/'))
  return {scenario,player,seed,winner,paths,month,issued,attacks,history}
}

function write(path,data){
  mkdirSync(dirname(resolve(path)),{recursive:true})
  writeFileSync(path,data)
}

// End result and political progress answer different questions. A dropped
// streak takes precedence over a later first ballot, and only a ballot with
// enough votes can implicate a missing seat as a binding requirement.
function classify(g){
  const hs=g.history,ballots=hs.filter(h=>h.ballot)
  if(g.winner===g.player){
    assert(g.paths.includes('economy')&&hs.at(-1).econ>=6)
    return 'trade'
  }
  const reset=hs.find((h,i)=>i&&hs[i-1].streak&&!h.streak)
  if(reset){
    assert.equal(reset.seats,0)
    return 'reset'
  }
  if(ballots.some(h=>h.votes>=6&&h.rep>=60&&!h.seats&&!h.pledged&&!h.breach))return 'seat'
  if(hs.at(-1).streak===1){
    assert.equal(ballots.filter(h=>h.streak).length,1)
    return 'first'
  }
  assert(ballots.every(h=>h.votes<6))
  return hs.some(h=>h.votes>=6)?'between':'short'
}

function evidence(g,reason){
  let paused=0
  const hs=g.history,first=hs.find(h=>h.votes>=6)?.month
  const rows=[]
  for(const [i,h] of hs.entries()){
    paused+=h.orders.filter(({o})=>o.type==='politics.sell'&&o.off).length
    const before=hs[i-1],events=[]
    if(h.ballot)events.push('表决')
    if(h.month===g.month)events.push('终局')
    if(h.month===first)events.push('首次六票')
    if(h.month===first-1)events.push('六票前月')
    if(before&&before.seats&&!h.seats)events.push('失去全部郡治')
    if(before&&!before.seats&&h.seats)events.push('重获郡治')
    if(before&&before.streak&&!h.streak)events.push('中断')
    if(before?.votes>=6&&h.votes<6)events.push('低于六票')
    if(h.econ===1&&reason==='trade')events.push('商贸起算')
    if(!events.length)continue
    const near=h.regions.filter(d=>d.count===1).map(d=>d.name+'='+d.towns.find(c=>c.choice===g.player).name)
    const blocked=h.regions.flatMap(d=>d.towns.filter(c=>c.blocked.length&&
      (c.owner===g.player||h.supporters.includes(c.owner))).map(c=>c.name+c.blocked.join('+')))
    const captures=h.battles.filter(b=>b.conquest).map(b=>b.winner+'得'+b.city)
    const ended=before?.supporters.filter(id=>!h.supporters.includes(id))||[]
    const newVotes=before?h.won.filter(id=>!before.won.includes(id)):[]
    rows.push({scenario:g.scenario,player:g.player,seed:g.seed,end:g.month,winner:g.winner,
      path:g.paths.join('+'),reason,month:h.month,event:events.join('、'),votes:h.votes,
      streak:h.streak||0,rep:h.rep,owned:h.owned,seats:h.seats,counties:h.won.join('、'),
      near:near.join('、'),blocked:blocked.join('、'),support:h.supporters.join('+'),
      lostSupport:ended.join('+'),newVotes:newVotes.join('、'),captures:captures.join('、'),
      commerceStreak:h.econ,trade:h.trade,exports:h.exports,peers:h.peers,reach:h.reach,cash:h.cash,paused})
  }
  return rows
}

function report(games){
  const rows=[],totals={}
  let months=0,orders=0,ballots=0
  for(const g of games){
    const reason=classify(g)
    rows.push(...evidence(g,reason))
    const dates=g.history.filter(h=>h.ballot)
    const sequence=dates.map(h=>h.month+'='+h.votes+(h.seats?'':'!')).join(' ')
    console.log(g.scenario,g.player,g.seed,g.month,g.winner,g.paths.join('+'),reason,sequence)
    totals[reason]=(totals[reason]||0)+1
    months+=g.month
    orders+=g.issued
    ballots+=dates.length
  }
  console.log({games:games.length,months,orders,ballots,totals})
  if(arg('out')){
    const keys=Object.keys(rows[0])
    const csv=[keys,...rows.map(row=>keys.map(k=>row[k]))].map(cells=>cells.map(value=>{
      const s=String(value)
      return /[,"\n\r]/.test(s)?'"'+s.replaceAll('"','""')+'"':s
    }).join(',')).join('\n')
    write(arg('out'),csv+'\n')
  }
}

if(!isMainThread){
  parentPort.on('message',ref=>parentPort.postMessage(replay(ref)))
}else{
  const csv=readFileSync(new URL('./design/novice-v9-retest-plan.csv',import.meta.url),'utf8')
  const [head,...rows]=csv.trim().split(/\r?\n/).map(line=>line.split(','))
  const cases=rows.map(row=>Object.fromEntries(head.map((k,i)=>[k,row[i]])))
    .filter(v=>v.target==='politics'&&v.success==='0')
  assert.equal(cases.length,37)
  assert.equal(cases.filter(v=>v.winner!==v.player).length,31)
  const selected=cases.filter(row=>['player','scenario','seed'].every(k=>!arg(k)||arg(k).split(',').includes(row[k])))
  assert(selected.length,'No matching V9 case')
  const jobs=Number(arg('jobs')||3)
  assert(Number.isInteger(jobs)&&jobs>=1&&jobs<=3)
  const games=[]
  let next=0
  await Promise.all(Array.from({length:Math.min(jobs,selected.length)},()=>new Promise((done,fail)=>{
    const worker=new Worker(new URL(import.meta.url),{argv:process.argv.slice(2)})
    let i
    const send=()=>{
      i=next++
      if(i<selected.length)worker.postMessage(selected[i])
      else worker.terminate().then(done,fail)
    }
    worker.on('error',fail)
    worker.on('message',game=>{
      games[i]=game
      if(arg('trace'))write(resolve(arg('trace'),[game.scenario,game.player,game.seed].join('-')+'.json'),JSON.stringify(game)+'\n')
      send()
    })
    send()
  })))
  report(games)
}
