import test from 'node:test'
import assert from 'node:assert/strict'
import {newGame,order} from '../games/jianghan/engine.js'
import {draw} from '../games/jianghan/seed.js'
import {openMarket,lockTrades,marketAI} from '../games/jianghan/trade.js'
import {strategy} from '../games/jianghan/politics-diplomacy.js'
import {relation} from '../games/jianghan/politics-shared.js'
import {planFront} from '../games/jianghan/war-ai.js'

test('A military streak can only pre-empt another goal when the current rule set is met',()=>{
  for(const classic of [true,false])for(const [owned,secure] of [[9,4],[10,3],[10,4]]){
    const s=newGame({classic}), f=s.factions.F5
    f.stats={owned,secure}
    strategy(s,f.id)
    assert.equal(f.goal,owned===10&&secure>=(classic?4:3)?'military':'economy')
  }
})

test('Border war sentinels must secure a third base before sending a second column',()=>{
  const s=newGame({scenario:'frontier',auto:true})
  const f=s.factions.F6
  f.stats={owned:2}
  planFront(s)
  assert.ok(f.frontCity)
  assert.equal(f.wingCity,'')
  s.cities.C22.owner=f.id
  f.stats.owned++
  planFront(s)
  assert.ok(f.wingCity&&f.wingCity!==f.frontCity)
  assert.notEqual(f.frontTarget,f.wingTarget)
})

test('Merchants retain both reserve strategies across maps, with no free coins',()=>{
  for(const n of [0,1,2,3]){
    const seed=Array.from({length:80},(_,i)=>i).find(v=>draw(v,15,5)%4===n)
    for(const scenario of ['delta','standard']){
      const s=newGame({scenario,seed}),f=s.factions.F5
      s.tradeHistory.push({buyer:f.id,seller:'F1',value:7600})
      f.cash=46000
      marketAI(s,f.id)
      assert.equal(f.guardBudget,n%2===0?42000:37000)
      assert.equal(f.cash,46000)
    }
  }
})

test('Only discretionary auto-purchases are diverted from delta trade leaders',()=>{
  for(const mode of ['ordinary','warning','ally','manual','emergency','classic','standard']){
    const s=newGame({scenario:mode==='standard'?'standard':'delta',classic:mode==='classic'})
    const deal=relation(s,'F1','F2')
    deal.until.commerce=12
    relation(s,'F1','N02').until.passage=12
    if(mode==='ally')deal.until.alliance=12
    if(mode!=='ordinary')s.factions.F2.alerts=['economy']
    const c=s.cities.C01
    s.cities.C05.iron=180
    if(mode==='emergency')c.iron=1
    openMarket(s)
    if(mode==='manual'){
      assert.equal(order(s,{type:'politics.buy',city:c.id,from:'C05',to:c.id,item:'iron',n:20}),undefined)
    }else c.autoTrade=true
    lockTrades(s)
    assert.equal(s.convoys.some(q=>q.seller==='F2'&&q.item==='iron'&&q.to===c.id),mode!=='warning',mode)
  }
})
