// Each root map is one paired observation. A sampled candidate consumes its
// full logical cost on both arms even when an identical job was cached.
import assert from 'node:assert/strict'

const names=['ranked','random']
const integer=n=>Number.isSafeInteger(n)&&n>=0
const text=s=>typeof s==='string'&&s.trim().length>0
const rate=(n,d)=>d?n/d:null
function sum(rows,f){
  const n=rows.reduce((s,t)=>s+f(t),0)
  assert.ok(integer(n),'Invalid or overflowing count')
  return n
}

function validate(rows){
  assert.ok(Array.isArray(rows)&&rows.length,'Empty comparison')
  const seen=new Set(),ids=new Set()
  for(const row of rows){
    assert.ok(row&&typeof row==='object','Missing paired map')
    const {id,stage,i,players,rootActions,ranked,random}=row
    assert.ok(text(id)&&integer(stage)&&integer(i)&&[2,3,4].includes(players),'Invalid map identity')
    assert.ok(integer(rootActions)&&rootActions>0,'Missing root action cost')
    const key=stage+'-'+i
    assert.ok(!seen.has(key)&&!ids.has(id),'Repeated map')
    seen.add(key)
    ids.add(id)
    assert.ok(Array.isArray(ranked)&&Array.isArray(random)&&ranked.length&&ranked.length===random.length,
      'Both arms need the same positive number of complete games per map')
    const outcomes=new Map(),jobs=new Map()
    for(const arm of names)for(const t of row[arm]){
      assert.ok(t&&t.stage===stage&&t.i===i&&t.players===players,'Changed map assignment')
      const {seat,stream,combat,actions,rounds,losses,edits,win,timeout,hash,link}=t
      assert.ok(integer(seat)&&seat<players&&integer(stream)&&stream<=0xffffffff&&
        integer(combat)&&combat<=0xffffffff,'Invalid root state')
      for(const k of ['seat','stream','combat'])assert.equal(t[k],ranked[0][k],'Changed '+k+' on '+id)
      assert.ok([actions,rounds,losses,edits].every(integer)&&actions>0,'Invalid terminal cost')
      assert.ok(typeof win==='boolean'&&typeof timeout==='boolean'&&!(win&&timeout),'Invalid outcome')
      assert.ok(text(hash)&&text(link),'Missing trajectory or job link')
      // Different interventions can yield identical commands. They need
      // not have the same edit count unless they are also the same job.
      const result={win,timeout,rounds,losses,actions}
      if(outcomes.has(hash))assert.deepEqual(result,outcomes.get(hash),'Contradictory trajectory')
      if(jobs.has(link))assert.deepEqual({hash,edits},jobs.get(link),'Contradictory job')
      outcomes.set(hash,result)
      jobs.set(link,{hash,edits})
    }
  }
}

// Two-sided exact McNemar test. Sum symmetric binomial weights relative to
// their mode to avoid overflow or an underflowing first mass at large n.
function exact(gained,lost){
  const n=gained+lost,k=Math.min(gained,lost),mid=Math.floor(n/2)
  if(k===mid)return 1
  let weight=1,total=n%2?2:1,tail=0
  for(let j=mid;j>0;j--){
    weight*=j/(n-j+1)
    total+=2*weight
    if(j<=k+1)tail+=2*weight
  }
  return tail/total
}

// A whole-map draw is -1, 0 or +1. Convolve this empirical distribution
// exactly n times for deterministic paired bootstrap percentiles, without
// independently resampling the arms or treating extra trials as more maps.
function interval(n,gained,lost){
  if(n<2)return null
  if(!gained&&!lost)return [0,0]
  const a=lost/n,b=(n-lost-gained)/n,c=gained/n
  const mass=new Float64Array(2*n+1)
  mass[0]=1
  for(let k=1;k<=n;k++)for(let j=2*k;j>=0;j--){
    mass[j]=a*mass[j]+b*(j?mass[j-1]:0)+c*(j>1?mass[j-2]:0)
  }
  function quantile(p){
    let cumulative=0
    for(const [j,x] of mass.entries()){
      cumulative+=x
      if(cumulative>=p)return 100*(j-n)/n
    }
    assert.fail('Incomplete probability distribution')
  }
  return [quantile(.025),quantile(.975)]
}

function armStats(trials){
  const games=trials.length,first=trials.findIndex(t=>t.win)
  const firstWinGames=first<0?games:first+1
  const hashes=new Set(trials.map(t=>t.hash)),links=new Set(trials.map(t=>t.link))
  return {games,solved:Number(first>=0),firstWinGames,
    firstWinActions:sum(trials.slice(0,firstWinGames),t=>t.actions),
    wins:trials.filter(t=>t.win).length,timeouts:trials.filter(t=>t.timeout).length,
    actions:sum(trials,t=>t.actions),duplicates:games-hashes.size,reusedJobs:games-links.size}
}

function summarize(rows){
  const maps=rows.length,rootActions=sum(rows,r=>r.rootActions)
  const totals={},overlap={maps:0,trajectories:0,winningMaps:0,sameFirstWin:0,jobs:0}
  for(const name of names){
    const stats=rows.map(r=>armStats(r[name]))
    const arm=Object.fromEntries(Object.keys(stats[0]).map(key=>[key,sum(stats,t=>t[key])]))
    const {solved,games,timeouts,duplicates}=arm
    totals[name]={...arm,coverage:solved/maps,timeoutRate:rate(timeouts,games),
      duplicateRate:rate(duplicates,games),emptyMaps:stats.filter(t=>!t.games).length}
  }
  let both=0,neither=0,gained=0,lost=0
  for(const {ranked,random} of rows){
    const r=ranked.find(t=>t.win),q=random.find(t=>t.win)
    if(r&&q)both++
    else if(r)gained++
    else if(q)lost++
    else neither++
    const hashes=new Set(random.map(t=>t.hash)),links=new Set(random.map(t=>t.link))
    const common=ranked.filter(t=>hashes.has(t.hash))
    overlap.maps+=Number(common.length>0)
    overlap.trajectories+=new Set(common.map(t=>t.hash)).size
    overlap.jobs+=new Set(ranked.filter(t=>links.has(t.link)).map(t=>t.link)).size
    overlap.winningMaps+=Number(common.some(t=>t.win))
    overlap.sameFirstWin+=Number(!!r&&r.hash===q?.hash)
  }
  const net=gained-lost
  return {maps,rootActions,...totals,both,neither,gained,lost,net,deltaPP:100*net/maps,
    ci95PP:interval(maps,gained,lost),pExact:exact(gained,lost),overlap}
}

// A terminal that crosses the cap cannot yield a win at that budget.
// Preserve the observed order and stop there, even if a later job is cheap.
function atCost(rows,capFor){
  const exhausted={ranked:0,random:0}
  const capped=rows.map(row=>{
    const cap=capFor(row)
    assert.ok(integer(cap),'Invalid shared action cap')
    function prefix(name){
      const games=row[name]
      let remaining=cap,i=0
      while(i<games.length&&games[i].actions<=remaining)remaining-=games[i++].actions
      if(i===games.length&&remaining>0)exhausted[name]++
      return games.slice(0,i)
    }
    return {cap,rootActions:row.rootActions,ranked:prefix('ranked'),random:prefix('random')}
  })
  return {...summarize(capped),capActions:sum(capped,t=>t.cap),exhausted}
}

export function compare(rows){
  validate(rows)
  const groups=field=>Object.fromEntries([...Map.groupBy(rows,r=>r[field])]
    .map(([key,subset])=>[key,summarize(subset)]))
  const common=rows.reduce((n,t)=>Math.min(n,t.ranked.length),Infinity)
  const byAttempts={}
  for(let k=1;k<=common;k++)byAttempts[k]=summarize(rows.map(r=>({
    rootActions:r.rootActions,ranked:r.ranked.slice(0,k),random:r.random.slice(0,k)})))
  const byActions={matched:atCost(rows,r=>Math.min(...names.map(name=>sum(r[name],t=>t.actions))))}
  for(const factor of [1,2,3,4])byActions[factor+'x']=atCost(rows,r=>r.rootActions*factor)
  const method={
    primary:'Probability of at least one win per map. Equal game counts per map. Differences are ranked minus random.',
    inference:'Two-sided exact McNemar test on discordant maps. Paired 95% percentile bootstrap over whole maps by convolution. No interval for a single map. Subgroups and budgets are descriptive.',
    games:'byAttempts uses each common trial prefix. firstWinGames and firstWinActions stop at the first win or include all trials on failed maps. Full costs include repeated trajectories on each arm.',
    actions:'byActions uses complete prefixes under each map’s smaller observed total (matched) or a multiple of rootActions. No skipping. exhausted counts maps with unspent budget and no further recorded job. Empty prefixes remain unsolved.',
    overlap:'Duplicates count repeated command hashes within a map and arm. Overlap counts shared distinct trajectories and shared archive links per map. A shared win belongs to both arms.'
  }
  return {all:summarize(rows),byPlayers:groups('players'),byStage:groups('stage'),byAttempts,byActions,method}
}
