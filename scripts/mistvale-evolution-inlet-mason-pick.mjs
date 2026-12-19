// Freeze positions before reading any selected seat's outcome or strategy.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {version,root} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {get} from './mistvale-evolution-cairn-arena.mjs'

const source='00b79f566f8269b1d780da5e0ba0ea244e303a6dd0bc2dcc10f37122075762f9'
export const dest=join(root,'training/mistvale/evolution/inlet-mason')
export function pick(cases){
  const pool=cases.map(({i,index,seat,group,link,w})=>({i,index,seat,group,link,w}))
    .filter(t=>t.index>=184&&t.index<=193&&t.w?.built===6&&t.w?.round===7&&t.w.ready)
    .sort((a,b)=>a.index-b.index||a.i-b.i||a.seat-b.seat)
  const seats=[...Map.groupBy(pool,t=>t.index)].map(([,a])=>a[0])
  return {pool,seats}
}
export function selection(){
  const d=join(dest,'../inlet-foundry-history',source)
  const input=get(d,'plan'),cases=get(d,'cases'),s=get(d,'summary')
  assert.deepEqual([digest(input),input.split,digest(cases),cases.length],[source,'search',s.caseHash,720])
  const selected=pick(cases)
  assert.deepEqual([selected.pool.length,selected.seats.length],[120,10])
  const plan={split:'search',revision:version([import.meta.url]),source,hash:s.caseHash,
    rule:'R6 hall and R7 caravan citadel. Smallest map number and seat per batch. No outcome or player count filter.',
    ...selected}
  const key=digest(plan),dir=join(dest,'selection',key)
  return {plan,key,dir}
}
if(import.meta.main){
  const {plan,key,dir}=selection()
  write(dir,'plan',plan,process.argv.includes('--verify')||existsSync(join(dir,'plan.json')))
  console.log(JSON.stringify({key,seats:plan.seats.map(t=>[t.i,t.seat,t.group])}))
}
