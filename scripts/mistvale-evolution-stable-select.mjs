// Reuse public ballots only. Agreement through a complete winning path
// protects it. On a loss only the first departure is a reachable decision.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {arms,elect} from './mistvale-evolution-relay-policy.mjs'

const indices=Object.fromEntries(arms.map((style,i)=>[style,i]))

// Within one mode/role the same expert always has the floor. Precompute
// its entire observed vote vector once, even for a long five-stream game.
function compile(program,paths){
  const groups=new Map(),roles=new Set(),phases=new Set()
  for(const [p,path] of paths.entries()){
    assert.ok(typeof path.win==='boolean'&&Array.isArray(path.events),'Missing recorded path')
    for(const [i,e] of path.events.entries()){
      const {mode,role,choice}=e,key=mode+'.'+role
      assert.equal(elect(program,e),choice,'Wrong incumbent on recorded menu')
      roles.add(role)
      phases.add(mode)
      if(!groups.has(key))groups.set(key,{mode,role,ballots:indices,menus:[]})
      groups.get(key).menus.push({p,i,e})
    }
  }
  const keys=[...Array.from(groups.keys()).sort(),...[...roles].sort(),...[...phases].sort(),'base']
  for(const group of groups.values()){
    const patterns=new Map()
    group.options=arms.map(base=>{
      const votes=[],hits=[]
      let flips=0
      for(const {p,i,e} of group.menus){
        const pick=elect({base},e)
        assert.ok(pick>=0,'Invalid recorded vote')
        votes.push(pick)
        if(pick===e.choice)continue
        if(paths[p].win)return null
        if(hits.at(-1)?.p!==p)hits.push({p,i,pick})
        flips++
      }
      const key=votes.join(',')
      if(!patterns.has(key))patterns.set(key,{id:String(patterns.size),hits,flips})
      return patterns.get(key)
    })
  }
  const cells=[...groups.values()]
  function trace(candidate){
    const first=paths.map(()=>-1),votes=paths.map(()=>-1)
    let signature='',flips=0
    for(const cell of cells){
      const option=cell.options[elect(candidate,cell)]
      if(!option)return null
      signature+=option.id
      flips+=option.flips
      for(const {p,i,pick} of option.hits)if(first[p]===-1||i<first[p]){
        first[p]=i
        votes[p]=pick
      }
    }
    if(!flips)return null
    const fork=first.join(',')+'/'+votes.join(',')
    return {signature,first,votes,fork,flips}
  }
  return {keys,trace}
}

export function select({program,paths,history,step,origin}){
  assert.ok(Number.isSafeInteger(step)&&step>0&&typeof origin==='string'&&origin.trim(),'Invalid search step')
  assert.ok(Array.isArray(paths)&&paths.length&&Array.isArray(history),'Missing search inputs')
  for(const p of [program,...history])assert.ok(p&&arms.includes(p.base)&&Object.values(p).every(a=>arms.includes(a)),
    'Invalid relay program')
  const {keys,trace}=compile(program,paths)
  const losses=paths.filter(t=>!t.win).length
  if(!losses)return null
  const seen=new Set(),visits=new Map(),branches=new Map()
  for(const old of history){
    const t=trace(old)
    if(!t||seen.has(t.signature))continue
    seen.add(t.signature)
    visits.set(t.fork,(visits.get(t.fork)??0)+1)
  }
  const alternatives=keys.map(key=>{
    const values=key==='base'?['base','shared']:arms.slice()
    if(key!=='base'&&Object.hasOwn(program,key))values.push(null)
    return values.filter(value=>value!==program[key]).map(value=>({key,value}))
  })
  const next={...program}
  let eligible=0,best=null
  function set(key,value){
    if(value==null)delete next[key]
    else next[key]=value
  }
  function offer(a,b){
    const t=trace(next)
    if(!t||seen.has(t.signature))return
    seen.add(t.signature)
    eligible++
    const {first,votes,fork,flips}=t
    let covered=0,delay=0
    for(const [p,i] of first.entries())if(i>=0){
      covered++
      delay+=i/paths[p].events.length
    }
    // Give one draw to each distinct set of first departures. A large
    // cluster of near-identical variants must not buy more lottery tickets.
    if(!branches.has(fork)){
      const u=createHash('sha256').update(JSON.stringify([origin,step,fork])).digest().readUInt32BE(0)/2**32
      const visitsHere=visits.get(fork)??0
      branches.set(fork,(step%3===0 ? .06 : .008)*(u+Math.min(3,visitsHere)))
    }
    const score=delay/covered+branches.get(fork)+(b ? .002 : 0)
    if(best&&(covered<best.covered||covered===best.covered&&
      (score>best.score||score===best.score&&flips>=best.flips)))return
    best={program:{...next},changes:b?[a,b]:[a],covered,first,votes,flips,score}
  }
  // Evaluate single changes first to keep the simplest representative.
  // Do not prune individually unsafe or silent edits: another cell can
  // protect a winner while a broader role or phase changes a loss.
  for(const list of alternatives)for(const a of list){
    set(a.key,a.value)
    offer(a)
    set(a.key,program[a.key])
  }
  for(const [j,list] of alternatives.entries())for(const a of list){
    set(a.key,a.value)
    for(let k=j+1;k<alternatives.length;k++)for(const b of alternatives[k]){
      set(b.key,b.value)
      offer(a,b)
      set(b.key,program[b.key])
    }
    set(a.key,program[a.key])
  }
  if(!best)return null
  for(const [p,path] of paths.entries()){
    const first=path.events.findIndex(e=>elect(best.program,e)!==e.choice)
    assert.equal(first,best.first[p])
    if(path.win)assert.equal(first,-1)
  }
  return {...best,protected:paths.length-losses,losses,eligible,branches:branches.size}
}
