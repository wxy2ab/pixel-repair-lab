// Complete blocks. Each (stage, i) is one observation of all arms.
// All returned map labels describe outcomes, never live policy inputs.
import assert from 'node:assert/strict'

const count=(rows,f)=>rows.filter(f).length
const terminal=['win','timeout','rounds','losses','actions','alive','share']
function blocks(games){
  assert.ok(Array.isArray(games)&&games.length,'Empty relay panel')
  const maps=new Map(),arms=new Set()
  for(const g of games){
    assert.ok(g&&typeof g==='object','Missing game')
    const {stage,i,players,arm,hash}=g
    assert.ok(Number.isSafeInteger(stage)&&stage>=0&&Number.isSafeInteger(i)&&i>=0,'Invalid map')
    assert.ok([2,3,4].includes(players),'Invalid player count')
    assert.ok(typeof arm==='string'&&arm.trim()===arm&&arm,'Invalid arm')
    assert.ok(typeof hash==='string'&&hash.trim(),'Missing command hash')
    assert.ok(['win','timeout','alive'].every(k=>typeof g[k]==='boolean')&&!(g.win&&g.timeout),
      'Invalid terminal outcome')
    assert.ok(['rounds','losses','actions'].every(k=>Number.isSafeInteger(g[k])&&g[k]>=0),
      'Invalid terminal count')
    assert.ok(Number.isFinite(g.share)&&g.share>=0&&g.share<=1,'Invalid HP share')
    const id=stage+'-'+i
    if(!maps.has(id))maps.set(id,{stage,i,players,results:new Map(),hashes:new Map()})
    const map=maps.get(id)
    assert.equal(map.players,players,'Inconsistent player count on '+id)
    assert.ok(!map.results.has(arm),'Repeated arm on '+id)
    const same=map.hashes.get(hash)
    if(same)assert.ok(terminal.every(k=>g[k]===same[k]),'Identical commands, different result on '+id)
    map.hashes.set(hash,g)
    map.results.set(arm,g)
    arms.add(arm)
  }
  assert.ok(arms.delete('base')&&arms.size,'Expected base and a comparison arm')
  const names=['base',...[...arms].sort()]
  const boards=[...maps.values()].sort((a,b)=>a.stage-b.stage||a.i-b.i)
  for(const b of boards){
    assert.equal(b.results.size,names.length,'Incomplete block on '+b.stage+'-'+b.i)
    b.winners=names.filter(n=>b.results.get(n).win)
  }
  return {boards,names}
}

// Invert one-sided binomial tails. Start the sum at k, on the small-tail
// side of the mode, to avoid underflow from starting with (1-p)^n.
function bounds(n){
  const logs=[0],cache=new Map()
  for(let i=1;i<=n;i++)logs.push(logs[i-1]+Math.log(i))
  function cdf(k,p){
    const ln=logs[n]-logs[k]-logs[n-k]+k*Math.log(p)+(n-k)*Math.log1p(-p)
    let term=Math.exp(ln),sum=term
    for(let j=k;j>0&&term>sum*Number.EPSILON;j--){
      term*=j/(n-j+1)*((1-p)/p)
      sum+=term
    }
    return sum
  }
  function upper(k,tail){
    if(k===n)return 1
    const key=k+'/'+tail
    if(cache.has(key))return cache.get(key)
    let lo=k/n,hi=1
    for(let j=0;j<52;j++){
      const p=(lo+hi)/2
      if(cdf(k,p)>tail)lo=p
      else hi=p
    }
    cache.set(key,hi)
    return hi
  }
  function interval(k,tail=.025){
    return [1-upper(n-k,tail),upper(k,tail)]
  }
  // A win difference is P(gain) - P(regression). Simultaneous 97.5%
  // intervals on these two paired events give at least 95% coverage for
  // this contrast under the independent, identically sampled map model.
  function paired(gained,lost){
    const [a,b]=interval(gained,.0125),[c,d]=interval(lost,.0125)
    return [100*(a-d),100*(b-c)]
  }
  return {interval,paired}
}

function quantiles(xs){
  xs.sort((a,b)=>a-b)
  function q(p){
    const index=(xs.length-1)*p,k=Math.floor(index)
    return xs[k]+(index-k)*((xs[k+1]??xs[k])-xs[k])
  }
  return {min:xs[0],p10:q(.1),p25:q(.25),p50:q(.5),p75:q(.75),p90:q(.9),max:xs.at(-1),
    mean:xs.reduce((a,b)=>a+b,0)/xs.length}
}
function metrics(rows){
  if(!rows.length)return null
  return Object.fromEntries(['rounds','losses','actions','share'].map(k=>[k,quantiles(rows.map(r=>r[k]))]))
}
function contrast(boards,a,b,ci){
  let gained=0,lost=0,sharedWins=0,changed=0,moreTimeouts=0,fewerTimeouts=0
  for(const {results} of boards){
    const x=results.get(a),y=results.get(b)
    if(x.hash!==y.hash)changed++
    if(x.win&&y.win)sharedWins++
    else if(x.win)gained++
    else if(y.win)lost++
    if(x.timeout!==y.timeout){
      if(x.timeout)moreTimeouts++
      else fewerTimeouts++
    }
  }
  const n=boards.length,net=gained-lost,flips=gained+lost,ci95PP=ci.paired(gained,lost)
  const deltaPP=100*net/n
  const stability=[]
  if(!changed)stability.push('identicalCommands')
  if(flips<5)stability.push('fewFlips')
  if(ci95PP[0]<=0&&ci95PP[1]>=0)stability.push('intervalIncludesZero')
  if(net!==0&&Math.abs(net)===1)stability.push('oneMapMargin')
  return {a,b,gained,lost,sharedWins,neither:n-sharedWins-flips,flips,net,deltaPP,ci95PP,
    changed,changeRate:changed/n,flipsPerChange:changed?flips/changed:null,
    timeoutDeltaPP:100*(moreTimeouts-fewerTimeouts)/n,
    timeoutCI95PP:ci.paired(moreTimeouts,fewerTimeouts),stability}
}
function describe(boards,names){
  const n=boards.length,ci=bounds(n)
  const arms=Object.fromEntries(names.map(name=>{
    const rows=boards.map(t=>t.results.get(name)),won=rows.filter(t=>t.win),wins=won.length
    const timeouts=count(rows,t=>t.timeout),alive=count(rows,t=>t.alive)
    const exclusiveWins=count(boards,t=>t.winners.length===1&&t.winners[0]===name)
    return [name,{wins,defeats:n-wins-timeouts,timeouts,winRate:wins/n,winCI95:ci.interval(wins),
      timeoutRate:timeouts/n,alive,aliveRate:alive/n,exclusiveWins,quantiles:metrics(rows),onWins:metrics(won)}]
  }))
  const pairs=names.flatMap((a,j)=>names.slice(0,j).map(b=>contrast(boards,a,b,ci)))
  const vsBase=Object.fromEntries(pairs.filter(p=>p.b==='base').map(p=>[p.a,p]))
  const covered=count(boards,b=>b.winners.length),single=count(boards,b=>b.winners.length===1)
  const bestWins=Math.max(...names.map(name=>arms[name].wins))
  const coverage={covered,rate:covered/n,uncovered:n-covered,exclusive:single,shared:covered-single,
    beyondBase:covered-arms.base.wins,beyondBest:covered-bestWins,bestWins,
    bestArms:names.filter(name=>arms[name].wins===bestWins),
    identicalCommands:count(boards,b=>b.hashes.size===1)}
  const warnings=[]
  if(n<20)warnings.push('smallPanel')
  if(!arms.base.wins)warnings.push('noBaseWins')
  if(arms.base.wins===n)warnings.push('noBaseLosses')
  if(!covered)warnings.push('noWinningArm')
  return {maps:n,games:n*names.length,arms,vsBase,pairs,coverage,warnings}
}

export function distribution(games){
  const {boards,names}=blocks(games)
  const all=describe(boards,names)
  const grouped=field=>Object.fromEntries([...Map.groupBy(boards,b=>b[field])].map(([k,rows])=>
    [k,rows.length===boards.length?all:describe(rows,names)]))
  const labels=boards.map(({stage,i,players,results,winners})=>{
    const ties=Map.groupBy(names,n=>results.get(n).hash)
    const timeouts=names.filter(n=>results.get(n).timeout)
    const sameCommands=[...ties.values()].filter(g=>g.length>1)
    return {stage,i,players,winners,timeouts,sameCommands}
  })
  const method={
    unit:'One equally weighted map per complete block. Rates are fractions. Quantiles use linear interpolation.',
    intervals:'Exact binomial win intervals. Paired differences in percentage points use conservative bounds on the gain and regression probabilities. Independent identically sampled maps assumed. No correction across arm comparisons.',
    direction:'Each pair compares a against b. Timeouts are separate from defeats. Fewer than five flips are flagged.',
    coverage:'At least one arm won. Choosing a winner after observing the game gives an upper bound on selector performance.',
    caution:'Small or loss-selected panels describe these maps only. Board labels are training targets. Hold out entire maps when assessing a selector.'
  }
  return {names,all,byPlayers:grouped('players'),byStage:grouped('stage'),boards:labels,method}
}
