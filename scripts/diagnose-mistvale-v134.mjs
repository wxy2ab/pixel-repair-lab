// Retrospective only. Replay every timed-out board against its original
// seat assignment, shadowing the command stream on an isolated game.
// The controller never sees the omniscient snapshots or a saved outcome.
import assert from 'node:assert/strict'
import {workerData} from 'node:worker_threads'
import {batch,output,rows,sha,src} from './mistvale-parallel.mjs'
import {match} from './arena-mistvale-v13.mjs'
import './mistvale-v13-fast.mjs'
const {M}=await import('./mistvale-v133-runtime.mjs')
await import('../training/mistvale/q-v133/test/controller.js')
const {createFFA,playFFA}=await import('./mistvale-free-for-all.mjs')
const file=new URL(import.meta.url)
const source=name=>new URL('../training/mistvale/q-v133/head/'+name,file)
const dest=name=>new URL('../training/mistvale/q-v134/diagnosis/'+name,file)
const {distance:d}=M
const sum=a=>a.reduce((x,y)=>x+y,0)
const round=x=>Math.round(x*1000)/1000
const mean=a=>a.length?round(sum(a)/a.length):null
const chief=u=>u.type==='leader'
const gap=(a,b)=>a.length&&b.length?Math.min(...a.flatMap(x=>b.map(y=>d(x,y)))):null
const count=(a,f)=>a.filter(f).length
const add=(a,key,n=1)=>a[key]=(a[key]??0)+n
function replay(record){
  const {i,config,seat}=record,n=config.sides
  const api=Object.assign(Object.create(M),{v13Turn:s=>M.v133Turn(s),v12dTurn:s=>M.v131Turn(s)})
  const game=createFFA(config),{s}=game,frames=[],bought=new Map(),actors=new Set()
  let frame
  function snapshot(view){
    const r=game.result(),ours=s.units.filter(x=>!x.side),line=ours.filter(x=>!chief(x))
    const enemies=s.units.filter(x=>x.side),lords=enemies.filter(chief)
    const seen=view.units.filter(x=>x.side)
    const screens=lords.map(lord=>{
      const allies=enemies.filter(x=>x.side===lord.side&&x!==lord)
      return {seat:(lord.side+seat)%n,hp:lord.hp,seen:seen.some(x=>x.id===lord.id),
        gap:gap(line,[lord]),close:count(line,x=>d(x,lord)<=5),
        shield:count(allies,x=>d(x,lord)<=5),castle:count(line,x=>d(x,lord)===1)}
    })
    return {hp:r.hp,bodies:r.survivors,lost:r.losses,gold:view.gold[0],
      income:M.income(s,0),visible:seen.length,gap:gap(line,enemies),screens}
  }
  function observe(v,j,a){
    assert.equal(j,game.side)
    assert.equal(v.round,s.round)
    if(frame?.round!==s.round){
      frame={round:s.round,hires:Array(n).fill(0),deaths:Array(n).fill(0),attacks:Array(n).fill(0),
        kills:Array(n).fill(0),lordShots:Array(n).fill(0),lordDamage:Array(n).fill(0),
        targetShots:Array(n).fill(0),attacking:0,defending:0,spent:{},slainAtHome:0,slainBeforeAttack:0}
      frames.push(frame)
    }
    if(j===seat){
      if(!frame.start){
        frame.start=snapshot(v)
        // Initial legal slots only. Independent maxima can conflict, so
        // do not interpret this estimate as a guaranteed lethal sequence.
        const m=game.view(),volleys={}
        for(const edge of M.v13Search.lanes(m,m)){
          if(!chief(edge.v)||chief(edge.u))continue
          const byUnit=(volleys[edge.v.id]??={})
          byUnit[edge.u.id]=Math.max(byUnit[edge.u.id]??0,edge.dealt)
        }
        frame.volleys=m.units.filter(u=>u.side&&chief(u)).map(u=>{
          const amounts=Object.values(volleys[u.id]??{})
          return {seat:(j+u.side)%n,hp:u.hp,shooters:amounts.length,power:round(sum(amounts))}
        })
      }
      frame.maxVisible=Math.max(frame.maxVisible??0,count(v.units,u=>u.side))
      frame.spotted=!!(frame.spotted||v.units.some(x=>x.side&&chief(x)))
      if(a.kind==='end')frame.end=snapshot(v)
      if(['economy','use','equip','order','promote','skill'].includes(a.kind))
        add(frame.spent,[a.op??a.kind,a.item??a.type??a.order??''].join('/'))
    }
    if(a.kind==='recruit'){
      frame.hires[j]++
      if(j===seat)bought.set(s.nextId,s.round)
    }
    if(a.kind!=='attack'&&a.kind!=='skill')return void game.act(a)
    const units=new Map(s.units.map(u=>[u.id,{...u,owner:(u.side+j)%n}]))
    const me=units.get(a.id),target=units.get(a.target)
    if(j===seat&&me&&target?.side){
      actors.add(me.id)
      frame.attacks[target.owner]++
      if(chief(target))frame.lordShots[target.owner]++
      const lord=s.units.find(u=>u.side===target.side&&chief(u))
      if(lord&&d(me,lord)<=5)frame.attacking++
      const home=s.units.find(u=>!u.side&&chief(u))
      if(home&&d(me,home)<=5)frame.defending++
    }
    if(j!==seat&&target?.owner===seat)frame.targetShots[j]++
    const events=game.act(a)
    for(const e of events){
      if(!['strike','skill'].includes(e.kind)||!e.damage)continue
      const from=units.get(e.id),to=units.get(e.target)
      if(!from||!to||from.owner===to.owner)continue
      if(from.owner===seat&&chief(to))frame.lordDamage[to.owner]+=e.damage
      if(to.hp<=0)continue
      to.hp-=e.damage
      if(to.hp>0)continue
      frame.deaths[to.owner]++
      if(from.owner===seat)frame.kills[to.owner]++
      if(to.owner===seat&&bought.has(to.id)){
        const home=[...units.values()].find(u=>u.owner===seat&&chief(u))
        if(home&&d(to,home)<=5)frame.slainAtHome++
        if(!actors.has(to.id))frame.slainBeforeAttack++
      }
    }
  }
  try{
    const wrapped=(cfg,players,turn,action)=>playFFA(cfg,players,turn,(v,j,a)=>{
      action(v,j,a)
      observe(v,j,a)
    })
    const played=match({i,config,seat},{M:api,playFFA:wrapped})
    for(const [key,value] of Object.entries(played))assert.deepEqual(value,record[key],key)
    const mirror=game.result()
    for(const key in mirror)if(key!=='remnantTurns')assert.deepEqual(mirror[key],played.result[key],key)
    const data={...played,frames}
    return data
  }finally{game.dispose()}
}
function measures(g){
  const {seat:j,result:r,frames}=g,hp=r.hp[j]
  const active=r.outAt[j]===null
  const last=frames.slice(-10),screens=last.flatMap(t=>t.start?.screens??[])
  const we=last.filter(t=>t.start)
  const shots=t=>sum(t.attacks)
  const lord=t=>sum(t.lordShots)
  const volley=t=>t.volleys?.some(v=>v.shooters>0)
  const lethal=t=>t.volleys?.some(v=>v.power>=v.hp)
  const field=t=>t.start?.screens.filter(a=>a.gap!==null).sort((a,b)=>a.gap-b.gap)[0]
  const closest=we.map(field).filter(Boolean)
  const focus=we.filter(t=>t.volleys.some(v=>v.shooters>0)&&!lord(t))
  const maxOpponent=Math.max(...r.hp.filter((x,k)=>k!==j))
  const started=we[0]?.start
  const leadAt=t=>t.hp[j]>=Math.max(...t.hp)
  const heroShots=sum(last.map(lord))
  const spotted=count(last,t=>t.spotted)
  const n=last.length
  const seen=count(last,t=>t.maxVisible>0)
  const category=!active?'out':!r.lordHP[j]?'remnant':!seen?'noEnemy':
    !spotted?'noLord':!heroShots?'noStrike':
      last.some(t=>Math.max(...t.lordShots)>=2)?'multiple':'single'
  const noSelf=(t,k)=>sum(t[k])-t[k][j]
  const avgEnd=key=>mean(we.map(t=>t.end?.[key]).filter(Number.isFinite))
  return {
    seed:g.config.seed,seat:j,sides:g.config.sides,fog:g.config.fog,race:g.config.races[j],
    category,active,lord:!!r.lordHP[j],city:r.city[j].complete,hp,
    enemies:r.outAt.filter(v=>v===null).length-(+active),maxOpponent,
    ahead:active&&hp>=maxOpponent,dominant:active&&hp>sum(r.hp)-hp,
    earlyLead:!!started&&leadAt(started),leading:count(we,t=>leadAt(t.start)),
    strongestEnemyLord:Math.max(...r.lordHP.filter((x,k)=>k!==j)),
    turns:n,seen,spotted,homeGold:avgEnd('gold'),
    gap:mean(closest.map(t=>t.gap)),within5:count(closest,t=>t.gap<=5),
    nearLord:count(we,t=>t.start.screens.some(l=>l.close>=3)),adjacent:count(closest,t=>t.castle>0),
    shield:mean(closest.map(t=>t.shield)),forces:mean(closest.map(t=>t.close)),
    hostileKeeps:new Set(screens.filter(t=>t.seen).map(t=>t.seat)).size,
    strikes:sum(last.map(shots)),heroShots,heroDamage:sum(last.map(t=>sum(t.lordDamage))),
    heroTurns:count(last,t=>lord(t)>0),multiTurns:count(last,t=>Math.max(...t.lordShots)>=2),
    lanes:count(last,volley),lethal:count(last,lethal),ignored:focus.length,
    ignoredLethal:count(last,t=>lethal(t)&&!lord(t)),
    ignoredMultiple:count(last,t=>t.volleys?.some(v=>v.shooters>=2)&&!lord(t)),
    split:count(last,t=>count(t.attacks,n=>n>0)>1),
    hostilesHit:count(r.outAt,(_,k)=>last.some(t=>t.attacks[k])),
    defending:sum(last.map(t=>t.defending)),attacking:sum(last.map(t=>t.attacking)),
    bought:sum(last.map(t=>t.hires[j])),losses:sum(last.map(t=>t.deaths[j])),oppHires:sum(last.map(t=>noSelf(t,'hires'))),
    oppLosses:sum(last.map(t=>noSelf(t,'deaths'))),ownKills:sum(last.map(t=>sum(t.kills))),
    diedAtHome:sum(last.map(t=>t.slainAtHome)),diedBeforeAttack:sum(last.map(t=>t.slainBeforeAttack)),
    gold:mean(we.map(t=>t.start.gold)),income:mean(we.map(t=>t.start.income))}
}
function report(list){
  if(!list.length)return {games:0}
  const avg=key=>mean(list.map(t=>t[key]).filter(Number.isFinite))
  const sumOf=key=>sum(list.map(t=>t[key]))
  const fraction=(k,n)=>sumOf(n)?round(sumOf(k)/sumOf(n)):null
  const positive=key=>count(list,t=>t[key]>0)
  const n=list.length
  return {games:n,seen:positive('seen'),spotted:positive('spotted'),
    enemySeenEveryRound:count(list,t=>t.seen===10),
    reached:positive('within5'),amassed:positive('nearLord'),adjacent:positive('adjacent'),
    hadLane:positive('lanes'),hadLethal:positive('lethal'),hadIgnored:positive('ignored'),
    hitLord:positive('heroShots'),massFire:positive('multiTurns'),noLordDamage:n-positive('heroDamage'),
    split:positive('split'),hitTwo:count(list,t=>t.hostilesHit>=2),neverFired:n-positive('strikes'),
    mostRoundsAhead:count(list,t=>t.leading>=6),reinforced:count(list,t=>t.oppHires>=t.oppLosses),
    attackOrders:sumOf('strikes'),lordOrders:sumOf('heroShots'),
    opportunities:sumOf('lanes'),ignored:sumOf('ignored'),ignoredMultiple:sumOf('ignoredMultiple'),
    theoreticalLethal:sumOf('lethal'),ignoredLethal:sumOf('ignoredLethal'),
    rate:{atHome:fraction('defending','strikes'),atCastle:fraction('attacking','strikes'),
      atLord:fraction('heroShots','strikes'),noFollowUp:fraction('ignored','lanes'),
      silentLoss:fraction('diedBeforeAttack','losses'),homeLoss:fraction('diedAtHome','losses'),
      replaced:fraction('bought','losses'),oppReplaced:fraction('oppHires','oppLosses')},
    average:Object.fromEntries(['hp','maxOpponent','leading','seen','spotted','gap','within5','nearLord',
      'adjacent','shield','forces','strikes','heroShots','heroDamage','heroTurns','multiTurns',
      'lanes','lethal','ignored','split','defending','attacking','bought','losses','oppHires',
      'oppLosses','ownKills','diedAtHome','diedBeforeAttack','income','gold','homeGold'].map(k=>[k,avg(k)]))}
}
function summarize(cases){
  const all=cases.map(measures),active=all.filter(t=>t.active)
  const groups={active:()=>true,leading:t=>t.ahead,dominant:t=>t.dominant,
    longLead:t=>t.leading>=6,notLeading:t=>!t.ahead,
    duel:t=>t.sides===2,three:t=>t.sides===3,four:t=>t.sides===4,
    tide:t=>t.race===4,dusk:t=>t.race===1,clear:t=>t.fog==='off',fog:t=>t.fog==='all'}
  const casesBy=k=>Object.fromEntries(Object.entries(Object.groupBy(all,k)).map(([k,v])=>[k,v.length]))
  return {games:cases.length,active:active.length,lastRounds:10,
    survivors:casesBy(t=>t.enemies+Number(t.active)),category:casesBy(t=>t.category),
    completed:count(active,t=>t.city),adversary50:count(active,t=>t.strongestEnemyLord>=50),
    withLord:count(active,t=>t.lord),enemyLord:count(active,t=>t.strongestEnemyLord>0),
    groups:Object.fromEntries(Object.entries(groups).map(([k,f])=>[k,report(active.filter(f))]))}
}
// Count full rotations together. Economic strata co-vary with visibility
// and mission rules, so their raw timeout rates are descriptive only.
function population(all){
  const timed=g=>g.result.reason==='timeout'
  const category=cases=>{
    const boards=Object.values(Object.groupBy(cases,g=>g.config.seed))
    const stalled=boards.filter(board=>board.every(timed))
    return {games:cases.length,maps:boards.length,timeouts:count(cases,timed),
      timeoutMaps:count(boards,b=>b.some(timed)),stalledMaps:stalled.length,
      stalledGames:sum(stalled.map(b=>b.length)),wins:count(cases,g=>g.result.winner===g.seat)}
  }
  const budgets={one:g=>g.config.townLimits?.actions===1,two:g=>g.config.townLimits?.actions===2,
    categories:g=>g.config.townLimits?.actions===3,free:g=>!g.config.townLimits}
  const multi=all.filter(g=>g.config.sides>2)
  const active=all.filter(g=>timed(g)&&g.result.outAt[g.seat]===null)
  const perTurn=f=>mean(active.map(g=>f(g)/g.turns[g.seat]))
  return {all:category(all),duel:category(all.filter(g=>g.config.sides===2)),multi:category(multi),
    budgets:Object.fromEntries(Object.entries(budgets).map(([k,f])=>[k,category(multi.filter(f))])),
    alivePerTurn:{hire:perTurn(g=>g.stats.hires),loss:perTurn(g=>g.result.losses[g.seat]),
      attacks:perTurn(g=>g.stats.attacks),skills:perTurn(g=>g.stats.skills),items:perTurn(g=>g.stats.items)},
    alivePerMatch:{hire:mean(active.map(g=>g.stats.hires)),loss:mean(active.map(g=>g.result.losses[g.seat])),
      attacks:mean(active.map(g=>g.stats.attacks))}}
}
async function main(){
  const path=source('final.jsonl'),hash=sha(src(path))
  const meta=JSON.parse(src(source('final.json')))
  assert.equal(meta.sha,hash)
  const all=rows(path),jobs=all.filter(g=>g.result.reason==='timeout')
  assert.equal(jobs.length,150)
  const summaryOnly=process.argv.includes('--summary')
  const cases=summaryOnly?rows(dest('cases.jsonl')):await batch(file,'diagnosis134/'+hash,jobs,replay,process.argv[2])
  if(!cases)return
  assert.equal(cases.length,jobs.length)
  for(const [index,{frames,...r}] of cases.entries()){
    const {changes,pairs,forecast,...job}=jobs[index]
    assert.deepEqual(r,job)
    assert.ok(frames.length&&frames.length===r.result.rounds)
    assert.equal(sum(frames.map(t=>t.hires[r.seat])),r.stats.hires)
  }
  const lines=cases.map(r=>JSON.stringify(r)+'\n').join('')
  if(summaryOnly)assert.equal(sha(lines),JSON.parse(src(dest('summary.json'))).sha)
  const summary={source:hash,sha:sha(lines),population:population(all),...summarize(cases)}
  output(dest('cases.jsonl'),lines,summaryOnly?'--verify':undefined)
  output(dest('summary.json'),JSON.stringify(summary,null,2)+'\n')
  console.log({source:hash,games:cases.length,sha:summary.sha,category:summary.category})
}
if(import.meta.main||workerData?.startsWith('diagnosis134/'))await main()
