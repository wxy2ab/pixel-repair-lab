import test from 'node:test'
import assert from 'node:assert/strict'
import {M} from '../scripts/mistvale-ehp-runtime.mjs'
await import('../games/mistvale/q-orders.js')

function expedition(i,extra={}){
  return M.createExpedition({
    seed:510450000+i,race:i%6,size:1+i%2,sides:2+Math.floor(i/2)%2,
    mode:i%3?'war':'city',frontier:i%2?'off':'sanctums',project:i%3?'off':'either',
    townLimits:{actions:1,trade:1},difficulty:2,...extra,
  })
}

test('turn action IDs stay constant across factions, projects, competing rivals and later turns',()=>{
  const seen=new Set()
  assert.deepEqual(M.qPlanNames,['balance','muster','assault','guard','claim','supply','invest','train'])
  for(let i=0;i<12;i++){
    const s=expedition(i)
    for(let turn=0;turn<6&&s.phase==='playing';turn++){
      const plans=M.qPlans(s)
      assert.deepEqual(plans.map(p=>p.name),M.qPlanNames)
      assert.deepEqual(plans[0],M.strategyReplies(M.strategyFork(s,0))[1])
      if(!s.side||turn===1)for(const plan of plans){
        assert.ok(M.frontStyles.includes(plan.style))
        const game=structuredClone(s),orders=[]
        M.strategyTurn(game,plan,orders)
        if(plan.action){
          seen.add(plan.action.op??plan.action.kind)
          assert.deepEqual(orders[0],plan.action)
        }
        assert.ok(game.phase!=='playing'||game.side!==s.side)
        assert.ok(M.valid(game),[i,turn,plan.name].join('/'))
      }
      M.strategyTurn(s,plans[(turn+i)%8])
    }
  }
  for(const op of ['recruit','move','capital','project','build','domain','craft'])assert.ok(seen.has(op),op)
})

test('policy enumeration reads no private rolls, spends nothing and refuses fog or a terminal board',()=>{
  const s=expedition(0),copy=structuredClone(s),expected=M.qPlans(s)
  assert.deepEqual(s,copy)
  assert.deepEqual(M.qPlans({...s,phase:'lost'}),[])
  assert.deepEqual(M.qPlans(expedition(1,{fog:'all'})),[])
  for(const [obj,key] of [[s,'rng'],[s,'seed'],[s.eco,'rng']]){
    Object.defineProperty(obj,key,{get(){throw Error('Read private stream '+key)}})
  }
  assert.deepEqual(M.qPlans(s),expected)
})

test('empty coffers and a spent army still allow a legal turn with no opening expense',()=>{
  const s=expedition(1)
  s.gold[0]=0
  for(const k in M.ecoStock(s))M.ecoStock(s)[k]=0
  for(const u of s.units)if(!u.side)Object.assign(u,{acted:true,mp:0})
  const plans=M.qPlans(s)
  assert.equal(plans.length,8)
  for(const p of plans){
    assert.equal(p.action,undefined)
    const orders=[]
    M.strategyTurn(structuredClone(s),p,orders)
    assert.deepEqual(orders,[{kind:'end'}])
  }
})
