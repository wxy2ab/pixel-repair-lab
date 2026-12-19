import test from 'node:test'
import assert from 'node:assert/strict'
import {digest} from '../scripts/mistvale-v13-auto-jobs.mjs'
import {token,versions,menu} from '../scripts/mistvale-evolution-ledger-river-policy.mjs'
import {publicPanel,behavior,bank,pair,select,supplement,oneEdit} from '../scripts/mistvale-evolution-ledger-river-distinct.mjs'
const base={schema:1,stage:0,heads:{}}
function setup(){
  const nodes=[5,8].map(round=>({round,offset:round*10,prefix:'x'+round,
    options:['levy','battery'].map(name=>({name,x:{round,sides:2,hall:0,['choice_'+name]:1}}))}))
  const events=menu(nodes)
  const r={id:'0',input:'row',nodes:digest(nodes),sides:2,base:{hash:'root'},
    labels:{[token(events.draft)]:{hash:'first'}}}
  const db={key:'D',rows:[r],contexts:[{id:'0',nodes}]}
  const models={base,early:versions.draft,alias:versions['draft-opening'],other:versions['draft-later']}
  return {db,models,r,key:token(events['draft-later'])}
}
test('the behavior key ignores player labels, tree syntax and generation, but binds scope',()=>{
  const {db,models,r}=setup()
  const panel=publicPanel(db),old=behavior(panel,'old',models.early)
  assert.equal(behavior(panel,'alias',{...models.alias,stage:300}).hash,old.hash)
  r.base.win=true
  r.labels={}
  assert.equal(behavior(publicPanel(db),'different',models.alias).hash,old.hash)
  assert.notEqual(behavior(panel,'other',models.other).hash,old.hash)
  db.key='E'
  assert.notEqual(behavior(publicPanel(db),'other',models.early).hash,old.hash)
  db.contexts[0].nodes[0].prefix='bad'
  assert.throws(()=>publicPanel(db))
})
test('extra heads, programs and repeated strategic edits cannot use first-edit equivalence',()=>{
  const m=versions.draft
  for(const v of [{...m,strategyLimit:2},{...m,heads:{...m.heads,opening:{}}},{...m,program:{}},{...base,program:{}}])
    assert.throws(()=>oneEdit(v))
})
test('a different choice cannot claim novelty without an actual command witness',()=>{
  const {db,models,r,key}=setup()
  let b=bank(db,models)
  assert.equal(pair(b,'early','alias').relation,'same-decision')
  let report=select(b,['base','early'],['alias','other'])
  assert.deepEqual(report.accepted,[])
  assert.deepEqual(report.queue.map(v=>v.status),['repeat','pending'])
  const q=supplement(b,report.queue,1)
  assert.equal(q.jobs.length,1)
  assert.equal(q.jobs[0].action,key)
  assert.equal(q.checks.length,2)
  r.labels[key]={hash:'first'}
  b=bank(db,models)
  assert.equal(pair(b,'early','other').relation,'same-commands')
  assert.equal(select(b,['base','early'],['other']).queue[0].status,'repeat')
  r.labels[key]={hash:'distinct'}
  b=bank(db,models)
  report=select(b,['base','early'],['other'])
  assert.deepEqual(report.accepted,['other'])
  assert.ok(report.queue[0].checks.every(t=>t.witness==='0'))
})
test('reference classes deduplicate without multiplying outcomes, even with missing labels',()=>{
  const {db,models,r}=setup()
  r.labels={}
  const b=bank(db,models)
  const z=select(b,['base','early','alias'],['other'])
  assert.deepEqual(z.controls,['base','early'])
  assert.equal(z.history[0].status,'pending')
  assert.equal(z.history[1].status,'repeat')
  assert.equal(z.queue[0].status,'pending')
  assert.equal(supplement(b,z.queue,0).jobs.length,0)
  const issues=z.queue[0].checks.filter(t=>t.reference==='early')
  assert.equal(supplement(b,[{status:'pending',key:'other',checks:issues}],1).jobs.length,0)
  assert.equal(supplement(b,[{status:'pending',key:'other',checks:issues}],2).jobs.length,2)
})
