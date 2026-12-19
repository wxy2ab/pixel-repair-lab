import assert from 'node:assert/strict'
import test from 'node:test'
import {digest} from '../scripts/mistvale-v13-auto-jobs.mjs'
import {versions,menu,token} from '../scripts/mistvale-evolution-ledger-river-policy.mjs'
import {enriched,review,novelty,aliasCheck} from '../scripts/mistvale-evolution-ledger-river-transfer.mjs'
import {receipt} from '../scripts/mistvale-evolution-ledger-river-finish.mjs'

const base={schema:1,stage:0,heads:{}}
function fixture(){
  const nodes=[{offset:4,round:8,prefix:'abcd',options:['levy','battery'].map(name=>
    ({name,x:{round:8,hall:0,sides:2,['choice_'+name]:1}}))}]
  const event=menu(nodes).draft
  const row={id:'37-1',stage:37,sides:2,input:'i',nodes:digest(nodes),labels:{},base:{hash:'c'}}
  const db={key:'db',rows:[row],contexts:[{id:row.id,nodes}]}
  const played={id:row.id,trigger:event,outcome:{hash:'d'},first:{round:8}}
  const refs={references:['base','old'],models:{base,old:versions['draft-opening'],draft:versions.draft,next:versions.draft}}
  return {db,played,refs}
}
test('extra command proofs cannot modify the frozen learner or enter a later cohort',()=>{
  const {db,played}=fixture()
  const result=enriched(db,[played,played])
  assert.deepEqual(result.rows[0].labels[token(played.trigger)],played.outcome)
  assert.deepEqual(db.rows[0].labels,{})
  assert.throws(()=>enriched(db,[played,{...played,outcome:{hash:'foreign'}}]))
  db.rows[0].stage=38
  assert.throws(()=>enriched(db,[played]))
})
test('retrospective review demands agreement with registered command hashes',()=>{
  const {db,played,refs}=fixture()
  const input=enriched(db,[played])
  const comparison={games:[{id:played.id,base:{hash:'c'},candidate:{hash:'d'},old:{hash:'d'}}]}
  const summary=review(input,refs,comparison)
  assert.equal(summary.classification.status,'new')
  assert.deepEqual(summary.controls,['base'])
  comparison.games[0].candidate.hash='bad'
  assert.throws(()=>review(input,refs,comparison))
})
test('a previously equivalent first decision is tested anew when the observed panel changes',()=>{
  const {db,played,refs}=fixture()
  const input=enriched(db,[played])
  for(const n of [3,4]){
    input.rows.push({...input.rows[0],id:String(n),sides:n})
    input.contexts.push({...input.contexts[0],id:String(n)})
  }
  const previous={deployed:{history:[{status:'repeat',key:'old',alias:'draft'}],queue:[]},
    bySide:Object.fromEntries([2,3,4].map(n=>[n,{decisions:{history:[],queue:[]}}]))}
  assert.equal(aliasCheck(input,refs,previous)[0].now.relation,'distinct')
})
test('repeat or unresolved model cannot become a challenger without a distinct eligible alternative',()=>{
  const v={key:'next',status:'repeat'},state={deployed:{queue:[v]},test:{status:'pending'}}
  assert.equal(novelty(state,{}).weights,null)
  state.newWeights=versions.draft
  state.test.status='new'
  assert.equal(novelty(state,{}).name,'alternative')
  v.status='new'
  assert.equal(novelty(state,{weights:versions.muster}).name,'next')
})
test('postprocessing waits for the exact verified exit of the bound process',()=>{
  const start={key:'59c4ac68871879fdbe3966ed652516b0d19c5bf12fad18fed141e383889b5a58',
    pid:57,through:38,deadline:Date.now()+60000}
  const passed={pid:57,n:38,action:'verified',summary:{stage:38,trainingOnly:true,promotion:false}}
  const done={pid:57,action:'complete',through:38}
  const lines=[start,passed,done]
  assert.equal(receipt(lines,57,38,true,false),'wait')
  assert.equal(receipt(lines,57,38,false,true),'wait')
  assert.equal(receipt(lines,57,38,false,false),'ready')
  assert.equal(receipt([start,done],57,38,false,false),'unconfirmed')
  assert.equal(receipt(lines,58,38,false,false),'invalid')
  assert.equal(receipt([start],57,38,false,false),'incomplete')
})
