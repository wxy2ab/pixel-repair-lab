// Read SEARCH progress only. This intentionally does not import the game
// engine or look at any unsealed evaluation.
import assert from 'node:assert/strict'
import {existsSync,readdirSync} from 'node:fs'
import {join} from 'node:path'
import {alive,home,get,digest} from './mistvale-evolution-inlet-purse-data.mjs'
import {status as prior} from './mistvale-evolution-inlet-avenue-status.mjs'
const versions={
  flow:'594f7577c794399dcc6482905b2fc90fe284961c6f4dcae5d11bcf15ffcdd967',
  revisit:'e9b98264c665741ede68c101b2773bb51500d5e99718744a7dff42f00947df99',
  confirm:'7f7592d4d0f950248df2a5df778861395795227d3dbcc97b4ad5191cd6e8c95d'
}
const exists=(d,k)=>existsSync(join(d,k+'.json'))
function snapshot(name){
  const folder=join(home,'..',name)
  const snapshots=readdirSync(folder).filter(k=>/^[a-f0-9]{64}$/.test(k)&&exists(join(folder,k),'summary'))
  return snapshots.map(k=>{
    const d=join(folder,k),plan=get(d,'plan'),{key,...report}=get(d,'summary')
    assert.deepEqual([key,digest(plan),plan.split,digest(report)],[k,k,'search',plan.report])
    const {totals,unresolved}=report
    return {key,totals,unresolved,...(plan.n?{revisitBlocks:plan.n}:{})}
  }).sort((a,b)=>b.totals.attempts-a.totals.attempts||b.revisitBlocks-a.revisitBlocks)[0]
}
function progress(name){
  const dir=join(home,'outlook-'+name,versions[name])
  const active=alive(dir),complete=exists(dir,'summary')
  if(!exists(dir,'plan'))return {active,complete}
  const plan=get(dir,'plan')
  assert.deepEqual([plan.split,plan.revision],['search',versions[name]])
  let blocks=0,maps=0,totals=null
  while(exists(dir,'closed-'+(blocks+1)))totals=get(dir,'closed-'+(++blocks)).totals
  if(name==='revisit'){
    const next=join(dir,'block-'+(blocks+1))
    let j=0
    while(exists(join(next,'route-'+(j+1)),'done'))totals=get(join(next,'route-'+(++j)),'done').totals
    return {active,complete,blocks,totals}
  }
  while(exists(dir,'map-'+(maps+1)))maps++
  return {active,complete,maps,blocks,totals}
}
function follow(kind,revision,limit){
  const d=join(home,kind,revision),active=alive(d)
  if(!exists(d,'plan'))return {active,complete:false}
  const plan=get(d,'plan')
  assert.deepEqual([plan.revision,plan.split],[revision,'search'])
  let n=0,totals=null,chain=digest(plan)
  const retry=kind==='outlook-retry'
  const page=j=>retry?'seat-'+j+'/done':'pair-'+j
  while(exists(d,page(n+1))){
    const row=get(d,page(++n))
    assert.equal(row.chain,chain)
    chain=digest(row)
    totals=retry?row.totals:{pairs:n,wins:row.wins}
  }
  const complete=retry?exists(d,'summary'):n>=limit||totals?.wins>=2
  return {active,complete,n,limit,totals}
}
export function status(){
  const {jobs,counts}=prior()
  const legacy=Object.fromEntries(['polish','pending-wave','variety'].map(n=>[n,{...jobs[n],totals:counts[n]}]))
  return {...legacy,ground:snapshot('inlet-ground-ledger'),flow:progress('flow'),revisit:progress('revisit'),
    training:snapshot('inlet-outlook-index'),confirm:progress('confirm'),
    retry:follow('outlook-retry','18dd97363300e98ca1a1cb158e7eaa54f651138db5725bb308c512abb4c85411',70),
    fourPlayer:follow('patience-loop','640f951cb24497357bbf5d7191e742684722ca06b690af6e68b4c7c38cb8a330',16)}
}
if(import.meta.main)console.log(JSON.stringify(status(),null,2))
