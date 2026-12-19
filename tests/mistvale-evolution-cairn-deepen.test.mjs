import test from 'node:test'
import assert from 'node:assert/strict'
import {suggest} from '../scripts/mistvale-evolution-cairn-deepen.mjs'
import {styles} from '../scripts/mistvale-evolution-delta-mutate.mjs'
import {describe} from '../scripts/mistvale-evolution-cairn-price.mjs'

const make=(q,hash,kills=1)=>({q,result:{hash,win:false,losses:2},duplicate:null,
  report:{own:[{hp:50,left:kills?0:4}],incoming:[{round:8}],kills,hit:6,alive:8,won:false,timeout:false}})
const episode=styles.map(arm=>make({arm},arm))
const earlier=Array.from({length:8},(_,i)=>make({arm:styles[i%6],start:i%4+1,
  first:'horn',next:'aim',delay:2},'prior'+i))
const library=[{arm:'pair',start:1,first:'plate',next:'medic',delay:2}]

test('handoff proposal uses only prior actions, with a reproducible prefix when the budget grows',()=>{
  const trial=max=>{
    const paid=[]
    for(let j=0;j<max;j++){
      const {proposal:p,mode}=suggest(episode,earlier,paid,library)
      assert.equal(mode,'hold')
      assert.ok(p.start>=4&&p.start<=13)
      assert.deepEqual(Object.keys(p).sort(),['guard','q','start','strike'])
      const row=make(p.q,'new'+j)
      paid.push({...row,proposal:p})
    }
    return paid.map(t=>t.proposal)
  }
  const attempts=trial(64)
  assert.equal(new Set(attempts.map(t=>JSON.stringify(t))).size,64)
  assert.deepEqual(trial(8),attempts.slice(0,8))
  assert.equal(attempts[0].start,7)
  assert.ok(attempts.some(t=>t.q.first==='plate'))
  assert.ok(attempts.some(t=>t.strike)&&attempts.some(t=>!t.strike))
})
test('distinguish failure to finish, a missed encounter and a duplicate trajectory',()=>{
  const direct=episode.map(t=>make(t.q,t.result.hash,0))
  const a=suggest(direct,[],[],library)
  assert.equal(a.mode,'finish')
  const previous={...direct[0],proposal:a.proposal,duplicate:'delta/spear'}
  assert.equal(suggest(direct,[],[previous],library).repeat,true)
  const noTarget=direct.map(t=>({...t,report:{...t.report,own:[],hit:null,incoming:[]}}))
  assert.equal(suggest(noTarget,[],[],library).mode,'reach')
})
test('the reserve comparison counts wins per arm but unique rescues and paths per seat',()=>{
  const a={hash:'first',win:true,timeout:false},b={hash:'other',win:false,timeout:true}
  const result=describe([{none:a,small:a,full:b},{none:b,small:b,full:a}])
  assert.deepEqual(result.wins,[1,1,1])
  assert.deepEqual(result.solo,[0,0,1])
  assert.equal(result.distinct,4)
  assert.equal(result.gained,1)
  assert.equal(result.lost,1)
})
