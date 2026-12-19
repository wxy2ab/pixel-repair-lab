// Public decision contexts, separately hashed by immutable root. Can
// evaluate the first legal strategic edit of *any* one-shot head without
// another engine run, including future models with different predicates.
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {parseArgs} from 'node:util'
import {digest,read,stagePath} from './mistvale-v13-auto-jobs.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {census} from './mistvale-evolution-river-refresh-scan.mjs'
import {panel as original} from './mistvale-evolution-truce-fit-source.mjs'
import {home} from './mistvale-evolution-ledger-river-source.mjs'
import {context,panel,step,independent} from './mistvale-evolution-ledger-river-cycle.mjs'
import {menu} from './mistvale-evolution-ledger-river-policy.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'

const revision=version([import.meta.url,'mistvale-evolution-ledger-river-cycle.mjs','mistvale-evolution-river-refresh-scan.mjs'])
const get=(folder,k)=>read(join(folder,k+'.json'))
export async function approved(through=37){
  assert.ok(Number.isSafeInteger(through)&&through>=37&&through<=4999)
  const state=context()
  const epochs=[]
  for(let i=37;i<=through;i++){
    const folder=stagePath(state.folder,i)
    assert.ok(existsSync(join(folder,'summary.json')),'No signed Ledger result for '+i)
    const prior=state.tip,summary=await step(state)
    assert.equal(summary.stage,i)
    assert.equal(summary.next,digest(get(folder,'next')))
    epochs.push({stage:i,prior,tip:state.tip,summary:state.previous})
  }
  const rows=state.history.flatMap(t=>t.rows)
  independent([],rows)
  const plan={revision,cycle:state.key,epochs,inputs:rows.map(t=>[t.id,t.input,t.nodes])}
  const key=digest(plan),folder=join(home,'views',digest([state.key,revision]))
  return {key,folder,plan,state,rows}
}
export function controls(db,epochs=db.plan.epochs){
  const out=original('fit',[])
  for(const {stage,prior,tip} of epochs){
    const pack=panel(stage,prior,db.state.config.source)
    assert.equal(pack.tip,tip)
    out.push(...pack.controls)
  }
  return out
}
function validate(row,nodes){
  assert.equal(digest(nodes),row.nodes)
  assert.deepEqual(menu(nodes),row.events)
  return nodes
}
export async function rebuild(through=37,verify=false){
  const db=await approved(through)
  const {folder,rows,key,plan}=db
  const release=verify?()=>{}:lock(folder)
  try{
    const cache=join(folder,'menus')
    const input=controls(db)
    assert.equal(input.length,rows.length)
    let n=0
    for(const r of rows){
      const t=input.find(c=>c.id===r.id)
      assert.equal(digest(t.row),r.input)
      assert.equal(t.job.rival,'champion')
      const path=join(cache,r.id+'.json')
      const nodes=validate(r,!verify&&existsSync(path)?read(path):census(t.row))
      write(cache,r.id,nodes,verify)
      n+=nodes.length
    }
    write(folder,key,plan,verify)
    return {key,folder,roots:rows.length,menus:n}
  }finally{release()}
}
export async function views(through=37){
  const db=await approved(through)
  assert.deepEqual(get(db.folder,db.key),db.plan)
  const contexts=db.rows.map(r=>({id:r.id,nodes:validate(r,get(join(db.folder,'menus'),r.id))}))
  return {...db,contexts}
}
if(import.meta.main){
  const {values:v}=parseArgs({options:{through:{type:'string'},verify:{type:'boolean'}}})
  console.log(await rebuild(Number(v.through??37),v.verify))
}
