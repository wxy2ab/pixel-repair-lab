import assert from 'node:assert/strict'
import test from 'node:test'
import {branch} from '../scripts/mistvale-evolution-branch-select.mjs'
import {slate} from '../scripts/mistvale-evolution-rank-candidates.mjs'
import {train} from '../scripts/mistvale-evolution-relay-focus.mjs'
import {compare,best} from '../scripts/mistvale-evolution-relay-learn.mjs'
import {arms,elect} from '../scripts/mistvale-evolution-relay-policy.mjs'

const config={sides:3,size:4,mode:'city',fog:'all',victory:'leaders'}
const natural={base:'base'}
const phases=['opening','line','advantage']
const menu=(mode,style={flank:1},role='axis')=>({mode,role,
  ballots:Object.fromEntries(arms.map(a=>[a,style[a]??0]))})
const path=phases.map(p=>menu(p))
function trial(program,i,events=path,win=false){
  return {program,hash:'path-'+i,win,share:i*.1,turns:12,attacks:i,exchanges:0,alive:true,
    timeout:false,rounds:22-i,losses:2,actions:127,
    events:events.map(e=>({...e,choice:elect(program,e)}))}
}
const fit=row=>train([{config,row}])
const choose=(row,step=1)=>branch(row,fit(row),config,step,7,'seed')
const choices=(p,path)=>path.map(e=>elect(p,e))

test('wide branching replays against the best path, preserves original within-group rank and is deterministic',()=>{
  const row=[trial({...natural,'opening.axis':'flank'},1),trial(natural,2)]
  const model=fit(row),before=structuredClone({row,model})
  const seen=new Set()
  let exploratory=false
  for(let step=1;step<=8;step++){
    const r=branch(row,model,config,step,7,'seed')
    assert.deepEqual(r,branch(row,model,config,step,7,'seed'))
    assert.equal(r.source,'branch')
    assert.equal(r.parent,best(row))
    assert.equal(r.previous,0)
    assert.equal(r.choice,1)
    assert.equal(r.visits,0)
    assert.equal(r.groups,3)
    assert.equal(r.eligible,2)
    assert.notEqual(r.first,0)
    seen.add(r.first)
    const moves=slate(row,model,config,step*4,7)
    assert.equal(r.queue,moves.length)
    assert.deepEqual(r.program,moves[r.rank].program)
    assert.equal(r.proposalParent,moves[r.rank].parent)
    const matching=moves.filter(m=>choices(m.program,path).indexOf(1)===r.first)
    assert.equal(r.options,matching.length)
    assert.equal(r.ranked,step%2===1)
    if(r.ranked)assert.deepEqual(r.program,matching[0].program)
    else if(matching[0]!==moves[r.rank])exploratory=true
    assert.deepEqual(compare(r.program,row,r.parent),{first:r.first,flips:r.flips,separation:r.separation})
  }
  assert.deepEqual(seen,new Set([1,2]))
  assert.ok(exploratory)
  assert.deepEqual({row,model},before)
})

test('a tried fork counts once even if the old trajectory also disagrees at many later positions',()=>{
  const row=[trial(natural,6),trial({base:'flank'},1)]
  const first=choose(row)
  assert.ok([1,2].includes(first.first))
  row.push(trial(first.program,2))
  const next=choose(row,2)
  assert.equal(next.eligible,1)
  assert.equal(next.visits,0)
  assert.equal(next.first,3-first.first)
  row.push(trial(next.program,3))
  const revisit=choose(row,3)
  assert.ok(revisit.visits>0)
  for(const old of row)assert.notDeepEqual(choices(revisit.program,old.events),old.events.map(e=>e.choice))
})

test('distinct new choices at the same position stay separate, and equivalent terminal paths are exhausted',()=>{
  const one=[menu('line',{flank:1,pursuit:2,bastion:1})]
  const row=[trial(natural,5,one)]
  const model=fit(row),seen=new Set()
  for(let i=0;i<12;i++){
    const r=branch(row,model,config,1,7,'origin-'+i)
    assert.equal(r.groups,2)
    assert.equal(r.first,0)
    seen.add(r.choice)
  }
  assert.deepEqual(seen,new Set([1,2]))
  row.push(trial({base:'flank'},2,one))
  const last=choose(row)
  assert.equal(last.choice,2)
  row.push(trial(last.program,1,one))
  assert.equal(choose(row,2),null)
  assert.equal(choose([trial(natural,0,[])]),null)
  assert.equal(choose([trial(natural,0,[menu('opening',{})])]),null)
})

test('after a win prefer a single late change, then move earlier when that whole path is known',()=>{
  const row=[trial({base:'flank'},2,path,true),trial(natural,3,path,true),trial({...natural,'opening.axis':'flank'},6)]
  const r=choose(row)
  assert.equal(r.source,'refine')
  assert.equal(r.parent,1)
  assert.equal(r.flips,1)
  assert.equal(r.first,2)
  assert.equal(r.choice,1)
  assert.deepEqual(choices(r.program,path),[0,0,1])
  row.push(trial(r.program,1))
  const next=choose(row,2)
  assert.equal(next.parent,1)
  assert.equal(next.flips,1)
  assert.deepEqual(choices(next.program,path),[0,1,0])
  assert.equal(choose([trial(natural,1,[menu('line',{})],true)]),null)
})

test('invalid inputs are rejected before sampling',()=>{
  const row=[trial(natural,0)]
  assert.throws(()=>branch([],{},config,1,0,'x'),/nonempty/)
  for(const step of [0,-1,1.25,Number.MAX_SAFE_INTEGER])
    assert.throws(()=>branch(row,{},config,step,0,'x'),/step/)
  assert.throws(()=>branch(row,{},config,1,-1,'x'),/index/)
  assert.throws(()=>branch(row,{},config,1,0),/origin/)
})
