// Follow the displayed politics plan as the player. Observe September votes at
// settlement, before next month's openings expire treaties or transfer towns.
import assert from 'node:assert/strict'
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs'
import {dirname,resolve} from 'node:path'
import {pathToFileURL} from 'node:url'

const arg=key=>process.argv.find(v=>v.startsWith('--'+key+'='))?.slice(key.length+3)
const source=arg('source')?pathToFileURL(resolve(arg('source'))+'/'):new URL('./',import.meta.url)
const load=name=>import(new URL(name+'.js',source))
const {newGame,order,advance,proceed}=await load('engine')
const {monthlyPlan,visitDecision}=await load('advisor-plan')
const {votes,objectives,rulers}=await load('realm')
const {support,willing,backing,affinity}=await load('politics-shared')
const {pop,pair,hostile}=await load('core')
const {validSeed}=await load('seed')
const seeds=(arg('seeds')||'2,3049500302,396733842,709939492,2687479394,1249592732,4228234545').split(',').map(Number)
const scenario=arg('scenario')||'standard',player=arg('player')||'F6'
assert(seeds.length&&seeds.every(validSeed))
assert(['standard','frontier','delta'].includes(scenario)&&rulers.includes(player))

function constituency(s,row){
  const towns=row.ballots.map(({id,choice})=>{
    const c=s.cities[id],blocked=[]
    if(!pop(c))blocked.push('无人')
    if(c.approval<55)blocked.push('民心'+c.approval)
    if(c.order<50)blocked.push('治安'+c.order)
    if(c.foodGap)blocked.push('缺粮')
    return {id,name:c.name,owner:c.owner,choice,blocked}
  })
  const count=towns.filter(t=>t.choice===player).length
  return {id:row.id,name:row.name,winner:row.winner,count,towns}
}

function pacts(s){
  return Object.fromEntries(Object.values(s.factions).filter(g=>g.alive&&g.id!==player).map(g=>{
    const b=g.id,r=s.deals[pair(player,b)]
    return [b,{name:g.name,rep:g.rep,affinity:affinity(s,player,b),war:hostile(s,player,b),
      votes:g.stats?.votes,streak:{...g.streak},
      commerce:willing(s,player,b,'commerce')?r.until.commerce:0,
      alliance:willing(s,player,b,'alliance')?r.until.alliance:0,
      pledge:backing(s,b),support:support(s,b),
      endorse:backing(s,b)===player?r.until.endorse:0}]
  }))
}

function settle(s,orders){
  const f=s.factions[player],month=s.month,regions=votes(s).map(row=>constituency(s,row))
  const won=regions.filter(t=>t.winner===player).map(t=>t.id)
  if(f.alive)assert.equal(won.length,f.stats.votes,'Ballot must match the engine')
  const treaties=pacts(s)
  const group=key=>Object.keys(treaties).filter(b=>treaties[b][key])
  return {
    month,ballot:month%12===9,won,near:regions.filter(t=>t.count===1).map(t=>t.id),
    owned:f.stats?.owned,seats:f.stats?.seats,rep:f.rep,cash:f.cash,score:f.stats?.score,
    pledged:support(s,player),breach:f.breach===month,streak:{...f.streak},
    allies:group('alliance'),supporters:group('support').filter(b=>treaties[b].support===player),
    trade:f.stats?.trade,exports:f.stats?.exports,peers:f.stats?.peers,reach:f.stats?.reach,
    orders,regions,treaties,
    journal:s.logs.filter(l=>l.month===month&&/未成|生效|违约|毁约|失约/.test(l.zh)).map(l=>l.zh)
  }
}

function play(seed){
  const s=newGame({scenario,player,seed,manual:false}),history=[]
  s.target='politics'
  let orderCount=0
  while(s.phase==='plan'){
    assert(!s.auto&&!s.testing&&s.month<=120)
    const month=s.month,orders=[]
    function follow(plan){
      for(const {o,label} of plan.steps){
        assert(label&&o)
        assert.equal(order(s,structuredClone(o)),undefined,JSON.stringify({seed,month,o}))
        orderCount++
        if(['politics.letter','politics.gift','politics.reply','politics.help','politics.break',
          'politics.war','politics.intrigue','politics.sell','war.march'].includes(o.type))orders.push({o,label})
      }
    }
    follow(monthlyPlan(s,{legacyPolitics:process.argv.includes('--v8'),legacyV9:process.argv.includes('--v9'),legacyV10:process.argv.includes('--v10'),legacyV11:process.argv.includes('--v11')}))
    if(s.adventure.trip?.choice===null)follow(visitDecision(s))
    // engine.proceed appends the month immediately after judge, including
    // any final month. Keep Array.push semantics and remove the local observer
    // before the next plan. No extra turns or changes to order resolution.
    Object.defineProperty(s.history,'push',{configurable:true,value(...rows){
      const n=Array.prototype.push.apply(this,rows)
      assert.equal(rows[0].month,month)
      history.push(settle(s,orders))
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
  const {winner,paths,month,rank}=s.result
  return {seed,scenario,player,orderCount,month,winner,paths,
    success:winner===player&&paths.includes('politics'),goal:objectives(s).find(v=>v.id==='politics'),
    rank:rank.map(({id,wins,score,rep,mood,cash})=>({id,wins,score,rep,mood,cash})),history}
}
// Optional check against the committed V8 novice summaries. Only these fields
// are comparable across both logs. Peaks are not actual September ballots.
const references=[]
if(process.argv.includes('--verify-v8')){
  for(const group of ['default','validation','holdout']){
    const csv=readFileSync(new URL('./design/novice-'+group+'.csv',import.meta.url),'utf8')
    const [head,...rows]=csv.trim().split(/\r?\n/).map(row=>row.split(','))
    for(const row of rows)references.push(Object.fromEntries(head.map((k,i)=>[k,row[i]])))
  }
}
const games=seeds.map(seed=>{
  const game=play(seed)
  if(references.length){
    const ref=references.find(t=>Number(t.seed)===seed&&t.player===player&&t.scenario===scenario&&t.target==='politics')
    assert(ref,'No V8 reference for '+seed)
    const peak=get=>Math.max(...game.history.map(get))
    assert.deepEqual([game.month,game.winner,game.paths.join('+')||(game.winner?'score':'elimination'),
      game.orderCount,peak(h=>h.won.length),peak(h=>h.streak.politics||0)],
    [Number(ref.month),ref.winner,ref.paths,Number(ref.orders),Number(ref.votes),Number(ref.streak)])
  }
  console.log('seed',seed,'month',game.month,'winner',game.winner,game.paths.join('+'),'orders',game.orderCount)
  for(const r of game.history.filter(t=>t.ballot)){
    console.log(r.month,'votes',r.won.length,r.won.join(','),'one short',r.near.join(',')||'-',
      'seats',r.seats,'rep',r.rep,'streak',r.streak.politics||0,'supporters',r.supporters.join(',')||'-')
  }
  return game
})
console.log('politics',games.filter(t=>t.success).length+'/'+games.length)
if(arg('out')){
  const out=resolve(arg('out'))
  mkdirSync(dirname(out),{recursive:true})
  writeFileSync(out,JSON.stringify(games,null,2)+'\n')
}
