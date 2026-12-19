import {test} from 'node:test'
import assert from 'node:assert/strict'
import {reference} from '../scripts/mistvale-evolution-cairn-port-public.mjs'

test('the public replay compares only current voting and order events',()=>{
  const action={kind:'move',id:17,x:8,y:9,z:0},vote={stage:'shelter',hit:.29,dead:.04}
  const entry={action,stage:'command/shelter',round:11,why:'screen',offset:1}
  const game={
    data:{trace:[[1,10,{kind:'end'}],[0,11,action],[0,11,{kind:'end'}]]},
    orders:[[entry,{...entry,offset:2,why:'reserve'}],[]],
    observations:[{offset:1,value:vote},{offset:2,value:{...vote,hit:.18}}]
  }
  const copy=structuredClone(game)
  assert.deepEqual(reference(game,0,1),{action,votes:[vote],
    changes:[{action,stage:'shelter',round:11,why:'screen'}]})
  assert.deepEqual(reference(game,1,0),{action:{kind:'end'},votes:[],changes:[]})
  assert.deepEqual(game,copy)
  assert.throws(()=>reference(game,1,1))
  game.orders[0][0].stage='shelter'
  assert.throws(()=>reference(game,0,1))
})
