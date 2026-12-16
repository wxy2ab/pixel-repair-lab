// Inspect offline search trajectories only. The winner of a repaired path
// uses hindsight and is not a win by the deployed policy.
import assert from 'node:assert/strict'
import {json,panel,write,summary,won,timeout} from './mistvale-v138-maps.mjs'

const count=(a,f)=>a.filter(f).length
const sum=(a,f)=>a.reduce((s,x)=>s+f(x),0)
const rounded=v=>Math.round(1e6*v)/1e6
const majority=t=>timeout(t)&&2*t.result.hp[t.seat]>sum(t.result.hp,x=>x)
const outcome=t=>won(t)?'win':timeout(t)?'timeout':'loss'
const group=(a,key,f)=>Object.fromEntries(Object.entries(Object.groupBy(a,key)).map(([k,rows])=>[k,f(rows)]))

function path(g){
  const {seat,root,best,trials}=g
  assert.equal(root.id,0)
  assert.ok(Array.isArray(root.seq))
  const seen=new Map(),steps=[],accepted=[]
  function state(node){
    assert.ok(Number.isFinite(node.score))
    assert.ok(typeof node.hash==='string'&&node.hash.length>0)
    if(seen.has(node.hash))assert.deepEqual(node.result,seen.get(node.hash),'Same orders, different ending')
    seen.set(node.hash,node.result)
    return {...node,seat}
  }
  const start=state(root)
  let current=start,lastOnly,firstWin
  for(const [i,node] of trials.entries()){
    const {id,parent,at,depth,round,arm,hash}=node
    assert.equal(id,i+1)
    assert.equal(parent,current.id,'Branch did not start from the retained path')
    assert.ok(Number.isInteger(depth)&&depth>=0&&Number.isInteger(at)&&at>=0)
    assert.ok(Number.isInteger(round)&&round>0&&typeof arm==='string')
    assert.equal(typeof node.accepted,'boolean')
    assert.equal(node.accepted,node.score>current.score)
    if(current.seq){
      assert.equal(at+depth+1,current.seq.length)
      assert.equal(current.seq[at][1].round,round)
      assert.notEqual(current.seq[at][0],arm)
    }
    // Freeze the observed prefix just before any earlier decision is
    // explored. Later depth-zero proposals may depend on earlier repairs.
    if(depth>0)lastOnly??=current
    const unchanged=hash===current.hash
    const repeated=!unchanged&&seen.has(hash)
    const next=state(node)
    assert.equal(node.first===null,unchanged)
    // Trial logs contain only the new suffix. A second repair still
    // indexes the complete path, including the inherited prefix.
    if(node.seq){
      assert.deepEqual(node.seq[0],[arm,current.seq[at][1]])
      next.seq=[...current.seq.slice(0,at),...node.seq]
    }
    const step={before:current,after:next,unchanged,repeated}
    steps.push(step)
    if(!won(start)&&won(next))firstWin??=next
    if(node.accepted){
      accepted.push(step)
      current=next
    }
  }
  assert.equal(current.id,best,'Incorrect retained path')
  return {g,start,lastOnly:lastOnly??current,end:current,steps,accepted,firstWin}
}

function score(games){
  const s=summary(games)
  return {...s,losses:s.games-s.wins-s.timeouts}
}
function compare(games,from,to){
  const a=games.map(g=>g[from]),b=games.map(g=>g[to])
  const gained=count(a,(t,i)=>!won(t)&&won(b[i]))
  const lost=count(a,(t,i)=>won(t)&&!won(b[i]))
  return {gained,lost,net:gained-lost,
    rescued:count(a,(t,i)=>timeout(t)&&won(b[i])),
    defeated:count(a,(t,i)=>timeout(t)&&outcome(b[i])==='loss'),
    added:count(a,(t,i)=>!timeout(t)&&timeout(b[i])),
    fromMajority:score(b.filter((_,i)=>majority(a[i]))),
    addedMajority:count(b,(t,i)=>majority(t)&&!majority(a[i])),
    scoreGain:rounded(sum(games,g=>g[to].score-g[from].score))}
}
function attempts(steps){
  const unchanged=count(steps,s=>s.unchanged),revisited=count(steps,s=>s.repeated)
  const kept=steps.filter(s=>s.after.accepted)
  return {trials:steps.length,unchanged,revisited,duplicates:unchanged+revisited,uniqueChanged:steps.length-unchanged-revisited,
    noFirstDifference:count(steps,s=>s.after.first===null),
    equalScore:count(steps,s=>s.after.score===s.before.score),
    lowerScore:count(steps,s=>s.after.score<s.before.score),
    accepted:kept.length,rejected:steps.length-kept.length,
    gained:count(kept,s=>!won(s.before)&&won(s.after)),
    lost:count(kept,s=>won(s.before)&&!won(s.after)),
    rescued:count(kept,s=>timeout(s.before)&&won(s.after)),
    majorityRescued:count(kept,s=>majority(s.before)&&won(s.after)),
    scoreGain:rounded(sum(kept,s=>s.after.score-s.before.score))}
}
function totals(games){
  const steps=games.flatMap(g=>g.steps)
  const earlier=games.filter(g=>g.steps.some(s=>s.after.depth>0))
  const wonLater=games.filter(g=>!won(g.start)&&won(g.end))
  const result={
    maps:new Set(games.map(g=>g.g.config.seed)).size,
    root:score(games.map(g=>g.start)),lastOnly:score(games.map(g=>g.lastOnly)),best:score(games.map(g=>g.end)),
    change:compare(games,'start','end'),beforeBacktracking:compare(games,'start','lastOnly'),
    afterBacktracking:compare(games,'lastOnly','end'),
    exploredEarlier:earlier.length,acceptedEarlier:count(earlier,g=>g.accepted.some(s=>s.after.depth>0)),
    firstWinEarlier:count(wonLater,g=>g.firstWin.depth>0),
    firstWinEarlierAfterLastAttempt:count(wonLater,g=>g.firstWin.depth>0&&g.steps[0].after.depth===0),
    firstWinLast:count(wonLater,g=>g.firstWin.depth===0),
    gamesWithRepairs:count(games,g=>g.accepted.length>0),
    multipleRepairs:count(games,g=>g.accepted.length>1),
    acceptances:group(games,g=>g.accepted.length,a=>a.length),
    trials:attempts(steps),byDepth:group(steps,s=>s.after.depth,attempts),byArm:group(steps,s=>s.after.arm,attempts)}
  assert.equal(result.change.net,result.best.wins-result.root.wins)
  assert.equal(result.change.net,result.beforeBacktracking.net+result.afterBacktracking.net)
  assert.equal(result.change.net,result.trials.gained-result.trials.lost)
  assert.equal(result.change.gained,result.firstWinEarlier+result.firstWinLast)
  return result
}
function examples(games){
  const selected=[]
  const target=[
    g=>majority(g.start)&&won(g.end),
    g=>!won(g.start)&&won(g.end)&&g.firstWin.depth>0,
    g=>!won(g.start)&&won(g.end)&&g.accepted.length>=2,
    g=>won(g.start)&&!won(g.end),
    g=>g.accepted.length>=2,
    g=>g.accepted.length>0]
  for(const filter of target){
    const found=games.find(g=>filter(g)&&!selected.includes(g))
    if(found)selected.push(found)
  }
  const describe=t=>({id:t.id,score:t.score,outcome:outcome(t),rounds:t.result.rounds,majority:majority(t)})
  return selected.map(({g,start,end,accepted})=>({
    epoch:g.epoch,i:g.i,seed:g.config.seed,seat:g.seat,enemy:g.enemy,root:describe(start),best:describe(end),
    accepted:accepted.map(({before,after:t})=>({
      ...describe(t),parent:t.parent,at:t.at,round:t.round,depth:t.depth,
      previous:before.seq?.[t.at]?.[0]??null,arm:t.arm,first:t.first,scoreGain:rounded(t.score-before.score)
    }))
  }))
}

export function inspect(rows){
  assert.ok(rows.length,'Missing search logs')
  const games=rows.map(path)
  return {...totals(games),byEpoch:group(games,g=>g.g.epoch,totals),examples:examples(games)}
}
if(import.meta.main){
  const n=Number(process.argv[2]),sources={},rows=[]
  assert.ok(Number.isSafeInteger(n)&&n>=1,'Expected a positive repair epoch')
  for(let epoch=1;epoch<=n;epoch++){
    const id='repair/'+epoch,data=panel(id)
    sources[id]=json(id).sha
    for(const g of data)rows.push({...g,epoch})
  }
  write(n>2?'repair/summary-'+n:'repair/summary',{sources,...inspect(rows)})
}
