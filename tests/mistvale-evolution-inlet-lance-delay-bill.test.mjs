import test from 'node:test'
import assert from 'node:assert/strict'
import {project} from '../scripts/mistvale-evolution-inlet-lance-delay-bill.mjs'
const book={build:{wood:2,stone:2},upgrade:{wood:4,metal:2},discount:2,prices:[{gold:13,wood:2,metal:1}]}
function shop(other){
  const t={shop_limit_actions:1,shop_limit_build:0,shop_built_hall:0,shop_slots:1,shop_cheap:11,shop_gold:13}
  for(const k of ['wood','stone','metal','gem','crystal']){
    t['shop_stock_'+k]=8;t['shop_buy_'+k]=2
  }
  return {...t,...other}
}
test('one action can build the hall, hiring uses separate resources and no second construction',()=>{
  const x=project(shop(),book)
  assert.equal(x.ready,1)
  assert.equal(x.direct,1)
  assert.equal(x.withReserve,0)
  assert.equal(x.afterLine,0)
  assert.equal(project(shop({shop_gold:22}),book).withReserve,1)
  assert.equal(project(shop({shop_gold:24}),book).afterLine,1)
})
test('spending wood on a hall changes who can be hired, and a vacancy is checked separately',()=>{
  const x=project(shop({shop_stock_wood:3}),book)
  assert.equal(x.direct,0)
  assert.equal(x.gap,2)
  assert.equal(project(shop({shop_built_hall:1,shop_stock_wood:3}),book).direct,1)
  const y=project(shop({shop_slots:0}),book)
  assert.deepEqual([y.direct,y.ready,y.blocked],[1,0,1])
})
test('upgrading may cover a gold shortage but must pay for both buildings and respect the build quota',()=>{
  const x={shop_limit_actions:2,shop_gold:11}
  assert.equal(project(shop(x),book).upgradeOnly,1)
  assert.equal(project(shop({...x,shop_stock_wood:7}),book).upgradeOnly,0)
  assert.equal(project(shop({...x,shop_limit_build:1}),book).upgradeOnly,0)
  assert.equal(project(shop({...x,shop_limit_actions:1}),book).upgradeOnly,0)
})
