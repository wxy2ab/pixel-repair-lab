// Allow only the active signed SEARCH producers to be replayed here.
import assert from 'node:assert/strict'
import {join,basename} from 'node:path'
import {readdirSync,existsSync} from 'node:fs'
import {setPriority,constants} from 'node:os'
import {get,home} from './mistvale-evolution-inlet-purse-data.mjs'
const allowed=new Set(['ladder-climb','ladder-loop','rung-stop','rung-loop'])
export function validate(lane,key,n){
  assert.ok(allowed.has(lane))
  assert.match(key,/^[a-f0-9]{64}$/)
  assert.ok(Number.isSafeInteger(n)&&n>0&&n<=36000)
}
export async function preflight(lane,key,n){
  validate(lane,key,n)
  const {root,run}=await import('./mistvale-evolution-inlet-'+lane+'.mjs')
  assert.equal(root,join(home,lane,key),'Changed training code')
  const plan=get(root,'plan')
  assert.deepEqual([plan.split,plan.revision],['search',basename(root)])
  const count=()=>readdirSync(root).filter(t=>/^closed-\d+\.json$/.test(t)).length
  assert.equal(count(),n)
  assert.ok(!existsSync(join(root,'STOP')))
  await run('verify',n)
  assert.equal(count(),n)
  console.log(JSON.stringify({lane,key,n,verified:true}))
}
if(import.meta.main){
  setPriority(0,constants.priority.PRIORITY_LOW)
  await preflight(process.argv[2],process.argv[3],Number(process.argv[4]))
}
