// Rescore existing paired search prefixes at several caps. A branch must
// finish to count. Never skip an expensive branch or reuse its later work.
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {parseArgs} from 'node:util'
import {digest,read,save,stagePath} from './mistvale-v13-auto-jobs.mjs'
import {evaluate} from './mistvale-v13-auto-gate.mjs'
import {packed,root,version} from './mistvale-evolution-jobs.mjs'
import {plannerGate} from './mistvale-evolution-strategy.mjs'

export function prefixResult(path,cap){
  assert.ok(cap===Infinity||Number.isSafeInteger(cap)&&cap>=0)
  let actions=0,branches=0,unchanged=0,outcome=path.root,turningPoint=null
  for(const [i,t] of path.trials.entries()){
    assert.ok(Number.isSafeInteger(t.cost.actions)&&t.cost.actions>=0)
    if(actions+t.cost.actions>cap)break
    assert.equal(t.before,outcome.score)
    actions+=t.cost.actions
    branches++
    if(t.after.hash===outcome.hash)unchanged++
    if(t.accepted){
      if(t.after.win&&!outcome.win)turningPoint={branch:i+1,kind:t.kind,round:t.round,
        from:t.natural?.name??t.b.name,to:t.a.name}
      outcome=t.after
    }
  }
  return {actions,branches,unchanged,outcome,turningPoint}
}
export function rescore(rows,budget,fraction){
  const cost=()=>({actions:0,branches:0,unchanged:0})
  const work={base:cost(),candidate:cost()},changes=[],pairs=[]
  for(const r of rows)if(r.probe){
    assert.ok(r.config.seed>0&&r.config.seed<0x80000000)
    assert.equal(r.root.hash,r.probe.root.hash)
    assert.equal(r.cost.branches,r.probe.cost.branches)
    assert.ok(r.cost.branches<=budget)
    const cap=fraction===null?Infinity:Math.ceil(r.rootCost.actions*budget*fraction)
    const a=prefixResult(r,cap),b=prefixResult(r.probe,cap)
    for(const k in work.base){
      work.base[k]+=a[k]
      work.candidate[k]+=b[k]
    }
    const base=a.outcome,candidate=b.outcome
    if(base.win!==candidate.win)changes.push({i:r.i,sides:r.config.sides,rival:r.rival,
      gain:candidate.win?1:-1,base:a.turningPoint,candidate:b.turningPoint})
    pairs.push({seed:r.config.seed,seat:r.seat,base,candidate})
  }
  assert.ok(pairs.length)
  return {fraction,work,changes,gate:evaluate(pairs)}
}
export function audit(stage,verify=false){
  assert.ok(Number.isSafeInteger(stage)&&stage>=1&&stage<=65535)
  const src=join(root,'training/mistvale/evolution/river')
  const path=stagePath(src,stage),book=read(join(path,'summary.json'))
  const {budget}=read(join(src,'config.json'))
  const rows=Array.from({length:book.maps},(_,i)=>{
    const {row,hash}=packed(join(path,'search',i+'.json.gz'))
    assert.equal(row.i,i)
    assert.equal(digest(row),hash)
    return row
  })
  assert.equal(digest(rows),book.hashes.search)
  const gate=plannerGate(rows,budget)
  assert.deepEqual(gate,book.planner.test)
  const {work,...original}=gate
  const results=[.25,.5,.75,1,null].map(f=>rescore(rows,budget,f))
  const main=results[2],all=results.at(-1)
  assert.deepEqual(main.gate,original)
  for(const side of ['base','candidate']){
    assert.equal(main.work[side].actions,work[side+'Used'])
    assert.equal(all.work[side].actions,work[side])
  }
  const data={stage,budget,experiment:digest(book),source:version(['mistvale-evolution-budget-audit.mjs',
    'mistvale-evolution-strategy.mjs','mistvale-v13-auto-gate.mjs']),results}
  const file=join(src,'..','budget-audit','stage-'+String(stage).padStart(6,'0')+'.json')
  if(verify||existsSync(file))assert.equal(digest(read(file)),digest(data),'Budget audit differs')
  else save(file,data)
  return data
}
if(import.meta.main){
  const {values:v}=parseArgs({options:{stage:{type:'string'},verify:{type:'boolean'}}})
  const {results}=audit(Number(v.stage??3),v.verify)
  console.table(results.map(({fraction,gate:g,work:w})=>({fraction,
    base:g.base.wins,candidate:g.candidate.wins,gained:g.gained,lost:g.lost,
    baseActions:w.base.actions,candidateActions:w.candidate.actions})))
}
