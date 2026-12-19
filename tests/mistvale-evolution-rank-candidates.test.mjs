import test from 'node:test'
import assert from 'node:assert/strict'
import {arms,elect} from '../scripts/mistvale-evolution-relay-policy.mjs'
import {compare,propose} from '../scripts/mistvale-evolution-relay-learn.mjs'
import {select,train} from '../scripts/mistvale-evolution-relay-focus.mjs'
import {slate,voteGroups} from '../scripts/mistvale-evolution-rank-candidates.mjs'

// Synthetic votes cover every phase/role combination and distinguish all
// experts. Nothing here reads a stored plan, trial or training trajectory.
const config={sides:4,size:3,mode:'city',victory:'leaders',fog:'all'}
const roles=['draft','axis','town','growth','strike']
const ballots=Object.fromEntries(arms.map((arm,i)=>[arm,i]))
const events=['opening','line','pressure','advantage'].flatMap(mode=>
  roles.map(role=>({mode,role,ballots})))
function trial(program,k,path=events){
  return {program,hash:'synthetic-'+k,win:false,rounds:12,losses:3,actions:140,alive:true,
    timeout:false,share:.1*k,turns:10-k,attacks:k,exchanges:k%2,
    events:path.map(e=>({...e,choice:elect(program,e)}))}
}
function fixture(){
  const row=[
    trial({base:'shared',axis:'flank'},0),
    trial({base:'base',town:'bastion'},1),
    trial({base:'base','pressure.strike':'flank'},2)
  ]
  const prior={...trial({base:'shared',growth:'pursuit'},3),win:true}
  const model=train([{row,config},{row:[trial({base:'base'},4),prior],config}])
  return {row,model}
}

test('Wide queues retain every eligible move and reproduce the exact focus winner and metadata',()=>{
  const {row,model}=fixture(),before=structuredClone({row,model})
  for(const [step,index] of [[4,0],[4,9],[8,2]]){
    const expected=select(row,model,config,step,index)
    const moves=slate(row,model,config,step,index)
    assert.deepEqual(moves[0],expected)
    assert.deepEqual(moves[0],propose(row,model,config,3*step,index))
    assert.equal(moves.length,expected.generated-expected.skipped)
    assert.ok(moves.length>50)
    const sources=new Set(moves.map(m=>m.source))
    for(const name of ['individual','transfer','isolate','pair','local'])assert.ok(sources.has(name))
    assert.ok(new Set(moves.map(m=>m.parent)).size>1)
    for(const [i,m] of moves.entries()){
      const {program,parent,separation,first,flips}=m
      assert.equal(m.wide,true)
      assert.equal(m.refine,false)
      assert.equal(m.generated,expected.generated)
      assert.equal(m.skipped,expected.skipped)
      assert.ok(Number.isFinite(m.score)&&Number.isFinite(m.learned))
      if(i)assert.ok(moves[i-1].score>=m.score)
      assert.deepEqual(compare(program,row,parent),{separation,first,flips})
    }
    assert.equal(voteGroups(row,moves).length,moves.length)
    assert.deepEqual(slate(row,model,config,step,index),moves)
  }
  assert.deepEqual({row,model},before)
})

test('Equal historical choices are retained; optional grouping preserves rank and object identity',()=>{
  const e={mode:'opening',role:'axis',ballots:{...Object.fromEntries(arms.map(a=>[a,0])),flank:1}}
  const row=[trial({base:'base'},0,[e])],model=train([{config,row}])
  const moves=slate(row,model,config,4,2)
  assert.ok(moves.length>1)
  assert.ok(moves[0].skipped>0)
  const groups=voteGroups(row,moves)
  assert.equal(groups.length,1)
  assert.equal(groups[0].length,moves.length)
  for(const [i,m] of moves.entries())assert.equal(groups[0][i],m)
  // Distinguish the same programs as soon as another observed role differs.
  const extra=trial({base:'shared'},1,[{...e,role:'strike'}])
  const a={program:{base:'flank'}},b={program:{base:'shared',axis:'flank'}}
  const c={program:{base:'flank',draft:'bastion'}}
  assert.deepEqual(voteGroups([...row,extra],[a,b,c]),[[a,c],[b]])
})

test('Exhaustion produces no artificial move, and non-wide or already solved rows are rejected',()=>{
  const {row,model}=fixture()
  const empty=[trial({base:'shared'},1,[])]
  assert.equal(select(empty,model,config,4,1).program,undefined)
  assert.deepEqual(slate(empty,model,config,4,1),[])
  assert.deepEqual(voteGroups(row,[]),[])
  for(const step of [0,1,3,4.5])assert.throws(()=>slate(row,model,config,step,1),/wide step/)
  assert.throws(()=>slate([],model,config,4,0),/unsolved/)
  assert.throws(()=>slate([...row,{...row[0],win:true}],model,config,4,0),/unsolved/)
  assert.throws(()=>slate(row,model,config,4,-1),/task index/)
})
