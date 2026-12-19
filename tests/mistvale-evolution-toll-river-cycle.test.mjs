import assert from 'node:assert/strict'
import test from 'node:test'
import {digest} from '../scripts/mistvale-v13-auto-jobs.mjs'
import {assemble,menu,token} from '../scripts/mistvale-evolution-ledger-river-policy.mjs'
import {fit,warm} from '../scripts/mistvale-evolution-ledger-river-learn.mjs'
import {design,diagnose,additions,testWinners,decide} from '../scripts/mistvale-evolution-toll-river-policy.mjs'
import {options,verdict} from '../scripts/mistvale-evolution-toll-river-follow.mjs'
import {cases} from '../scripts/mistvale-evolution-toll-river-report.mjs'

const outcome=(win,hash)=>({win,hash,score:win?1:-1,timeout:false})
const base={schema:1,stage:0,heads:{}}
const controls={base}
function fixture(){
  const rows=[],contexts=[]
  for(const n of [2,3,4])for(let i=0;i<8;i++){
    const seed=n*10+i,id=String(seed)
    const nodes=[{round:8,prefix:'p'+id,offset:2,options:['guard','levy','battery'].map(name=>
      ({name,x:{sides:n,round:8,['choice_'+name]:1}}))}]
    const r={id,seed,terrain:'t'+id,stage:36,sides:n,nodes:digest(nodes),input:'i'+id,
      base:outcome(i<5,'old'),events:menu(nodes),labels:{}}
    contexts.push({id,nodes});rows.push(r)
  }
  return {rows,contexts}
}
const ranked=['muster','muster-later','range'].map(k=>({k,wins:1}))
const forecast={stage:37,ranking:{2:ranked,3:ranked,4:ranked},weights:base,routes:{2:'base',3:'base',4:'base'}}
test('probes collapse same decisions and require opportunities in both original strata',()=>{
  const {rows}=fixture(),xs=rows.filter(t=>t.sides===2)
  assert.deepEqual(additions(xs,ranked,[],true).map(t=>t.k),['muster','range'])
  assert.equal(additions(xs.filter(t=>t.base.win),ranked,[],true).length,0)
  assert.equal(additions(xs.filter(t=>!t.base.win),ranked,[],true).length,0)
  assert.deepEqual(additions(xs,ranked,[{k:'muster',groups:[]}],true).map(t=>t.k),['range'])
})
test('counterfactual labels cannot change the plan; stress tests are disjoint from estimator draws',()=>{
  const {rows}=fixture()
  const before=design(rows,forecast,{stalled:true})
  assert.equal(before.stress.length,6)
  for(const r of rows)r.labels[token(r.events.muster)]=outcome(true,'new')
  assert.deepEqual(design(rows,forecast,{stalled:true}),before)
  for(const {n,id,k} of before.stress){
    assert.ok(rows.find(r=>r.id===id).base.win)
    assert.ok(!before.assigned[n].find(t=>t.k===k).groups.some(t=>t.ids.includes(id)))
  }
  assert.equal(design(rows,forecast).stress.length,3)
  assert.ok(testWinners(rows,before.stress).every(t=>!t.broken&&t.changed))
})
test('stressed original wins may veto a probe but never become extra value labels',()=>{
  const {rows}=fixture()
  const s=design(rows,forecast,{stalled:true})
  for(const r of rows)r.labels[token(r.events.muster)]=outcome(true,'new')
  const prev=warm({rows:[],summary:{families:[]}})
  for(const r of rows)r.stage=37
  const history=[prev,{stage:37,rows,assigned:s.assigned}]
  const first=fit(history)
  const x=s.stress[0],r=rows.find(t=>t.id===x.id)
  r.labels[token(r.events.muster)]=outcome(false,'failed')
  const second=fit(history)
  assert.deepEqual(second,first)
  const checks=testWinners(rows,s.stress)
  const result={all:{learned:{reason:'flat'}},bySide:{2:{learned:{}},3:{learned:{}},4:{learned:{}}}}
  const report=diagnose(forecast,result,checks,1)
  assert.equal(report.stagnant,2)
  assert.equal(report.broken,1)
  assert.deepEqual(report.retired,[{n:x.n,k:x.k,stage:37,until:38,reason:'broke-stress-winner'}])
})
test('an established policy remains a control and does not count as a new combination',()=>{
  const {rows,contexts}=fixture()
  for(const r of rows)r.labels[token(r.events.muster)]=outcome(true,'new')
  const history=[warm({rows,summary:{families:['muster']}})],retired=[]
  const good={learned:{reason:'positive-training-signal'}}
  const result={bySide:{2:good,3:good,4:good}}
  const args={history,contexts,retired,stagnant:0,forecast,result,controls}
  const fresh=decide(args)
  assert.ok(fresh.evidence.novel)
  const weights=assemble({2:'muster',3:'muster',4:'muster'},37)
  const repeat=decide({...args,controls:{base,old:weights}})
  assert.equal(repeat.evidence.novel,false)
  assert.deepEqual(repeat.next.routes,forecast.routes)
  const retained=decide({...args,controls:{base,old:weights},forecast:fresh.next})
  assert.equal(retained.evidence.novel,false)
  assert.equal(retained.evidence.bySide[2].action,'retain')
})
test('observer will not compete with live jobs, replaced producers or an existing experiment',()=>{
  assert.equal(options([]).binding,undefined)
  assert.throws(()=>options(['--arm']))
  assert.throws(()=>options(['--hours','49']))
  assert.throws(()=>options(['--threads','3']))
  const binding={pid:21,birth:99}
  const view={n:39,owner:{status:'live',job:binding,owner:21},
    status:{phase:'search',name:'river',reason:'running',stage:40,history:Array(39),champion:0},
    disk:12*1024**3,complete:true}
  assert.equal(verdict(view,binding).action,'ready')
  assert.equal(verdict({...view,complete:false},binding).action,'wait')
  assert.equal(verdict({...view,status:{...view.status,phase:'ready'}},binding).action,'wait')
  for(const patch of [{paused:true},{duplicate:true},{busy:true},{owner:{status:'missing'}}])
    assert.equal(verdict({...view,...patch},binding).action,'stop')
  assert.equal(verdict(view,{...binding,birth:31}).action,'stop')
})
test('the case report rejects a different action prefix even if the game verdict matches',()=>{
  const r=fixture().rows[0],event=r.events.muster
  const t={id:r.id,seed:r.seed,sides:r.sides,base:r.base,old:r.base,candidate:outcome(false,'new')}
  const proof={id:r.id,trigger:event,outcome:t.candidate,first:{round:12}}
  const routes={2:'muster'}
  assert.equal(cases([r],[t],routes,[proof])[0].variants.candidate.first.round,12)
  assert.throws(()=>cases([r],[t],routes,[{...proof,trigger:{...event,prefix:'other'}}]))
  assert.throws(()=>cases([r],[t],routes,[{...proof,first:null}]))
})
test('two stalled cohorts prevent a purely historical model from returning',()=>{
  const {rows,contexts}=fixture()
  for(const r of rows)r.labels[token(r.events.muster)]=outcome(true,'new')
  const history=[warm({rows,summary:{families:['muster']}}),{stage:37,rows:[],assigned:{2:[],3:[],4:[]}}]
  const args={history,retired:[],forecast,contexts,controls,result:{}}
  assert.ok(decide({...args,stagnant:0}).evidence.novel)
  assert.deepEqual(decide({...args,stagnant:2}).next.routes,forecast.routes)
})
