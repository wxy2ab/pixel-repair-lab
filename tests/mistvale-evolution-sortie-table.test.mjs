import test from 'node:test'
import assert from 'node:assert/strict'
import {M,empty} from '../scripts/mistvale-v13-auto-search.mjs'
import {match} from '../scripts/mistvale-evolution-jobs.mjs'
import {sortie} from '../scripts/mistvale-evolution-sortie.mjs'
import {installSortie} from '../scripts/mistvale-evolution-sortie-runtime.mjs'
import {triggers,chooseSortie,validateSortie,choiceAt} from '../scripts/mistvale-evolution-sortie-rules.mjs'
import {compile,collectSorties,inspectTable,project} from '../scripts/mistvale-evolution-sortie-table.mjs'
import {language,searchRules,fit} from '../scripts/mistvale-evolution-sortie-select.mjs'

const p=yes=>({yes,no:null,split:'all'})
const frame=(at,events,flags={all:true})=>({at,round:at+1,frame:{flags,events}})
const result=(key,win)=>({hash:key,win,timeout:false,turns:7,attacks:3,score:win ? .91:-.85})
test('Each rule accepts only public conditions and chooses the first event, not a later winner',()=>{
  assert.equal(language().length,342)
  assert.equal(new Set(language().map(t=>JSON.stringify(t))).size,342)
  for(const t of [null,p(null),p('anything'),{...p('stock'),id:13},{...p('squad'),split:'seed'},
    {...p('squad'),no:'rush'}])assert.throws(()=>validateSortie(t))
  const frames=[frame(0,{}),frame(1,{squad:'rally',stock:'rally',rush:'rush'}),
    frame(3,{stock:'rally',squad:'rally',supply:'rally'})]
  const {indices,steps}=compile(frames)
  assert.deepEqual(steps.map(t=>[t.at,t.mode]),[[1,'rally'],[3,'rally'],[1,'rush']])
  assert.equal(indices.squad,indices.stock)
  const t={frames,flags:{all:true},indices,baseline:result('base',false),
    attempts:steps.map((q,i)=>({...q,outcome:result(i,i===1)}))}
  assert.equal(project(t,p('squad')).win,false)
  assert.equal(project(t,p('supply')).win,true)
  assert.equal(project(t,p('advance')),t.baseline)
  assert.equal(choiceAt(null,p('squad')),null)
  t.indices.squad=1
  assert.throws(()=>project(t,p('squad')))
})

test('The program search compares gains with lost wins and refits each fold separately',()=>{
  const tables=Array.from({length:80},(_,i)=>{
    const odd=!!(i%2),flags={all:true,duel:odd}
    const frames=[frame(0,{squad:'rally',rush:'rush'},flags)]
    const {steps,indices}=compile(frames)
    return {i,seed:i+1,seat:0,flags,frames,indices,baseline:result('base',odd),
      attempts:steps.map((q,i)=>({...q,outcome:result(i,i===0?!odd:odd)}))}
  })
  const s=searchRules(tables)
  assert.equal(s.inSample.base.wins,40)
  assert.equal(s.inSample.candidate.wins,80)
  assert.equal(s.heldOut.candidate.wins,80)
  assert.deepEqual(s.model.sortie,{split:'duel',yes:null,no:'squad'})
  assert.equal(s.result.global.find(t=>t.params.yes==='squad').losses,40)
  assert.equal(s.folds.length,5)
  assert.throws(()=>fit(tables.slice(0,5)))
  assert.throws(()=>searchRules([...tables,tables[0]]))
})

test('Training-only first-trigger replay matches the deployed driver action for action',()=>{
  const pool={champion:empty(),previous:empty()}
  const job={i:0,seat:0,rival:'v1312',split:'search',config:{
    seed:135,sides:2,races:[0,1],race:0,size:3,richness:3,
    fog:'off',limit:11,mode:'war',victory:'leaders'}}
  const base=match(job,pool,empty())
  const row={...job,terrain:base.terrain,trace:base.trace,root:base.outcome,rootCost:{actions:base.trace.length}}
  const turn=M.v1313Turn,carry=M.v1313Carry
  for(const seed of ['7',0,1.5,2147483648])assert.throws(()=>collectSorties({...row,config:{...row.config,seed}},pool))
  for(const split of ['arena',null,''])assert.throws(()=>collectSorties({...row,split},pool))
  const table=JSON.parse(JSON.stringify(collectSorties(row,pool)))
  inspectTable(row,table)
  assert.equal(M.v1313Turn,turn)
  assert.ok(table.attempts.length>0)
  const bad=structuredClone(table)
  bad.attempts[0].cost.actions++
  assert.throws(()=>inspectTable(row,bad))
  try{
    installSortie(M,(live,params)=>chooseSortie(M,live,params),sortie)
    let changes=0
    for(const name of triggers){
      const params=p(name)
      const game=match(job,pool,{...empty(),sortie:params})
      const a=table.attempts[table.indices[name]]
      assert.deepEqual(game.outcome,project(table,params))
      assert.deepEqual(game.trace,a?base.trace.slice(0,a.offset).concat(a.suffix):base.trace)
      changes+=Number(game.outcome.hash!==base.outcome.hash)
    }
    assert.ok(changes>0)
  }finally{M.v1313Turn=turn;M.v1313Carry=carry}
})
