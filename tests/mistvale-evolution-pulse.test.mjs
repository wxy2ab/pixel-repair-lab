import test from 'node:test'
import assert from 'node:assert/strict'
import {digest} from '../scripts/mistvale-v13-auto-jobs.mjs'
import {activity} from '../scripts/mistvale-evolution-pulse-status.mjs'
import {pairs,chooseParent,summary} from '../scripts/mistvale-evolution-pulse-retry.mjs'

function cohort(){
  const row=(id,win)=>({id,index:win?2:0,first:win?0:-1,
    history:[1,2,3,4].map(generation=>({win,alive:win,timeout:false,share:+win,stream:0,
      hash:id+'-'+generation,link:id+'-'+generation,seat:0,generation,duplicate:generation===2,
      rounds:generation===3?10:20,actions:15,losses:3}))})
  const book={group:'river-9',maps:3,step:4,previous:['9-8'],solved:['9-2'],unresolved:['9-1'],
    attempts:8,novel:6,games:[row('9-1',false),row('9-2',true),{id:'9-8',history:[],first:-1,index:-1}]}
  const proof={key:digest(book),layer:'focus',group:book.group,step:4,ids:book.solved,
    games:[{stage:9,map:2,hash:'9-2-1',link:'9-2-1'},{stage:9,map:2,hash:'9-2-3',link:'9-2-3'}]}
  return {book,proof}
}

test('only the first verified victory breaks a dry spell, improved wins count once',()=>{
  const {book,proof}=cohort(),stats=activity(book,proof)
  assert.equal(stats.won,1)
  assert.equal(stats.remaining,1)
  assert.equal(stats.flat,1)
  assert.equal(stats.firstParent,1)
  assert.equal(stats.lastNovel,2)
  assert.deepEqual(stats.byGeneration,[1,0,0,0])
  assert.equal(stats.dry,3)
  assert.throws(()=>activity(book,{...proof,games:proof.games.slice(1)}),/Missing first win proof/)
  assert.throws(()=>activity(book,{...proof,key:'invalid'}),assert.AssertionError)
})

test('tie breaker promotes a longer-lived parent but cannot displace a real win',()=>{
  const {book}=cohort()
  const results=[5,10,7,9].map(n=>({outAt:[n]}))
  assert.equal(chooseParent(book.games[0],results),1)
  assert.equal(chooseParent(book.games[1],results),2)
  assert.throws(()=>chooseParent({...book.games[0],index:2},results),assert.AssertionError)
})

test('retry cohorts require matched wins and reject a victory or visibility mismatch',()=>{
  const {book}=cohort(),scenario={sides:3,victory:'leaders',fog:'all'}
  assert.deepEqual(pairs(book,[scenario,scenario]),[[0,1]])
  for(const change of [{sides:2},{victory:'eliminate'},{fog:'off'}])
    assert.deepEqual(pairs(book,[scenario,{...scenario,...change}]),[])
})

test('the two timing arms charge lost wins and do not train on unchanged orders',()=>{
  const cases=[{arm:'approach',id:'a',changed:true,public:{},novel:true,label:{change:1}},
    {arm:'approach',id:'b',changed:true,public:{},novel:true,label:{change:-1}},
    {arm:'contact',id:'c',changed:false,public:{},novel:false,label:{change:0}}]
  const r=summary(cases)
  assert.deepEqual(r.approach,{maps:2,labels:2,novel:2,rescued:['a'],lost:['b']})
  assert.deepEqual(r.contact,{maps:1,labels:0,novel:0,rescued:[],lost:[]})
})
