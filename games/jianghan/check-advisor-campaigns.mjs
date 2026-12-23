import assert from 'node:assert/strict'
import {newGame,advance} from './engine.js'
import {rulers} from './realm.js'
import {homeCity,briefing,topics} from './advisor.js'
import {consultation,monthlyAdvice} from './advisor-view.js'
import {tabs} from './scenes.js'

// Let the regular AI play all six seats. Compare every final state with an
// identical run without a council, including the random streams and battle log.
let campaigns=0,months=0,questions=0
const seen=new Set()
for(const scenario of ['standard','frontier','delta'])for(const player of rulers){
  const options={scenario,player,seed:725419+campaigns*7919,lang:campaigns%2?'en':'zh',auto:true,manual:false}
  const s=newGame(options),control=newGame(options)
  while(s.phase==='plan'&&s.month<=120){
    const cid=homeCity(s)?.id
    if(cid&&s.factions[player].alive){
      const label=scenario+' '+player+' '+s.month
      const advice=monthlyAdvice(s,cid,[])
      assert.ok(advice.length>0,label)
      months++
      for(const topic of topics){
        const b=briefing(s,cid,topic)
        assert.ok(b.steps.length&&b.steps.length<=3,label)
        for(const step of b.steps){
          assert.ok(Object.hasOwn(tabs,step.tab)&&s.cities[step.city]?.owner===player,label+' '+step.id)
          if(step.order)assert.equal(step.order.city,step.city,label)
          seen.add(step.tab)
        }
        const html=consultation(s,cid,{topic},[])
        assert.ok(!/undefined|NaN|\[object Object\]/.test(html),label+' '+topic)
        if(s.lang==='en')assert.ok(!/[\u4e00-\u9fff]/.test(html),label+' '+topic+' '+html.match(/[\u4e00-\u9fff]+/)?.[0])
        questions++
      }
    }
    advance(s)
    advance(control)
  }
  assert.equal(s.phase,'over')
  assert.deepEqual(s,control,scenario+' '+player+' changed after advice')
  campaigns++
}
console.log({campaigns,months,questions,destinations:[...seen]})
