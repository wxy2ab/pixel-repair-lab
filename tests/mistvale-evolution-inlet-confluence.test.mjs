import {test} from 'node:test'
import assert from 'node:assert/strict'
import {feedback,query,next,evaluate} from '../scripts/mistvale-evolution-inlet-tandem-learn.mjs'
import {path} from '../scripts/mistvale-evolution-inlet-grid-player.mjs'

const g='eliminate/limited/4',x={city:1,rich:2}
const good={win:true,timeout:false,losses:2,rounds:15}
const bad={...good,win:false,losses:8}
const seed={group:g,played:'base',parent:'base',tried:['line','caravan'],rule:'fixed',windows:{invest:{x}},
  results:{base:bad,line:bad,caravan:good},outcomes:{fixed:true,trained:false,wide:true,learned:true},
  film:{base:{fallen:9},line:{fallen:9},caravan:{fallen:0}}}
const before=[184,185,186].map(index=>({...seed,index,i:index*36}))
const groups={[g]:{invest:[],enlist:[]}}
test('an actual rescue can become a future proposal only after multi-batch paired checks',()=>{
  const a=feedback(before,187,groups)
  assert.equal(a.audit[g].chosen,'caravan')
  assert.equal(path(a.player,g,seed.windows),'caravan')
  assert.equal(feedback(before.slice(0,2),187,groups).audit[g].chosen,null)
  assert.equal(feedback(before.map(t=>({...t,tried:['line']})),187,groups).audit[g].chosen,null)
  assert.throws(()=>feedback(before,186,groups))
  assert.deepEqual(groups[g].invest,[])
})
test('a proposal losing previously won seats is tested on the full history',()=>{
  const harmful=before.map(t=>({...t,i:t.i+1,results:{base:good,caravan:bad,line:bad}}))
  assert.equal(feedback([...before,...harmful],187,groups).audit[g].chosen,null)
})
test('two experiments access only the known game then the first try before selecting the second',()=>{
  const model=next([],184),calls=[]
  const game={group:g,active:'base',gate:null,index:184,x}
  const plan=query(model,game,a=>{calls.push(a);return {...bad,hash:a}})
  assert.deepEqual(calls,['base',plan.first])
  assert.equal(plan.first,'guild')
  assert.equal(plan.choices.trained,'line')
  assert.equal(plan.choices.fixed,'caravan')
  assert.equal(plan.rule,'fixed')
})
test('realized coverage and archived reference victories stay separate from newly rescued games',()=>{
  const model=next([],184)
  const t={...seed,index:184,gate:null,former:'base',results:{...seed.results,guild:bad},
    links:{base:'0',guild:'1',caravan:'2'}}
  const y=evaluate(model,t)
  assert.ok(!y.kept&&y.newWin&&y.gains&&y.solved)
  const z=evaluate(model,{...t,results:{...t.results,base:good}})
  assert.ok(z.kept&&z.solved&&!z.newWin&&!z.gains)
})
