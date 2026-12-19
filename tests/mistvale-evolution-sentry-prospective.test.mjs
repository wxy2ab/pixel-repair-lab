import assert from 'node:assert/strict'
import test from 'node:test'
import {outcomes} from '../scripts/mistvale-evolution-sentry-cost.mjs'
import {firepower} from '../scripts/mistvale-evolution-sentry-strike.mjs'
import {audit} from '../scripts/mistvale-evolution-sentry-league.mjs'
import {kernel,validate} from '../scripts/mistvale-evolution-sentry-export.mjs'
import {frozen} from '../scripts/mistvale-evolution-maneuver-intent-fit.mjs'

test('only a viable hit on a living public target offsets the guard cost',()=>{
  const guard={id:1,x:0,y:0,hp:20,side:0},foe={id:2,x:1,y:0,hp:20,side:1}
  const s={phase:'playing',side:0,units:[guard,foe],fog:true}
  const M={distance:()=>1,explored:()=>true,sight:()=>true,mapOf:()=>({tiles:['..']}),
    stats:()=>({reach:1,attacks:[{}]}),preview:()=>({}),exchangeOdds:()=>({dealt:12,taken:0,loss:0,kill:0})}
  const plan={attack:{target:2},x:{kill:.5}}
  const evaluate=(engine=M,cells=[{hold:true,x:0,y:0}])=>firepower(engine,s,1,plan,cells)
  assert.deepEqual(evaluate(),{available:true,best:6,target:2})
  assert.equal(evaluate({...M,explored:()=>false}).available,false)
  assert.equal(evaluate({...M,sight:()=>false}).available,false)
  assert.equal(evaluate(M,[{hold:true,special:true}]).available,false)
  assert.equal(evaluate({...M,exchangeOdds:()=>({dealt:8,taken:22,kill:0,loss:.5})}).best,0)
  plan.x.kill=1
  assert.equal(evaluate().available,false)
})
test('frozen firing and net benefit filters use separate prices, with rejection keeping original',()=>{
  const winner={hash:'x',win:true},loser={hash:'y',win:false}
  const rows=[{base:winner,joint:loser,links:{scan:'a'},decision:{}},
    {base:loser,joint:winner,links:{scan:'b'},decision:{}}]
  const prices=[{hash:'a',price:{net:true,armed:false}},{hash:'b',price:{net:false,armed:true}}]
  assert.equal(outcomes(rows,prices,'armed').wins,2)
  assert.equal(outcomes(rows,prices,'net').wins,0)
  assert.equal(outcomes(rows,prices,'joint').wins,1)
  assert.throws(()=>outcomes(rows,prices.toReversed(),'armed'))
})
test('the staged-opponent audit repeats complete maps on a flip, order repair and new stratum',()=>{
  const row=(win=true,repairs=0,index=43)=>({players:3,index,repairs,results:{staged:{win:true},beacon:{win}}})
  assert.deepEqual(audit([[row()],[row()],[row(),row(false)],[row(true,1)],[row(true,0,44)]]),[true,false,true,true,true])
})
test('portable guard decisions cannot import offline rankers, rewards or labels',()=>{
  const intent=frozen().model.x
  validate({rule:'armed',intent})
  assert.throws(()=>validate({rule:'armed',intent,wins:2}))
  assert.throws(()=>validate({rule:'net',intent}))
  const js=kernel()
  assert.match(js,/function constrained/)
  assert.doesNotMatch(js,/\b(terminal|traceHash|results|planner|require|import|process|checkpoint|outcomes|fetch)\b/)
})

test('archive counts newly winnable seats once and rejects duplicate batches',async()=>{
  const {combine}=await import('../scripts/mistvale-evolution-sentry-review.mjs')
  const entry={index:10,full:{n:108,base:43,joint:{wins:43},solo:{wins:42},opportunities:44,cover:42},
    cost:{armed:{wins:44},net:{wins:44}},forward:{wins:43},options:{earlier:58,expanded:62,jointOnly:4,soloOnly:0,both:0},
    replies:{joint:{screen:3,attacked:26,replyLoss:147},base:{attacked:37,replyLoss:145}}}
  assert.equal(combine([entry]).guardAttackChange,-11)
  assert.equal(combine([entry]).routes.full,62)
  assert.throws(()=>combine([entry,entry]))
  assert.throws(()=>combine([{...entry,options:{...entry.options,both:1}}]))
})
