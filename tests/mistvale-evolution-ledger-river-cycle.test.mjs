import test from 'node:test'
import assert from 'node:assert/strict'
import {menu,token,variant,assemble} from '../scripts/mistvale-evolution-ledger-river-policy.mjs'
import {attach} from '../scripts/mistvale-evolution-ledger-river-source.mjs'
import {queue,label} from '../scripts/mistvale-evolution-ledger-river-play.mjs'
import {draws,estimate,fit,feedback,warm} from '../scripts/mistvale-evolution-ledger-river-learn.mjs'
import {independent} from '../scripts/mistvale-evolution-ledger-river-cycle.mjs'
import {auditPath} from '../scripts/mistvale-evolution-ledger-river-gap.mjs'
import {bound,decision} from '../scripts/mistvale-evolution-ledger-river-follow.mjs'

function menus(sides=2,from='levy'){
  return [6,7].map(round=>({round,prefix:'p'+round,offset:round*10,
    options:[from,'battery','march'].map(name=>({name,x:{['choice_'+name]:1,sides,round,hall:0}}))}))
}
const outcome=(win,hash)=>({win,timeout:false,hash,score:win?1:-1})
function root(i,won=false){
  return {id:String(i),stage:36,sides:2,seed:i+1,terrain:'t'+i,events:menu(menus()),
    labels:{},input:'input'+i,base:outcome(won,'base')}
}
test('a later legal decision needs its own label even if both options have the same name',()=>{
  const r=root(0),e=r.events
  assert.deepEqual(e.draft,e['draft-opening'])
  assert.equal(e.draft.round,6)
  assert.equal(e['draft-later'].round,7)
  assert.notEqual(token(e.draft),token(e['draft-later']))
  const requests=['base','draft','draft-opening','draft-later'].map(k=>({id:r.id,k}))
  assert.equal(queue([r],requests).length,2)
  const first=outcome(true,'first')
  attach(r,'draft',e.draft,first)
  assert.equal(label(r,'draft-opening'),first)
  assert.equal(label(r,'draft-later'),undefined)
  assert.deepEqual(queue([r],requests).map(x=>x.k),['draft-later'])
  assert.throws(()=>attach(r,'draft-later',e.draft,first))
  assert.throws(()=>attach(r,'draft',e.draft,outcome(false,'other')))
  assert.equal(label(r,'muster'),r.base)
})
test('public menu tree reconstructs the requested first action for every side count',()=>{
  const routes={2:'draft',3:'range-later',4:'base'}
  const weights=assemble(routes,37)
  for(const n of [2,3,4]){
    const nodes=menus(n,n===2?'levy':'guard')
    const pick=variant(n,menu(nodes),weights,routes,nodes)
    assert.equal(pick?.round,n===2?6:n===3?7:undefined)
  }
  assert.throws(()=>assemble({2:'bad',3:'base',4:'base'},37))
  assert.equal(weights.strategyLimit,1)
  assert.deepEqual(assemble({2:'base',3:'base',4:'base'},37).heads,{})
})
test('partial labels keep their original population weight; unrequested observations cannot vote',()=>{
  const rows=Array.from({length:8},(_,i)=>root(i,i<3))
  const before=draws(rows,'draft')
  assert.deepEqual(before.map(g=>[g.cell,g.total,g.ids.length]),[['won-opening',3,1],['lost-opening',5,1]])
  const assigned={2:[{k:'draft',full:false,groups:before}]}
  const history=[{stage:36,rows,assigned}]
  assert.throws(()=>estimate(history,2,'draft'))
  const chosen=before.flatMap(g=>g.ids)
  for(const r of rows)attach(r,'draft',r.events.draft,outcome(chosen.includes(r.id)?!r.base.win:r.base.win,'new'))
  assert.deepEqual(draws(rows,'draft'),before)
  const x=estimate(history,2,'draft')
  assert.equal(x.measured,2)
  assert.equal(x.gain,5)
  assert.equal(x.harm,3)
  assert.equal(x.reason,'coverage')
  before[0].total++
  assert.throws(()=>estimate(history,2,'draft'))
})
test('training excludes repeat maps, later cohorts, and untested or retired routes',()=>{
  const rows=Array.from({length:5},(_,i)=>root(i,i<2))
  for(const r of rows)attach(r,'draft',r.events.draft,outcome(true,'new'))
  const history=[warm({rows,summary:{families:['draft']}})]
  const model=fit(history)
  assert.deepEqual(model.routes,{2:'draft',3:'base',4:'base'})
  const result={bySide:{2:{learned:{changed:3,net:1,extraTimeouts:1,slow:false,reason:'more-timeouts'}},
    3:{learned:{changed:0}},4:{learned:{changed:0}}}}
  const stop=feedback(model,result)
  assert.equal(stop[0].until,38)
  assert.equal(fit(history,stop).routes[2],'base')
  assert.throws(()=>independent(history,[{...root(99),terrain:rows[1].terrain}]))
  assert.throws(()=>fit([...history,{stage:38,rows:[]}]))
  rows[0].seed=0x80000001
  assert.throws(()=>fit(history))
})
test('audit discards overwritten edits and enforces strict margin before counting a possible replay',()=>{
  const t={accepted:true,parent:-1,kind:'assist',at:6,choice:1,round:3,
    a:{x:{x:1},name:'spell'},b:{x:{x:0},name:'base'}}
  const chain=[t,{...t,parent:0,at:7},{...t,parent:1,at:6}]
  const model={heads:{assist:{trees:[['ax',0,0,1]],margin:.5}}}
  assert.deepEqual(auditPath(chain,2,model).chain.map(t=>t.index),[2])
  assert.equal(auditPath(chain,2,model).possible,false)
  model.heads.assist.margin=.49
  assert.equal(auditPath(chain,1,model).possible,true)
  assert.equal(auditPath(chain,1,model).chain.length,2)
})
test('bounded follower is read-only by default and aborts on process replacement or pause',()=>{
  assert.deepEqual(bound([]),{through:38,threads:2})
  assert.throws(()=>bound(['--arm']))
  assert.throws(()=>bound(['--threads','3']))
  const binding={pid:3,birth:57}
  const view={n:38,owner:{status:'live',job:binding,owner:3},disk:8*1024**3,
    status:{stage:38,name:'river',reason:'running',history:Array(37),champion:0}}
  assert.equal(decision(binding,view).action,'wait')
  view.complete=true
  assert.equal(decision(binding,view).action,'wait')
  view.status.stage++;view.status.history.push(38)
  assert.equal(decision(binding,view).action,'ready')
  for(const patch of [{disk:0},{paused:true},{owner:{status:'missing'}},
    {status:{...view.status,champion:1}}])assert.equal(decision(binding,{...view,...patch}).action,'stop')
  assert.equal(decision({...binding,birth:1},view).action,'stop')
  assert.equal(decision(binding,{...view,uncertain:1}).action,'wait')
})
