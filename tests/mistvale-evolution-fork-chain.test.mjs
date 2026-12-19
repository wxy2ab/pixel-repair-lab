import test from 'node:test'
import assert from 'node:assert/strict'
import {M} from '../scripts/mistvale-v13-auto-search.mjs'
import {open,play} from '../scripts/mistvale-v138-ffa.mjs'
import {digest} from '../scripts/mistvale-v13-auto-jobs.mjs'
import {traceHash} from '../scripts/mistvale-evolution-rescue.mjs'
import {rollout,validate} from '../scripts/mistvale-evolution-fork-play.mjs'
import {hero} from '../scripts/mistvale-evolution-fork-hero.mjs'
import {continueFrom} from '../scripts/mistvale-evolution-fork-chain.mjs'

const config={seed:135,races:[2,0],size:3,mode:'war',fog:'all',limit:2}
const seat=1
const pass=()=>({next:()=>({kind:'end'})})
const hall={kind:'economy',op:'build',type:'hall'}
// The two-turn arena runs the real movement, shop, economy and timeout.
// Local pass policies make driver state and restarts observable.
function fixture(rival='previous'){
  const pool={champion:{name:'champion'},previous:{name:'previous'}}
  const calls=[]
  function policy(v,{memory,weights}){
    assert.equal(v.config.seed,0)
    assert.equal(v.rng,undefined)
    assert.equal(weights.name,v.seat===seat?'champion':rival)
    memory.owner??=v.seat
    assert.equal(memory.owner,v.seat)
    memory.count=(memory.count??0)+1
    calls.push([v.seat,v.round,memory.count])
    return pass()
  }
  const engine=Object.freeze({...M,v1313Turn:policy,v1312Turn:policy,v1312Model:{weights:{name:'v1312'}}})
  const game=open(config)
  try{
    const combat=game.s.rng>>>0
    const terrain=digest(M.mapOf(game.view()).tiles),trace=[]
    const result=play(game,config.races.map(()=>pass),undefined,(v,k,a)=>trace.push([k,v.round,a]))
    const base={combat,terrain,trace,hash:traceHash(trace),result}
    const proof={row:{config,seat,rival,terrain},pool}
    return {engine,calls,record:{proof,base}}
  }finally{game.dispose()}
}

function at(base,offset,orders,arm='replace'){
  const game=open(config)
  try{
    for(const [,,a] of base.trace.slice(0,offset))game.act(a)
    const view=game.view()
    const [actor,round,original]=base.trace[offset]
    assert.equal(actor,seat)
    assert.equal(view.seat,seat)
    const options={[arm]:orders(view)}
    const context={gold:view.gold[0]}
    return {arm,point:{offset,round,original,context,options}}
  }finally{game.dispose()}
}
const recruit=v=>({kind:'recruit',type:'archer',...M.recruitCells(v)[0]})
const pair=base=>at(base,1,v=>[hall,recruit(v)],'duo')

test('Empty chain reproduces the full control, including the other physical seat and its own memory',()=>{
  for(const rival of ['previous','v1312']){
    const {engine,record,calls}=fixture(rival)
    assert.deepEqual(continueFrom(engine,record,[]),{...record.base,issued:0})
    assert.deepEqual(calls,[[0,1,1],[1,1,1],[0,2,2],[1,2,2]])
    const changed=structuredClone(record)
    changed.base.result.losses[0]++
    assert.throws(()=>continueFrom(engine,changed,[]),/Control result/)
  }
})

test('One edit matches rollout byte for byte, including a newly blocked second order',()=>{
  const {engine,record}=fixture()
  for(const edit of [pair(record.base),at(record.base,1,()=>[hall,{kind:'move',id:-1,x:0,y:0,z:0}])]){
    const {point,arm}=edit
    const expected=rollout(engine,record,point,arm)
    const data=continueFrom(engine,record,[edit])
    assert.equal(digest(data),digest(expected))
    assert.equal(data.issued,arm==='duo'?2:1)
    assert.equal(validate(record.base,seat,point,arm,data).complete,arm==='duo')
  }
})

test('Replace a pending second order with a real hero, then edit a later turn of the resulting parent',()=>{
  const {engine,record,calls}=fixture(),{proof}=record
  const first=pair(record.base)
  const parent=rollout(engine,record,first.point,first.arm)
  const second=at(parent,2,v=>[hero(engine,v,parent.trace[2][2]).action],'hero')
  const before=structuredClone({parent,first,second})
  calls.length=0
  const child=continueFrom(engine,{proof,base:parent},[first,second])
  assert.deepEqual({parent,first,second},before)
  assert.deepEqual(child.trace.slice(0,2),parent.trace.slice(0,2))
  assert.equal(child.trace[2][2].kind,'hireHero')
  assert.equal(child.trace[3][2].kind,'end')
  assert.equal(child.issued,1)
  assert.deepEqual(calls,[[0,1,1],[1,1,1],[1,1,2],[0,2,2],[1,2,3]])
  const third=at(child,child.trace.length-1,v=>[recruit(v)])
  const chain=JSON.parse(JSON.stringify([first,second,third]))
  const data=continueFrom(engine,{proof,base:child},chain)
  assert.deepEqual(data.trace.slice(0,third.point.offset),child.trace.slice(0,third.point.offset))
  assert.equal(data.trace.at(-2)[2].kind,'recruit')
  assert.equal(data.issued,1)
  assert.ok(validate(child,seat,third.point,third.arm,data).complete)
  assert.deepEqual(continueFrom(engine,{proof,base:child},chain),data)
})

test('Reject wrong parents, missing edits, order inversions, stale original decisions and treasury changes',()=>{
  const {engine,record}=fixture(),first=pair(record.base)
  const base=continueFrom(engine,record,[first])
  const second=at(base,3,()=>[{kind:'end'}])
  const replay=(...edits)=>continueFrom(engine,{...record,base},edits)
  assert.throws(()=>replay(first,first,second),/strictly increasing/)
  assert.throws(()=>replay(first,{...second,arm:'unknown'}),/nonempty arm/)
  assert.throws(()=>replay(second),/Parent prefix/)
  assert.throws(()=>continueFrom(engine,record,[first,second]),/does not belong/)
  const stale=structuredClone(first)
  stale.point.original={kind:'recruit'}
  assert.throws(()=>replay(stale,second),/Original decision/)
  const poor=structuredClone(second)
  poor.point.context.gold++
  assert.throws(()=>replay(first,poor),/treasury/)
  base.trace[0][2].kind='broken'
  assert.throws(()=>replay(first,second))
})
