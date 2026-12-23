// V10 vs V11, specifically changes of outcome for Anling and Shuoyuan.
// See design/reelection-review-v11.md. Replays use player commands only.
import assert from 'node:assert/strict'
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs'
import {dirname,resolve} from 'node:path'
import {pathToFileURL} from 'node:url'

const arg=key=>process.argv.find(s=>s.startsWith('--'+key+'='))?.slice(key.length+3)
const source=arg('source')?pathToFileURL(resolve(arg('source'))+'/'):new URL('./',import.meta.url)
const load=name=>import(new URL(name+'.js',source))
const {newGame,advance,order,proceed}=await load('engine')
const {monthlyPlan,visitDecision}=await load('advisor-plan')
const {standing,votes}=await load('realm')
const {cities}=await load('core')
const {support}=await load('politics-shared')

const key=r=>[r.scenario,r.player,r.seed,r.target].join('/')
function archive(name){
  const csv=readFileSync(new URL('design/novice-'+name+'.csv',import.meta.url),'utf8')
  const [keys,...rows]=csv.trim().split(/\r?\n/).map(line=>line.split(','))
  return rows.map(row=>Object.fromEntries(keys.map((k,i)=>[k,row[i]])))
}
function changed(a,b,n){
  const index=new Map(archive(a).map(r=>[key(r),r]))
  assert.equal(index.size,n)
  const rows=[]
  for(const next of archive(b)){
    const prev=index.get(key(next))
    assert.ok(index.delete(key(next)))
    assert.equal(next.target,'politics')
    if(['F2','F3'].includes(next.player)&&prev.success!==next.success)rows.push([prev,next])
  }
  assert.equal(index.size,0)
  return rows
}

function body(s,id){
  const f=s.factions[id],r=f.stats
  return {seats:r.seats,owned:r.owned,secure:r.secure,votes:r.votes,trade:r.trade,exports:r.exports,peers:r.peers,reach:r.reach,
    political:f.streak.politics,economy:f.streak.economy,military:f.streak.military,welfare:f.streak.welfare}
}
function replay(ref,version,rival){
  const {scenario,player}=ref,seed=Number(ref.seed)
  const s=newGame({scenario,player,seed,manual:false})
  s.target='politics'
  let issued=0,attacks=0
  const months=[]
  while(s.phase==='plan'){
    assert(!s.auto&&!s.testing&&s.month<=120)
    const {month}=s,orders=[]
    const before=standing(s,player)
    const suspended=cities(s,player).reduce((n,c)=>n+Object.values(c.sale).filter(line=>line.off).length,0)
    function submit({steps}){
      for(const {o,label} of steps){
        assert.ok(label)
        assert.equal(order(s,structuredClone(o)),undefined)
        orders.push(o)
        issued++
        if(o.type==='war.march'&&o.mission==='assault')attacks++
      }
    }
    submit(monthlyPlan(s,{legacyV10:version===10,legacyV11:version===11}))
    if(s.adventure.trip?.choice===null)submit(visitDecision(s))
    // Read the settled ballot before changes to the next month's treaties.
    Object.defineProperty(s.history,'push',{configurable:true,value(...rows){
      const n=Array.prototype.push.apply(this,rows)
      assert.equal(rows[0].month,month)
      const ballot=votes(s).filter(row=>row.winner===player)
      const us=body(s,player)
      assert.equal(ballot.length,us.votes)
      months.push({month,orders,before,suspended,us,competitor:body(s,rival),
        counties:ballot.map(row=>row.name).join('、'),
        allies:Object.keys(s.factions).filter(k=>support(s,k)===player).join('+'),
        conquests:s.clashes.filter(x=>x.conquest&&(x.winner===player||x.loser===player)).map(x=>x.winner+'取'+s.cities[x.city].name).join('、')})
      return n
    }})
    try{
      advance(s)
      while(s.phase==='asylum')proceed(s,false)
    }finally{
      delete s.history.push
    }
    assert.equal(months.length,month)
  }
  const {month,winner,paths}=s.result
  assert.deepEqual([month,winner,paths.join('+'),issued,attacks,s.adventure.trips],
    [+ref.month,ref.winner,ref.paths,+ref.orders,+ref.attacks,+ref.trips],key(ref)+' V'+version)
  return {ref,version,months,issued}
}

const pairs=[
  ...changed('v10-replay','v11-replay',216).map(pair=>({pair,group:'retest'})),
  ...changed('v11-world-control','v11-world-plan',1440).map(pair=>({pair,group:'world'}))
]
assert.equal(pairs.length,13)
const data=[],all=process.argv.includes('--all')
let orders=0,months=0,ballots=0
for(const {pair,group} of pairs){
  const lost=pair.find(r=>r.success==='0'),rival=lost.winner
  const [a,b]=pair.map((r,k)=>replay(r,k+10,rival))
  const signature=t=>JSON.stringify(t.orders)
  const j=a.months.findIndex((m,i)=>b.months[i]&&signature(m)!==signature(b.months[i]))
  assert.ok(j>=0)
  const skip=t=>t.orders.filter(o=>o.type!=='politics.sell')
  assert.deepEqual(skip(a.months[j]),skip(b.months[j]))
  for(const g of [a,b]){
    const {ref,version}=g
    const other=g===a?b:a
    const delta=g.months[j].orders.filter(o=>!other.months[j].orders.some(v=>JSON.stringify(v)===JSON.stringify(o)))
    assert.ok(delta.every(o=>o.type==='politics.sell'&&o.off))
    orders+=g.issued
    months+=g.months.length
    for(const [i,m] of g.months.entries()){
      const {month,us,before,competitor:r}=m
      const election=month%12===9
      if(election)ballots++
      const events=[]
      if(i===j)events.push('首次分歧')
      if(election)events.push('表决')
      if(m.conquests)events.push('易主')
      if(i&&us.seats!==g.months[i-1].us.seats)events.push('郡治变化')
      if(i&&us.political!==g.months[i-1].us.political)events.push('当选进度变化')
      if(month>=lost.month-6&&month<=+lost.month+1)events.push('失手前后')
      if(month===+ref.month)events.push('结局')
      if(!all&&!events.length)continue
      data.push({
        group,scenario:ref.scenario,player:ref.player,seed:ref.seed,version,success:ref.success,end:ref.month,
        winner:ref.winner,path:ref.paths,first:j+1,month,event:events.join('、'),
        extraHolds:i===j?delta.map(o=>o.city+'.'+o.item).join('+'):'',
        openingVotes:before.votes,openingTrade:before.trade,openingPeers:before.peers,alreadyPaused:m.suspended,
        votes:us.votes,counties:m.counties,support:m.allies,seats:us.seats,elected:us.political,conquests:m.conquests,
        rival,trade:r.trade,exports:r.exports,peers:r.peers,reach:r.reach,owned:r.owned,rivalSeats:r.seats,
        secure:r.secure,tradeStreak:r.economy,militaryStreak:r.military,welfareStreak:r.welfare
      })
    }
  }
}
const keys=Object.keys(data[0])
const csv=[keys,...data.map(row=>keys.map(k=>String(row[k]??'')))].map(row=>row.map(v=>
  /[,"\n\r]/.test(v)?'"'+v.replaceAll('"','""')+'"':v).join(',')).join('\n')+'\n'
if(arg('out')){
  mkdirSync(dirname(resolve(arg('out'))),{recursive:true})
  writeFileSync(arg('out'),csv)
}
console.log({pairs:pairs.length,orders,months,ballots,rows:data.length})
