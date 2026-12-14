import test from 'node:test'
import assert from 'node:assert/strict'
import {M} from '../scripts/mistvale-ehp-runtime.mjs'
for(const name of ['q-orders','q-state','q-policy','q-driver'])await import('../games/mistvale/'+name+'.js')

function game(extra={}){
  return M.createExpedition({
    seed:510450000,race:0,size:1,sides:2,mode:'city',frontier:'sanctums',
    project:'either',townLimits:{actions:1,trade:1},difficulty:2,...extra,
  })
}

// One hidden unit and a single positive output bias force an available
// plan through the real policy, including its duplicate-action mask.
function prefer(s,index){
  const n=M.qObserve(s).x.length
  const w=Array(n+1+2*(1+M.qPlanNames.length)).fill(0)
  w[n+1+2*(1+index)+1]=1
  return {n,h:1,w}
}

function compareTurn(s,model){
  const expected=structuredClone(s),orders=[]
  const turn=M.qTurn(s,model)
  assert.deepEqual(s,expected)
  assert.equal(turn.q,turn.values[turn.index])
  assert.equal(turn.plan.name,M.qPlanNames[turn.index])
  M.strategyTurn(expected,turn.plan,orders)
  for(const order of orders){
    const command=turn.next()
    assert.deepEqual(command,order)
    assert.ok(M.act(s,command))
  }
  assert.equal(turn.next(),null)
  assert.deepEqual(s,expected)
  assert.ok(M.valid(s))
  return {turn,orders}
}

test('single-step blue decisions match complete training turns in city and three-army war',()=>{
  const seen=new Set()
  for(const s of [game(),game({mode:'war',project:'off',sides:3,size:2,race:3})]){
    for(const [i] of M.qPlanNames.entries()){
      const {turn}=compareTurn(structuredClone(s),prefer(s,i))
      seen.add(turn.plan.name)
    }
  }
  assert.deepEqual(seen,new Set(M.qPlanNames))
})

test('default policy finishes a forge, crafts and equips on the next turn, and retires stale drivers',t=>{
  const s=game(),saved=M.qModel
  t.after(()=>{if(saved===undefined)delete M.qModel;else M.qModel=saved})
  M.qModel=prefer(s,M.qPlanNames.indexOf('supply'))
  const first=compareTurn(s)
  assert.equal(first.orders[0].type,'forge')
  assert.equal(M.qTurn(s),null)
  M.strategyTurn(s,M.strategyReplies(s)[1])
  assert.equal(s.side,0)
  assert.equal(first.turn.next(),null)
  const {orders}=compareTurn(s)
  assert.equal(orders[0].op,'craft')
  assert.equal(orders[1].kind,'equip')
  assert.equal(orders[1].item,orders[0].type)
})

test('a supply order reacts to the live inventory if the new item has already been equipped',()=>{
  const s=game(),index=M.qPlanNames.indexOf('supply')
  M.strategyTurn(s,M.qPlans(s)[index])
  M.strategyTurn(s,M.strategyReplies(s)[1])
  const turn=M.qTurn(s,prefer(s,index)),craft=turn.next()
  assert.equal(craft.op,'craft')
  assert.ok(M.act(s,craft))
  assert.ok(M.act(s,M.strategySupplyOrder(s,craft.type)))
  assert.equal(M.strategySupplyOrder(s,craft.type),undefined)
  const command=turn.next()
  assert.deepEqual(command,M.frontAction(s,turn.plan.style))
  assert.ok(M.act(s,command))
})

test('unsupported, finished and model-free boards decline experimental control',()=>{
  const s=game(),model=prefer(s,0)
  assert.equal(M.qTurn(s,null),null)
  assert.equal(M.qTurn(game({fog:'all'}),model),null)
  const turn=M.qTurn(s,model)
  s.phase='lost'
  assert.equal(turn.next(),null)
  assert.equal(M.qTurn(s,model),null)
})
