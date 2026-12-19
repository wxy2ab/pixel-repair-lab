import test from 'node:test'
import assert from 'node:assert/strict'
import {pick,vector,width} from '../scripts/mistvale-evolution-inlet-splice-student.mjs'
import {sample,fit,choose} from '../scripts/mistvale-evolution-inlet-splice-learn.mjs'
import {select,record} from '../scripts/mistvale-evolution-inlet-splice-forward.mjs'
const c={sides:3,mode:'war',fog:'off',victory:'leaders'}
const target={lord:0,hero:0,commander:0,ranged:1,healer:0,hp:20,first:0,kill:0,loss:0,threat:12,
  pressure:0,dealt:20,taken:6,enemyRevive:0,revive:0,protect:20,trade:21,ownLord:0}
const e={round:9,role:'armor',hp:32,index:0,offset:30,picks:{trade:1,protect:1},
  options:[{...target,target:1},{...target,target:2,kill:.8}]}
const b={win:false,rounds:8,losses:2},y={win:true,rounds:10,losses:5}
const t={offset:30,k:'trade'},r={events:[e],b}
test('a rescue and the reverse loss have opposite signs for the player',()=>{
  const a=sample(c,r,t,y),z=sample(c,{...r,b:y},t,b)
  assert.equal(a.target,1);assert.equal(z.target,-1)
  assert.equal(pick(fit([{c,r,samples:[a]}]),c,e),'trade')
  assert.equal(pick(fit([{c,r,samples:[z]}]),c,e),null)
})
test('public features ignore scenario identity, future actions and combat stream',()=>{
  const hidden={...e,offset:880,options:e.options.map(x=>({...x,target:x.target+500})),
    get winner(){throw Error('future')},get trace(){throw Error('future')}}
  const mask={...c,get seed(){throw Error('seed')}}
  const v=vector(mask,hidden,'trade')
  assert.deepEqual(v,vector(c,e,'trade'))
  assert.equal(v.length,width)
  const model=fit([{c,r,samples:[sample(c,r,t,y)]}])
  assert.deepEqual(Object.keys(model).sort(),['margin','weights'])
  assert.equal(pick(model,mask,hidden),pick(model,c,e))
})
test('earlier proposals cannot be skipped using future outcome data',()=>{
  const seen={events:[{...e,offset:10},e],get b(){throw Error('terminal')},get trials(){throw Error('archive')}}
  const win=fit([{c,r,samples:[sample(c,r,t,y)]}]),cold=fit([])
  assert.deepEqual(choose(win,c,seen.events),{k:'trade',offset:10})
  assert.deepEqual(select({prior:cold,fixed:win,rolling:cold},c,seen),
    {prior:null,fixed:{k:'trade',offset:10},rolling:null})
})
test('a fixed and a rolling student sharing an action count as a single new physical branch',()=>{
  const tally={}
  record(tally,'all',[{b,prior:{y:b,link:'base'},fixed:{y,link:'new'},rolling:{y,link:'new'},extra:[{}]}])
  assert.deepEqual(tally.all,{maps:1,seats:1,base:0,prior:0,fixed:1,rolling:1,different:1,saved:1,lost:0,created:1})
})
