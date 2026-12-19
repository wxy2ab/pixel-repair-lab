// No new gameplay, browser, training ledger or output files in tests.
import test from 'node:test'
import assert from 'node:assert/strict'
import {compile,shell,publicPolicy} from '../scripts/mistvale-evolution-inlet-lance-osprey-web.mjs'
import {compare} from '../scripts/mistvale-evolution-inlet-lance-osprey-web-check.mjs'
import {original,sandbox} from '../scripts/mistvale-evolution-inlet-watchtower-web.mjs'
import {digest} from '../scripts/mistvale-evolution-inlet-purse-data.mjs'

const eq=assert.deepEqual
const row=value=>Array(27).fill(value)
const model=()=>({arm:'initiative',net:{n:27,mean:row(0),scale:row(1),w:[row(.1),row(.2),row(.3)]}})

test('projection keeps only live heads and validates every channel',()=>{
  const x=model(),baseline=model()
  x.net.ledger='unwanted'
  x.data={trace:[]}
  const y=publicPolicy(x)
  eq(y,baseline)
  x.net.w[0][2]=NaN
  eq(y,baseline)
  assert.throws(()=>publicPolicy(x))
  for(const change of [t=>t.net.scale[1]=0,t=>t.net.mean.pop(),t=>t.net.w.pop(),t=>t.arm='auto']){
    const m=model();change(m)
    assert.throws(()=>publicPolicy(m))
  }
})

test('the browser shell retains signed Shoal weights and excludes fitting and replays',async()=>{
  const base=original(),policy=model(),{code,sources}=await compile()
  assert.ok(Object.keys(sources).some(t=>t.endsWith('osprey-focus.mjs')))
  assert.ok(!Object.keys(sources).some(t=>/school|scan|ledger/.test(t)))
  assert.doesNotMatch(code,/brier|logistic|risk width|node:|XMLHttpRequest|traceHash/)
  const {js,html}=shell(base,code,policy)
  assert.ok(html.includes(js)&&html.includes('mistvale-lance-osprey" content="'+digest(policy)+'"'))
  assert.doesNotMatch(html,/<script[^>]+src=|globalThis\.MistvaleShoal\./i)
  const host={v1312Turn(){},v1312Model:{}}
  sandbox(js,'MistvaleLanceOsprey').install(host)
  eq([host.v1313Model.version,digest(host.v1313Model.weights.campaign)],['Osprey commander trial',base.m.hash])
  assert.throws(()=>shell({...base,kernel:base.kernel+' '},code,policy))
})

function fixture(){
  const fire=(id,target)=>({kind:'attack',id,target,attack:0})
  const trace=[[1,5,fire(2,3)],[1,5,fire(4,3)],[1,5,{kind:'end'}],[0,6,{kind:'end'}]]
  const orders=[[],[
    {arm:'initiative',stage:'command/osprey',kind:'focus',pool:[2,4],round:5,offset:0,action:trace[0][2]},
    {arm:'initiative',stage:'command/osprey-second',round:5,offset:1,action:trace[1][2]}
  ]]
  const tiles=['....'],openings=['base','line'],result={winner:1,commands:[1,3]}
  const one={orders,openings,data:{trace,hash:'mock',combat:3,terrain:digest(tiles),result}}
  const browser=structuredClone({orders,openings,tiles,trace,combat:3,result,controlled:3})
  return {one,browser}
}
test('whole-table comparisons reject opponent drift and lost follow-up notifications',()=>{
  const {one,browser}=fixture()
  const row=compare(one,browser,1)
  eq([row.commands,row.changes,row.second],[4,1,1])
  for(const mutate of [b=>b.trace[3][2].kind='else',b=>b.orders[1].pop(),
    b=>b.openings[0]='altered',b=>b.result.winner=0,b=>b.controlled=0]){
    const test=structuredClone(browser)
    mutate(test)
    assert.throws(()=>compare(one,test,1))
  }
  browser.orders[1][0].pool=[]
  one.orders[1][0].pool=[]
  assert.throws(()=>compare(one,browser,1))
})
