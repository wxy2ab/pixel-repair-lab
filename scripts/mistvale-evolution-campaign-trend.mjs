// Read only committed, hash-linked stages. An unpromoted challenger's loss
// never mutates the champion. Report a signal for a separate cold-start
// experiment, without relabeling the live champion or deleting checkpoints.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {parseArgs} from 'node:util'
import {read,stagePath,digest} from './mistvale-v13-auto-jobs.mjs'
import {root} from './mistvale-evolution-jobs.mjs'

export function signTest(a,b){
  const n=a+b
  if(!n)return 1
  let tail=0,term=2**(-n)
  for(let i=0;i<=Math.min(a,b);i++){
    tail+=term
    term*=(n-i)/(i+1)
  }
  return Math.min(1,2*tail)
}
function totals(rows){
  const sum=f=>rows.reduce((s,t)=>s+f(t),0)
  const gained=sum(t=>t.gate.gained),lost=sum(t=>t.gate.lost)
  const base=sum(t=>t.wins[0]),candidate=sum(t=>t.wins[1])
  assert.equal(gained-lost,candidate-base)
  return {from:rows[0].stage,to:rows.at(-1).stage,games:sum(t=>t.evalMaps),base,candidate,gained,lost,
    pairedP:signTest(gained,lost)}
}
export function review(rows,width=3){
  assert.ok(Number.isInteger(width)&&width>0&&rows.length)
  const latest=rows.at(-1)
  const era=rows.slice(rows.findLastIndex(t=>t.promote)+1)
  const windows=[]
  for(let end=era.length;end>=width&&windows.length<2;end-=width)
    windows.unshift(totals(era.slice(end-width,end)))
  // An exploratory diagnostic only. Stages use different challengers.
  const repeated=windows.length===2&&windows.every(t=>t.pairedP<.05&&t.candidate<t.base)
  return {stages:rows.length,champion:latest.champion,planner:latest.planner.active,
    sincePromotion:era.length,recent:totals(rows.slice(-width)),windows,
    considerColdComparison:repeated,latest:totals([latest])}
}
export function river(){
  const dir=join(root,'training/mistvale/evolution/river')
  const config=read(join(dir,'config.json')),rows=[]
  for(let stage=1;;stage++){
    const folder=stagePath(dir,stage),file=join(folder,'summary.json')
    if(!existsSync(file))break
    const t=read(file)
    assert.equal(t.stage,stage)
    if(rows.length)assert.equal(t.hashes.prev,digest(rows.at(-1)))
    assert.equal(digest(read(join(folder,'model.json'))),t.hashes.model)
    assert.equal(t.wins[1]-t.wins[0],t.gate.gained-t.gate.lost)
    rows.push(t)
  }
  return {rows,...review(rows,config.patience)}
}
if(import.meta.main){
  parseArgs({options:{}})
  const {rows,...trend}=river()
  console.log(JSON.stringify(trend))
}
