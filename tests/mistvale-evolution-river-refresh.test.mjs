import assert from 'node:assert/strict'
import test from 'node:test'
import {classify,first,rank,refine,summarize,token,behavior} from '../scripts/mistvale-evolution-river-refresh-fit.mjs'
import {attach,result} from '../scripts/mistvale-evolution-river-refresh.mjs'
import {auditTraining} from '../scripts/mistvale-evolution-river-refresh-scan.mjs'
import {signature} from '../scripts/mistvale-evolution-river-distinct.mjs'
import {policyModules} from '../scripts/mistvale-v13-auto-export.mjs'

const base={schema:1,stage:19,strategyLimit:1,heads:{strategy:{
  margin:.25,trees:[['achoice_battery',0,0,['bchoice_levy',0,0,['arisk',0,1,0]]]]}}}
const gate={field:'foes',cut:0,low:false}
const model=refine(base,gate,20)
function menu(foes,round,risk=0){
  const x={foes,risk,slot:1,shooters:3,army:.5,pressure:0,cash:.7,local:1}
  return {round,offset:round*4,prefix:'f'+round,options:['levy','guard','battery'].map(name=>
    ({name,x:{...x,['choice_'+name]:1}}))}
}
const win={win:true,timeout:false,hash:'win'},loss={win:false,timeout:false,hash:'loss'}
function row(i,foes,later=false){
  const nodes=[menu(foes,5),...later?[menu(2,10)]:[]]
  return {stage:18,i,parent:first(nodes,base),seed:i+1,seat:1,nodes,original:loss,previous:win}
}
test('ordinary strategy tree preserves parent guards and is portable',()=>{
  assert.deepEqual(policyModules(model),['limit'])
  assert.notEqual(signature(model),signature(base))
  assert.equal(first([menu(0,5)],model),null)
  assert.equal(first([menu(2,5,1)],model),null)
  assert.equal(first([menu(2,5)],model).choice,2)
  assert.throws(()=>refine(base,{...gate,field:'seed'},20))
  assert.throws(()=>refine({...base,strategyLimit:2},gate,20))
  assert.throws(()=>refine({...base,strategyTurns:1},gate,20))
})
test('a refusal is different from consuming the only edit',()=>{
  const r=row(0,0,true),proposal=first(r.nodes,model)
  assert.equal(classify(r.parent,proposal),'deferred')
  assert.equal(proposal.round,10)
  assert.throws(()=>result(r,model,new Map()),/Missing counterfactual/)
  const second=r.nodes[1].options
  const g={key:'later',candidate:win,label:{seed:1,seat:1,choice:2,a:second[2].x,b:second[0].x,swing:1}}
  const cache=new Map([[token(r,proposal),g]])
  const rows=[result(r,model,cache),result(row(1,0),model,cache),result(row(2,4),model,cache)]
  const s=summarize(rows)
  assert.deepEqual(s.route,{quiet:0,declined:1,same:1,deferred:1})
  assert.deepEqual([s.previous.wins,s.veto.wins,s.actual.wins],[3,1,2])
  assert.equal(s.vsVeto.gained,1)
  assert.throws(()=>result(r,model,new Map([[token(r,proposal),{...g,label:{...g.label,seed:2}}]])))
})
test('no extra change, no relabel of alternative or earlier menus',()=>{
  const r=row(2,0,true)
  assert.throws(()=>classify(null,r.parent))
  assert.throws(()=>classify(r.parent,{...r.parent,choice:1}))
  assert.throws(()=>classify(first(r.nodes,model),r.parent))
  assert.throws(()=>attach(18,{i:2,config:{seed:3},seat:1,root:loss},base,
    {r:{i:2,seat:1,seed:3,root:'loss',trigger:{round:10,offset:40,choice:2}},l:{}},r.nodes))
  assert.throws(()=>auditTraining({config:{seed:0x80000000}}),/training/)
})
test('deduplication uses first actual choices as well as structure',()=>{
  const rows=Array.from({length:40},(_,i)=>row(i,+!!(i%2),true))
  const labels=new Map(rows.map(r=>[token(r,r.parent),{gain:0,swing:r.i%2?1:-1}]))
  const fit=rank(rows,base,[base],labels,20)
  const top=fit.candidates[0]
  assert.deepEqual(top.rule,gate)
  assert.equal(top.groups[0].unknown,20)
  assert.equal(top.groups[0].known,20)
  const after=rank(rows,base,[base,model],labels,20)
  assert.ok(after.structural>0)
  assert.ok(after.candidates.every(c=>c.key!==top.key))
  const equivalent=refine(base,{...gate,cut:.25},20)
  assert.notEqual(signature(equivalent),signature(model))
  assert.equal(behavior(rows,equivalent),behavior(rows,model))
  for(const key of top.unseen)labels.set(key,{gain:0,swing:-1})
  const complete=rank(rows,base,[base],labels,20).candidates.find(c=>c.key===top.key)
  assert.equal(complete.groups[0].lost,20)
  assert.equal(complete.groups[0].unknown,0)
  assert.ok(complete.merit<top.merit)
})
test('a no-trigger position produces neither a training loss nor a fabricated switch',()=>{
  const r={...row(10,3),nodes:[menu(3,5,2)],parent:null,previous:win,original:win}
  const stats=summarize([result(r,model,new Map())])
  assert.equal(stats.route.quiet,1)
  assert.deepEqual(stats.actual,stats.original)
  assert.deepEqual(stats.vsVeto,{gained:0,lost:0,changes:0})
})
