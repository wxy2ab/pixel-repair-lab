// Compare paired V9 and V10 campaigns affected by order changes.
// See design/decline-review-v10.md for inclusion criteria and usage.
import assert from 'node:assert/strict'
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs'
import {dirname,resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {Worker,isMainThread,parentPort} from 'node:worker_threads'

const arg=key=>process.argv.find(v=>v.startsWith('--'+key+'='))?.slice(key.length+3)
const probe=process.argv.includes('--probe')
if(probe)assert(arg('source'),'--probe needs a separate test module directory')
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
      commerce:willing(s,a,b,'commerce')?rel.until.commerce:0,trade:g.stats?.trade,score:g.stats?.score,owned:g.stats?.owned,votes:g.stats?.votes,streak:g.stats?{...g.streak}:undefined}
  }
  const exportsNow=s.tradeHistory.filter(t=>t.month===month&&t.value).map(({from,to,seller,buyer,item,value})=>({from,to,seller,buyer,item,value}))
  return {exportsNow,score:r.score,month,ballot:month%12===9,won,votes:r.votes,owned:r.owned,seats:r.seats,rep:f.rep,
    streak:f.streak.politics,econ:f.streak.economy,breach:f.breach===month,pledged:support(s,a),
    trade:r.trade,exports:r.exports,peers:r.peers,reach:r.reach,cash:f.cash,
    supporters:Object.keys(pacts).filter(b=>pacts[b].support===a),
    regions,pacts,orders,
    battles:s.clashes.filter(b=>b.winner===a||b.loser===a).map(({winner,loser,city,conquest})=>
      ({winner,loser,city:s.cities[city].name,conquest})),
    journal:s.logs.filter(l=>l.month===month&&/未成|生效|违约|毁约|失约/.test(l.zh)).map(l=>l.zh)}
}

function replay({ref,version}){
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
        orders.push({o,label})
      }
    }
    follow(monthlyPlan(s,{legacyV9:version===9,legacyV10:version===10}))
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
  if(!probe)assert.deepEqual([month,winner,paths.join('+')||'score',issued,attacks,s.adventure.trips,
    peak('owned'),peak('votes'),peak('rep'),peak('streak')],
    [Number(ref.month),ref.winner,ref.paths,Number(ref.orders),Number(ref.attacks),Number(ref.trips),
      Number(ref.owned),Number(ref.votes),Number(ref.reputation),Number(ref.streak)],
    'V'+version+' reference mismatch '+[scenario,player,seed].join('/'))
  return {scenario,player,seed,winner,paths,month,issued,attacks,history,version}
}

function write(path,data){
  mkdirSync(dirname(resolve(path)),{recursive:true})
  writeFileSync(path,data)
}


function read(name){
  const data=readFileSync(new URL('design/novice-'+name+'.csv',import.meta.url),'utf8')
  const [keys,...rows]=data.trim().split(/\r?\n/).map(line=>line.split(','))
  return rows.map(values=>Object.fromEntries(keys.map((k,i)=>[k,values[i]])))
}
const id=r=>[r.scenario,r.player,r.seed].join('-')
function compare(before,after,retest=false){
  const a=read(before),b=read(after)
  const index=new Map(a.map(r=>[id(r),r]))
  assert.equal(index.size,b.length)
  return b.flatMap(row=>{
    const ref=index.get(id(row))
    assert(ref&&row.target==='politics'&&ref.target===row.target)
    if(retest?ref.success==='0'||row.success==='1':row.player!=='F5'||ref.success===row.success)return []
    return [{ref,version:9},{ref:row,version:10}]
  })
}

function difference(a,b){
  const seen=new Set(b.orders.map(({o})=>JSON.stringify(o)))
  return a.orders.filter(({o})=>!seen.has(JSON.stringify(o)))
}
const attained=game=>game.winner===game.player&&game.paths.includes('politics')
const signature=h=>JSON.stringify(h.orders.map(({o})=>o))
function report(games,retest){
  const data=[]
  for(let i=0;i<games.length;i+=2){
    const a=games[i],b=games[i+1]
    assert.equal(id(a),id(b))
    assert.notEqual(attained(a),attained(b))
    const j=a.history.findIndex((h,k)=>b.history[k]&&signature(h)!==signature(b.history[k]))
    assert(j>=0)
    const changed=[...difference(a.history[j],b.history[j]),...difference(b.history[j],a.history[j])]
    const policy=changed.some(({o})=>o.type==='politics.sell'&&o.off)?'sales':'diplomacy'
    for(const g of [a,b]){
      const other=g===a?b:a
      const rival=attained(g)?other.winner:g.winner
      const delta=difference(g.history[j],other.history[j]).map(t=>t.label).join(' / ')
      const first=g.history.find(h=>h.streak>0)?.month
      const final=g.history.at(-1)
      for(const [k,h] of g.history.entries()){
        const events=[]
        if(k===j-1)events.push('分歧前月')
        if(k===j)events.push('首处分歧')
        if(h.ballot)events.push('表决')
        if(h===final)events.push('终局')
        if(h.month===first)events.push('首次当选')
        if(h.journal.some(q=>q.includes('拥立未成')))events.push('拥立未成')
        if(h.streak!==g.history[k-1]?.streak&&g.history[k-1]?.streak&&!h.streak)events.push('中断')
        const lossMonth=attained(g)?other.month:g.month
        if(h.month>=lossMonth-6&&h.month<=lossMonth)events.push('失手方末期')
        if(!events.length)continue
        const stats=g.player===rival?h:h.pacts[rival]
        data.push({group:retest.has(id(g))?'retest':'port',scenario:g.scenario,player:g.player,seed:g.seed,
          version:g.version,success:Number(attained(g)),end:g.month,winner:g.winner,path:g.paths.join('+')||'score',
          firstChange:j+1,policy,month:h.month,event:events.join('、'),distinctOrders:k===j?delta:'',
          votes:h.votes,county:h.won.join('、'),streak:h.streak,seats:h.seats,rep:h.rep,support:h.supporters.join('+'),
          cash:h.cash,trade:h.trade,exports:h.exports,peers:h.peers,reach:h.reach,owned:h.owned,
          rival,rivalTrade:stats?.trade??'',rivalEconomy:g.player===rival?h.econ:stats?.streak?.economy??'',
          rivalOwned:stats?.owned??'',journal:h.journal.filter(q=>q.includes('拥立未成')).join(' / ')})
      }
    }
  }
  const keys=Object.keys(data[0])
  const csv=[keys,...data.map(row=>keys.map(k=>row[k]))].map(row=>row.map(v=>{
    const s=String(v??'')
    return /[",\r\n]/.test(s)?'"'+s.replaceAll('"','""')+'"':s
  }).join(',')).join('\n')+'\n'
  if(arg('out'))write(arg('out'),csv)
  const total=f=>games.reduce((n,g)=>n+f(g),0)
  console.log({matches:games.length,orders:total(g=>g.issued),months:total(g=>g.month),
    ballots:total(g=>g.history.filter(h=>h.ballot).length),events:data.length})
}

if(!isMainThread){
  parentPort.on('message',entry=>parentPort.postMessage(replay(entry)))
}else{
  const retest=compare('v9-retest-plan','v10-replay',true)
  const extra=[...compare('v10-control','v10-holdout'),...compare('v10-final-v9','v10-final')]
  assert.equal(retest.length,10)
  assert.equal(extra.length,50)
  const selected=[...retest,...extra].filter(({ref:r,version})=>
    (!probe||version===10&&r.player==='F5')&&['scenario','seed','player'].every(k=>!arg(k)||arg(k).split(',').includes(r[k])))
  assert(selected.length)
  const jobs=Number(arg('jobs')||3)
  assert(Number.isInteger(jobs)&&jobs>=1&&jobs<=3)
  let next=0
  const games=[]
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
      if(arg('trace'))write(resolve(arg('trace'),id(game)+'-'+game.version+'.json'),JSON.stringify(game)+'\n')
      send()
    })
    send()
  })))
  if(probe){
    for(const g of games)console.log(id(g),g.month,g.winner,g.paths.join('+'),Number(attained(g)))
  }else report(games,new Set(retest.map(entry=>id(entry.ref))))
}
