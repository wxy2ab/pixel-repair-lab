import test from 'node:test'
import assert from 'node:assert/strict'
import {planNext,summarize,analysis} from '../scripts/mistvale-evolution-harbor-second.mjs'
import {analyze} from '../scripts/mistvale-evolution-harbor-replicate.mjs'
import {direction,plans} from '../scripts/mistvale-evolution-harbor-evade.mjs'
import {families,additional,merge} from '../scripts/mistvale-evolution-harbor-family.mjs'

const sample={index:52,players:2,fog:true,won:false,signal:'overrun'}
const first={family:'saving',arm:'cross',signal:'unfinished'}
function outcome(win,hash,rounds=10,losses=2){
  return {win,hash,rounds,losses,actions:100,timeout:false}
}
test('Both remaining implementations must play even if the first try won. The two-try budget is independent.',()=>{
  const second=planNext([],sample,first)
  assert.deepEqual(second.within,['salvo','reserve'])
  assert.ok(!families.saving.includes(second.switch))
  const data=(seat,hit)=>summarize({i:5,seat,players:2,first,second,results:{
    base:outcome(false,'initial'),cross:outcome(hit,'c'),salvo:outcome(false,'s'),
    reserve:outcome(true,'r'),[second.switch]:outcome(false,'a')}})
  const result=analysis([data(0,false),data(1,true)])
  assert.equal(result.all.three,2)
  assert.equal(result.all.first,1)
  assert.equal(result.all.attempts,3)
  assert.equal(result.all.modes.stay.actions,300)
  assert.equal(result.all.modes.stay.improved,1)
  assert.equal(result.all.modes.learned.improved,1)
  assert.throws(()=>planNext([sample],sample,first))
})
test('Offline reach across multiple paths stays separate from a locked deployment win',()=>{
  const t=seat=>({index:15,i:8,seat,players:2,results:{
    base:outcome(seat===0,'old'),rampart:outcome(seat===1,'r'),grove:outcome(false,'g'),
    pickets:outcome(seat===0,'p'),chosen:outcome(false,'g')}})
  const a=analyze([t(0),t(1)])
  assert.equal(a.all.union,2)
  assert.equal(a.all.wins.chosen,0)
  assert.equal(a.all.rescued,1)
  assert.deepEqual(a.all.freq,[0,2,0,0])
  assert.throws(()=>analyze([t(1)]))
})
test('A foreign combat stream or incomplete arm list cannot enter the joined comparison',()=>{
  const r={index:44,i:1,seat:0,combat:25,links:{},results:{},contact:{},repairs:{}}
  const parts=additional.map(name=>({...r,name,link:name,score:{},repairs:0}))
  assert.equal(Object.keys(merge([r],parts)[0].results).length,7)
  parts[0].combat=26
  assert.throws(()=>merge([r],parts))
  assert.throws(()=>merge([r],parts.slice(1)))
})
test('Early leader transfers vary both bearing and time. Equal threats do not break the bearing.',()=>{
  const u={x:4,y:6}
  assert.equal(new Set(Object.values(plans).map(t=>t.axis+'/'+t.start)).size,9)
  assert.deepEqual(direction(u,[]),{x:0,y:0})
  assert.deepEqual(direction(u,[{x:8,y:6},{x:0,y:6}]),{x:0,y:0})
  assert.equal(direction(u,[{x:3,y:6},{x:10,y:6}]).x,-1)
})
