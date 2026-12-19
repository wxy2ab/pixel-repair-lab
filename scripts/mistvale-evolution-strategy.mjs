// Long-horizon interventions are measured over a whole match. A program
// is a set of priorities that may be interrupted by danger or lack of funds.
import assert from 'node:assert/strict'
import {rng} from './mistvale-v138-maps.mjs'
import {evaluate,stagnation} from './mistvale-v13-auto-gate.mjs'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {M} from './mistvale-v13-auto-search.mjs'
import './mistvale-evolution-policy.mjs'

const sum=(rows,fn)=>rows.reduce((n,r)=>n+fn(r),0)
const segments={actions:[0,1,2],sides:[2,3],eliminate:[0],city:[0],trade:[0,1]}
function advantage(pairs,risk){
  if(pairs.length<20)return 0
  const n=pairs.length
  const fn=({base:a,candidate:b})=>(+b.win-+a.win)*.75+.15*(b.score-a.score)-.12*(+b.timeout-+a.timeout)
  const avg=sum(pairs,fn)/n
  const se=Math.sqrt(sum(pairs,p=>(fn(p)-avg)**2)/(n*(n-1)))
  if(sum(pairs,p=>+p.candidate.win-+p.base.win)<=0)return 0
  return Math.max(0,avg-risk*se)
}
// Select among the archived arms or make no change. Fit a single split,
// charging a complexity cost. Validate the complete selection procedure
// on held-out training maps before issuing a contextual policy.
export function learnProgram(groups,previous=null,strict=false){
  const [first]=groups,n=first.pairs.length
  const ids=first.pairs.map((_,i)=>i)
  assert.equal(new Set(first.pairs.map(r=>r.seed)).size,n)
  for(const {pairs} of groups){
    assert.equal(pairs.length,n)
    for(const i of ids){
      assert.equal(pairs[i].seed,first.pairs[i].seed)
      assert.equal(pairs[i].base.hash,first.pairs[i].base.hash)
      assert.deepEqual(pairs[i].context,first.pairs[i].context)
    }
  }
  function leaf(set){
    let best={index:-1,value:0}
    for(const [index,group] of groups.entries()){
      const value=advantage(set.map(i=>group.pairs[i]),strict?1.645:.8)
      if(value>best.value)best={index,value}
    }
    return best
  }
  function select(set){
    const one=leaf(set)
    let best=one
    // Avoid repeatedly nesting a frozen parent's conditional decisions.
    if(previous?.split)return best
    for(const [split,cuts] of Object.entries(segments))for(const cut of cuts){
      const a=[],b=[]
      for(const i of set)(first.pairs[i].context[split]<=cut?a:b).push(i)
      if(Math.min(a.length,b.length)<20)continue
      const left=leaf(a),right=leaf(b)
      if(left.index===right.index)continue
      const value=(a.length*left.value+b.length*right.value)/set.length-.025
      if(value>best.value)best={split,cut,left,right,value}
    }
    return best
  }
  const shuffled=rng(['program',first.pairs[0].seed]).shuffle(ids)
  const held=[]
  for(let k=0;k<4;k++){
    const choice=select(shuffled.filter((_,j)=>j%4!==k))
    for(let j=k;j<n;j+=4){
      const i=shuffled[j],r=first.pairs[i]
      const {index}=M.evolutionProgram(choice,r.context)
      held.push(index<0?{...r,candidate:r.base}:groups[index].pairs[i])
    }
  }
  const foldResult=evaluate(held)
  const best=select(ids)
  const decode=t=>t.split?{split:t.split,cut:t.cut,left:decode(t.left),right:decode(t.right)}:
    t.index<0?previous:groups[t.index].program
  const accept=best.value>0&&advantage(held,strict?1:.35)>0
  return {program:accept?decode(best):previous,best,accept,foldResult,
    trials:groups.map(({program,pairs})=>({program,gate:evaluate(pairs)}))}
}

export function diagnose(history,patience){
  const state=stagnation(history,patience)
  const recent=history.slice(-Math.max(1,Math.min(state.stale,patience)))
  const failures=recent.map(t=>t.failure)
  const totals=key=>sum(failures,r=>r[key])
  const reason=state.stale===0?'explore':
    totals('newTimeouts')>totals('resolvedTimeouts')?'timeout':
    sum(recent,t=>+(t.reason==='slower-attacks'))>=recent.length/2?'tempo':
    totals('lostWins')>totals('newWins')?'transfer':'uncertain'
  // Search and playing policy stalls are independent. Improving the planner
  // must never hide a regression in the released player.
  const plannerStale=history.length-1-history.findLastIndex(t=>t.planner.test?.promote)
  const cycle=Math.floor(state.stale/patience)
  return {reason,stale:state.stale,cycle,plannerStale,
    trend:state.reason,profile:cycle%2===1||reason==='transfer'?'strict':'balanced',
    search:Math.floor(plannerStale/patience)%2===0?'diverse':'focused',
    variants:state.stop?2:1}
}

export function mutations(history,diagnosis,key,initial=[]){
  const random=rng(['long-program',key,history.length])
  const records=[...initial,...history.flatMap(r=>r.strategy.trials)]
  const known=new Set(records.map(t=>digest(t.program)))
  const rank=r=>r.gate.delta+.2*r.gate.scoreDelta-
    .2*(r.gate.candidate.timeouts-r.gate.base.timeouts)/r.gate.games
  const pool=records.toSorted((a,b)=>rank(b)-rank(a)).slice(0,3)
  const space={mentor:[0,0,1,3,6],hires:[0,2,5,9,15],hall:[1,2,3,4],industry:[0,1,2],
    speed:[2,5,9,14],draft:[0,1],sale:[0,9,15,22],limit:[12,18,24,28]}
  const fresh=()=>Object.fromEntries(Object.entries(space).map(([k,values])=>[k,random.pick(values)]))
  const proposals=[]
  for(let i=0;proposals.length<diagnosis.variants;i++){
    assert.ok(i<1000,'Program search is exhausted')
    // Compare targeted mobility and ordinary recruitment separately first.
    // A failed strategy remains in the archive but is never proposed twice.
    const index=records.length-initial.length+proposals.length
    let p
    if(index===0)p={wind:2,horn:1,armor:1,force:6,commit:85}
    else if(index===1)p={mentor:0,hires:0,hall:1,industry:0,speed:5,draft:1,sale:12,limit:18}
    else if(random.u()<(pool[0]?.program.wind ? .65 : .35)){
      p={wind:random.pick([1,2,3,4]),horn:random.pick([0,1]),armor:random.pick([0,1]),
        force:random.pick([4,6,8,10]),commit:random.pick([70,85,100,115])}
    }else p=fresh()
    if(index>1&&pool.length&&random.u()<.65){
      const source=random.pick(pool).program
      for(const k in p)if(Object.hasOwn(source,k)&&random.u()<.65)p[k]=source[k]
    }
    if(!p.wind){
      if(diagnosis.reason==='tempo')Object.assign(p,{draft:1,hires:random.pick([0,2,5]),sale:15})
      if(diagnosis.reason==='timeout')Object.assign(p,{industry:1,limit:random.pick([18,24]),mentor:0})
      if(!p.hires){p.hall=1;if(p.industry===2)p.industry=0;if(p.mentor>1)p.mentor=1}
      if(!p.hires&&!p.mentor&&!p.draft&&!p.industry&&!p.sale)continue
    }
    const id=digest(p)
    if(known.has(id))continue
    known.add(id)
    proposals.push(p)
  }
  return proposals
}

export function failureAnalysis(league){
  const lost=league.filter(r=>r.base.win&&!r.candidate.win)
  const timeout=league.filter(r=>r.candidate.timeout&&!r.base.timeout)
  const byCause=new Map()
  for(const r of league){
    const c=r.candidate
    if(c.win)continue
    const hp=c.hp[r.seat],other=sum(c.hp,h=>h)-hp
    const cause=c.timeout?(hp===0?'out-before-timeout':hp>other?'ahead-at-timeout':'contested-timeout'):'defeat'
    const record=byCause.get(cause)??{count:0,examples:[]}
    record.count++
    if(record.examples.length<3)record.examples.push({i:r.i,rounds:c.rounds,seat:r.seat,hp,other})
    byCause.set(cause,record)
  }
  return {lostWins:lost.length,newWins:league.filter(r=>!r.base.win&&r.candidate.win).length,
    newTimeouts:timeout.length,resolvedTimeouts:league.filter(r=>r.base.timeout&&!r.candidate.timeout).length,
    cases:Object.fromEntries(byCause)}
}

// Charge the actual replayed actions of all seats, including failed trials.
// Both arms receive the same precommitted ceiling derived from the shared
// root. An over-budget trial is still training data but earns no contest gain.
export function plannerGate(rows,budget){
  const work={ceiling:0,base:0,candidate:0,baseUsed:0,candidateUsed:0}
  const pairs=[]
  for(const row of rows)if(row.probe){
    assert.equal(row.root.hash,row.probe.root.hash)
    assert.equal(row.terrain,row.probe.terrain)
    assert.equal(row.cost.branches,row.probe.cost.branches)
    assert.ok(row.cost.branches<=budget)
    const cap=Math.ceil(row.rootCost.actions*budget*.75)
    work.ceiling+=cap
    const pick=(r,name)=>{
      work[name]+=r.cost.actions
      let remaining=cap,best=r.root
      for(const t of r.trials){
        if(t.cost.actions>remaining)break
        remaining-=t.cost.actions
        if(t.accepted)best=t.after
      }
      work[name+'Used']+=cap-remaining
      return best
    }
    pairs.push({seed:row.config.seed,seat:row.seat,base:pick(row,'base'),candidate:pick(row.probe,'candidate')})
  }
  return pairs.length?{...evaluate(pairs),work}:null
}
