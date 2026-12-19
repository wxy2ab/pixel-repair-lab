import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {Script} from 'node:vm'
import {setPriority,constants} from 'node:os'
import {compile,pack} from '../scripts/mistvale-evolution-inlet-lance-defer-web.mjs'
import {sample} from '../scripts/mistvale-evolution-inlet-lance-defer-web-check.mjs'
import {sha} from '../scripts/mistvale-evolution-inlet-harbor-pair-web.mjs'
import {runtime,release} from '../scripts/mistvale-evolution-inlet-ladder-arena-game.mjs'

setPriority(0,constants.priority.PRIORITY_BELOW_NORMAL)
const eq=assert.deepEqual
test('only limited commander battles use the one-time pincer check',async()=>{
  const {code,sources}=await compile()
  for(const name of ['defer','pincer','bank','contact']){
    const file='inlet-lance-'+name
    eq(sources[file],sha(readFileSync(new URL('../scripts/mistvale-evolution-'+file+'.mjs',import.meta.url))))
  }
  assert.doesNotMatch(code,/468026|468019|\b(?:ticket|trigger|witness|trace|closed|verified)\b/)
  const api=new Script(code+'\n;stancePlayer').runInNewContext({})
  for(const victory of ['leaders','eliminate'])for(const actions of [undefined,0,1,2,3,4]){
    const config={victory,townLimits:actions===undefined?undefined:{actions}}
    const eligible=victory==='leaders'&&!!actions
    eq(api.enabled(config),eligible)
    if(eligible)continue
    let built=0
    const identity={},base=()=>{built++;return v=>({v,identity})}
    const turn=api.wrap(base)()
    for(const round of [1,20,25,45,46]){
      const v={round,config}
      assert.equal(turn(v).v,v)
      assert.equal(turn(v).identity,identity)
    }
    eq(built,1)
  }
})
test('the standalone page and the pinned Shoal weight digest reproduce byte for byte',async()=>{
  const {manifest:m}=await pack(true)
  eq([m.rule,m.controller,m.base,m.promotion],['leaders/limited','defer',release,false])
})
test('the SEARCH design case restores the full Shoal game and the other seat keeps the volley',()=>{
  const rt=runtime()
  try{
    const a=sample(rt,26,0)
    eq([a.deferred,a.signal.round,a.row.volley.win,a.row.y.win,a.row.off],[true,25,false,true,null])
    assert.notEqual(a.link,a.volleyLink)
    eq(a.row.b,a.row.y)
    const b=sample(rt,19,2)
    eq([b.deferred,b.signal.round,b.row.b.win,b.row.y.win],[false,20,false,true])
    eq(b.link,b.volleyLink)
    eq(b.row.volley,b.row.y)
    eq(b.events.filter(e=>e.why==='fire').length,10)
  }finally{rt.close()}
})
