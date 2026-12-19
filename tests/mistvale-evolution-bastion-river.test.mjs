import {test} from 'node:test'
import assert from 'node:assert/strict'
import {digest} from '../scripts/mistvale-v13-auto-jobs.mjs'
import {runtime} from '../scripts/mistvale-evolution-runtime.mjs'
import {policyModules} from '../scripts/mistvale-v13-auto-export.mjs'
import {signature} from '../scripts/mistvale-evolution-river-distinct.mjs'
import {record,route,allows,assess,restrict,rules,shortlist,distinctMaps} from '../scripts/mistvale-evolution-bastion-river-gate.mjs'
import {preflight} from '../scripts/mistvale-evolution-bastion-river.mjs'
import {disposition,compare} from '../scripts/mistvale-evolution-bastion-river-check.mjs'
import {choose} from '../scripts/mistvale-evolution-bastion-river-queue.mjs'

const base={schema:1,stage:0,heads:{}}
const head={margin:.25,trees:[['achoice_battery',0,0,['bchoice_levy',0,0,['ahall',0,1,0]]]]}
const strategy={schema:1,stage:1,strategyLimit:1,heads:{strategy:head}}
const source=digest('engine')
const history=[record({source,champion:base,candidate:strategy})]
const candidate={...strategy,stage:2,note:'new documentation'}
const args={champion:base,source,history,candidate}
test('duplicate complete policy triggers fallback only within the same engine and incumbent',()=>{
  const decision=route(args)
  assert.equal(decision.action,'seek-alternative')
  assert.equal(decision.weights,null)
  assert.deepEqual(decision.duplicates,[1])
  assert.equal(route({...args,replicate:true}).action,'explicit-replication')
  assert.equal(route({...args,source:digest('upgrade')}).action,'new')
  assert.equal(route({...args,champion:{...base,screen:{min:3}}}).action,'new')
  assert.equal(route({...args,candidate:{...base,stage:2}}).action,'refit')
})
test('partial matches do not discard a different tactical head or a changed cap',()=>{
  const tactical={...candidate,heads:{...candidate.heads,assist:{trees:[.25],margin:.1}}}
  const v=route({...args,candidate:tactical})
  assert.deepEqual(v.sameStrategy,[1])
  assert.equal(v.action,'new')
  assert.equal(route({...args,candidate:{...candidate,strategyLimit:2}}).action,'new')
  const r=route({...args,alternatives:[candidate,{...base,stage:2},tactical]})
  assert.equal(r.action,'training-screen')
  assert.equal(r.replacement,signature(tactical))
  assert.deepEqual(r.weights,tactical)
})
test('reject future evidence, stage reordering and mismatched challenger metadata',()=>{
  assert.throws(()=>route({...args,history:[...history,...history]}))
  assert.throws(()=>route({...args,history:[{...history[0],stage:2}]}))
  assert.throws(()=>route({...args,alternatives:[{...candidate,stage:3}]}))
  assert.throws(()=>preflight(candidate,{prior:{...args,through:2}}))
  assert.deepEqual(preflight(candidate,{prior:{...args,through:1}}),route(args))
})
const frame={sides:3,fog:1,city:0,eliminate:1,one:1}
const two=[{feature:'sides',cut:2,low:false},{feature:'fog',cut:0,low:false}]
test('portable trees preserve the complete menu including later turns and reversed comparisons',()=>{
  const M=runtime()
  const original=digest(strategy)
  for(const condition of [...rules,two]){
    const w=restrict(base,strategy,condition)
    assert.deepEqual(policyModules(w),['limit'])
    for(const sides of [2,3,4])for(const fog of [0,1])for(const hall of [1,0,0]){
      const x={...frame,sides,fog,hall}
      const options=['levy','guard','battery','reserve'].map(name=>({x:{...x,['choice_'+name]:1}}))
      const pick=M.v13AutoPick('strategy',options,w)
      assert.equal(pick,allows(condition,x)&&!hall?2:0)
    }
  }
  assert.equal(digest(strategy),original)
})
test('reject a changing context and any non-neutral second controller',()=>{
  assert.throws(()=>restrict(base,strategy,{feature:'hall',cut:0,low:true}))
  assert.throws(()=>restrict(base,{...strategy,heads:{strategy:{...head,margin:-.1}}},two))
  assert.throws(()=>restrict(base,{...strategy,screen:{min:3}},two))
  assert.throws(()=>restrict({...base,screen:{min:2}},strategy,two))
  assert.throws(()=>allows(two,{sides:2}))
  assert.throws(()=>allows([],frame))
})
function sample(i,baseWin,trialWin,overrides={}){
  return {seed:i,terrain:'tile-'+i,frame:{...frame,...overrides},
    control:{hash:'a'+i,win:baseWin,timeout:false},trial:{hash:'b'+i,win:trialWin,timeout:false}}
}
const synthetic=Array.from({length:12},(_,i)=>sample(i+1,i>=6,i<6,{sides:i<6?4:2}))
test('actual command divergence, fixed-condition aliases, and paired changes drive selection',()=>{
  const {full,ranked,audit}=shortlist(synthetic)
  assert.equal(full.net,0)
  assert.equal(ranked.length,1)
  assert.equal(ranked[0].gain,6)
  assert.equal(ranked[0].loss,0)
  assert.ok(audit.some(t=>t.disposition==='same-traces'))
  const {gated,overOriginal}=compare(synthetic,ranked[0].rule)
  assert.equal(gated.net,6)
  assert.equal(overOriginal.net,6)
  assert.equal(disposition(full,gated),'request-independent-replication')
  assert.equal(disposition(full,{...gated,extraTimeouts:1}),'discard')
  assert.equal(disposition(full,{...gated,net:0}),'discard')
  assert.equal(disposition(full,{...gated,gain:1}),'insufficient-evidence')
  assert.equal(shortlist(synthetic.slice(0,6)).ranked.length,0)
})
test('only escalate to two static cuts if singles fail and enough games diverge on both sides',()=>{
  const rows=Array.from({length:12},(_,i)=>sample(i+1,i>=4,i<4,{sides:i<8?3:2,fog:+(i<4||i>=8)}))
  const {ranked}=shortlist(rows)
  assert.equal(ranked.length,1)
  assert.deepEqual(ranked[0].rule,two)
  assert.equal(ranked[0].changed,4)
  assert.equal(ranked[0].skippedChanges,8)
})
test('never turn an aliased or nontraining game into a fresh label',()=>{
  const r=sample(1,false,true)
  assert.throws(()=>assess([{...r,trial:{...r.trial,hash:r.control.hash}}]))
  assert.throws(()=>distinctMaps([r,{...r,seed:2}]))
  assert.throws(()=>distinctMaps([r,{...r,terrain:'other'}]))
  assert.throws(()=>distinctMaps([{...r,seed:0x80000000}]))
  assert.throws(()=>distinctMaps([]))
})
test('the queue skips historical, failed and same-batch policies before requesting new training',()=>{
  const prior={...args,through:1,tip:'commit'}
  const rejected={...candidate,screen:{min:2}},fresh={...candidate,screen:{min:3}}
  const receipt={source,incumbent:signature(base),stage:1,key:'key',model:rejected,decision:'discard'}
  const input={prior,proposals:[candidate,candidate,rejected],receipts:[receipt]}
  const declined=choose(input)
  assert.equal(declined.weights,null)
  assert.deepEqual(declined.options.map(r=>r.action),['seek-alternative','same-batch-duplicate','failed-forward'])
  const repeat=choose({...input,replicate:true})
  assert.equal(repeat.action,'explicit-replication')
  assert.equal(repeat.index,0)
  const another=choose({...input,replicate:true,proposals:[...input.proposals,fresh]})
  assert.equal(another.action,'training-screen')
  assert.equal(another.index,3)
  assert.equal(another.promotion,false)
  assert.throws(()=>choose({...input,receipts:[{...receipt,stage:2}]}))
  assert.throws(()=>choose({...input,receipts:[{...receipt,incumbent:'other'}]}))
})
