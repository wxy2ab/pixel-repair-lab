import assert from 'node:assert/strict'
import test from 'node:test'
import {arms,elect} from '../scripts/mistvale-evolution-relay-policy.mjs'
import {select} from '../scripts/mistvale-evolution-stable-select.mjs'

const original={base:'base'}
const event=(mode,role,votes={},program=original)=>{
  const ballots=Object.fromEntries(arms.map(name=>[name,votes[name]??0]))
  const e={mode,role,ballots}
  return {...e,choice:elect(program,e)}
}
const path=(win,...events)=>({win,events})
const inputs=(paths,extra={})=>({program:original,history:[original],origin:'synthetic-root',step:1,paths,...extra})
function audit(arg,result){
  assert.ok(result)
  const {paths,history}=arg
  const votes=p=>paths.map(r=>r.events.map(e=>elect(p,e)))
  const newVotes=votes(result.program)
  for(const p of history)assert.notDeepEqual(newVotes,votes(p))
  const first=paths.map(({events,win},p)=>{
    const changes=events.map((e,i)=>e.choice!==newVotes[p][i])
    if(win)assert.ok(!changes.some(Boolean),'All menus on all winners must be protected')
    return changes.indexOf(true)
  })
  assert.deepEqual(result.first,first)
  assert.deepEqual(result.votes,first.map((i,p)=>i<0?-1:newVotes[p][i]))
  assert.ok(result.covered>0)
  assert.equal(result.covered,first.filter(i=>i>=0).length)
  assert.equal(result.protected,paths.filter(p=>p.win).length)
  const reconstructed={...arg.program}
  for(const {key,value} of result.changes){
    if(value===null)delete reconstructed[key]
    else reconstructed[key]=value
  }
  assert.deepEqual(result.program,reconstructed)
}

test('A silent local guard can make an otherwise unsafe role change reach three losses',()=>{
  const axis=mode=>event(mode,'axis',{flank:1})
  const arg=inputs([
    path(true,axis('opening'),event('advantage','town')),
    path(false,axis('line')),path(false,axis('pressure')),
    path(true,event('pressure','strike'),axis('opening')),path(false,axis('advantage'))
  ])
  const saved=structuredClone(arg),result=select(arg)
  audit(arg,result)
  assert.deepEqual(result.program,{base:'base','opening.axis':'base',axis:'flank'})
  assert.deepEqual(result.first,[-1,0,0,-1,0])
  assert.equal(result.covered,3)
  assert.equal(result.changes.length,2)
  assert.deepEqual(arg,saved)
  assert.deepEqual(select(arg),result)
})

test('Even the last menu of an incumbent win is protected and a loss must change',()=>{
  const p=event('line','draft',{shared:3,flank:2})
  const won=path(true,event('line','draft'),event('opening','axis'),p)
  assert.equal(select(inputs([won,path(false,p)])),null)
  assert.equal(select(inputs([won])),null)
  assert.equal(select(inputs([won,path(false)])),null)
  assert.equal(select(inputs([path(false,event('line','growth'))])),null)
  const arg=inputs([path(false,p)])
  audit(arg,select(arg))
})

test('History excludes different programs with the same observed ballot vector',()=>{
  const paths=[path(true,event('opening','axis')),
    path(false,event('pressure','strike',{bastion:1,flank:1,shared:1}))]
  const arg=inputs(paths),result=select(arg)
  audit(arg,result)
  assert.equal(result.eligible,1)
  assert.equal(result.branches,1)
  for(const old of [{base:'shared'},{base:'base',strike:'bastion'},{base:'flank',pressure:'shared'}])
    assert.equal(select({...arg,history:[old,original]}),null)
})

test('Coverage outranks timing and the first departure outranks later menu changes',()=>{
  const axis=v=>event('opening','axis',v)
  const first=axis({flank:1}),late=axis({bastion:2})
  const a=inputs([path(true,axis({})),path(false,first,late),path(false,late)])
  const broad=select(a)
  audit(a,broad)
  assert.deepEqual(broad.first,[-1,1,0])
  const b=inputs([path(true,axis({})),path(false,first,late)])
  const early=select(b)
  audit(b,early)
  assert.deepEqual(early.first,[-1,0])
  const next=select({...b,history:[original,early.program],step:2})
  assert.deepEqual(next.first,[-1,1])
  assert.equal(select({...b,history:[original,early.program,next.program],step:3}),null)
})

test('Tied first choices diversify reproducibly without using outcome metadata',()=>{
  const e=event('line','town',{shared:1,bastion:2,flank:3})
  const paths=[path(true,event('opening','draft')),path(false,e)]
  const choices=new Set()
  for(let step=1;step<=12;step++){
    const arg=inputs(paths,{step}),result=select(arg)
    audit(arg,result)
    choices.add(result.votes[1])
    assert.deepEqual(select({...arg,paths:paths.map(t=>({...t,score:10,losses:3,hash:'unused'}))}),result)
  }
  assert.ok(choices.size>=2)
})

test('Reject inconsistent source choices, invalid programs and missing step identity',()=>{
  const program={base:'shared',axis:'flank','line.axis':'pursuit'}
  const e=event('line','axis',{shared:1,flank:2,pursuit:3},program)
  const arg=inputs([path(true,e),path(false,event('opening','town',{shared:2},program))],
    {program,history:[program]})
  audit(arg,select(arg))
  for(const patch of [{step:0},{step:1.5},{origin:''},{history:[{base:'none'}]},
    {paths:[]},{paths:[path(true,{...e,choice:2})]},{paths:[{win:0,events:[e]}]}]){
    assert.throws(()=>select({...arg,...patch}),assert.AssertionError)
  }
})
