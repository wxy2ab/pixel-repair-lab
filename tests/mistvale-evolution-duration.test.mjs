import test from 'node:test'
import assert from 'node:assert/strict'
import {installHorizon} from '../scripts/mistvale-evolution-horizon.mjs'
import {installLimit} from '../scripts/mistvale-evolution-limit.mjs'
import {consistency} from '../scripts/mistvale-evolution-duration.mjs'
import {exportOffline} from '../scripts/mistvale-v13-auto-export.mjs'
import {compileRule} from '../scripts/mistvale-evolution-replication.mjs'
import {mkdtempSync,rmSync,readFileSync} from 'node:fs'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import {runInNewContext} from 'node:vm'

const weights={...compileRule({from:'levy',to:'battery',hall:false},3),strategyTurns:1}
const state=round=>({round,seat:1,chapter:2})
function stub(){
  return {v1313Carry(){},v1313Turn(s,{memory:m,decide}){
    if(m.round!==s.round&&(!m.until||s.round>=m.until||s.interrupt)){
      const plans=[{name:'levy'},{name:'battery'}]
      m.name=plans[decide('strategy',plans,1)].name
      m.until=s.round+5
    }
    m.round=s.round
    return {name:m.name,until:m.until}
  }}
}
test('A saved one-turn intervention preserves its triggering turn, review date and memory on seat rotation',t=>{
  const dir=mkdtempSync(join(tmpdir(),'mistvale-duration-'))
  t.after(()=>rmSync(dir,{recursive:true,force:true}))
  const file=join(dir,'offline.html')
  assert.ok(exportOffline(weights,file))
  const page=readFileSync(file,'utf8'),from=page.indexOf('<script>globalThis.MV.v1313Model=')
  assert.ok(from>=0)
  const runtime=page.slice(from+8,page.indexOf('</script>',from))
  for(const embedded of [false,true]){
    const M=stub()
    if(embedded)runInNewContext(runtime,{MV:M})
    else{installLimit(M);installHorizon(M)}
    const run=s=>M.v1313Turn(s,{weights})
    let s=state(8)
    assert.equal(run(s).name,'battery')
    assert.equal(run(s).name,'battery')
    for(let i=9;i<=13;i++){
      const next=state(i)
      M.v1313Carry(s,next)
      s=next
      assert.deepEqual(run(s),{name:'levy',until:i<13?13:18})
    }
  }
  for(const patch of [{strategyTurns:0},{strategyTurns:2},{strategyLimit:2},{heads:{}}]){
    assert.throws(()=>exportOffline({...weights,...patch},file),/duration/)
  }
})
test('Explicit simulator memories survive snapshot restore, early reviews and cancelled turns',async()=>{
  const M=stub()
  installLimit(M)
  installHorizon(M)
  const memory={}
  const driver=M.v1313Turn(state(5),{memory,weights})
  assert.equal(driver.name,'battery')
  const snapshot=structuredClone(memory)
  assert.equal(await M.v1313Turn(state(6),{weights,memory},true,()=>false),null)
  assert.deepEqual(memory,snapshot)
  assert.deepEqual(M.v1313Turn(state(6),{weights,memory}),{name:'levy',until:10})
  assert.deepEqual(M.v1313Turn({...state(6),interrupt:true},{weights,memory:snapshot}),{name:'levy',until:11})
  assert.equal(snapshot.strategyEdits.count,1)
})
test('First divergence compares all seats through the end of the first altered turn',()=>{
  const a=[0,3,{kind:'end'}],b=[1,3,{kind:'move'}],c=[1,3,{kind:'end'}],d=[0,4,{kind:'attack'}]
  assert.equal(consistency([a,c],[a,c],[a,c]),null)
  assert.deepEqual(consistency([a,c],[a,b,c,d],[a,b,c]),{round:3,shared:true})
  assert.deepEqual(consistency([a,c],[a,b,c,d],[a,b,d]),{round:3,shared:false})
})
