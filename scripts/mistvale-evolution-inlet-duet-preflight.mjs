// Validate an existing SEARCH run in the original, read-only verify mode.
// This module never takes a writer lock, removes a file or launches a job.
import assert from 'node:assert/strict'
import {constants,setPriority} from 'node:os'
import {join,dirname} from 'node:path'
import {readdirSync,readFileSync,existsSync,lstatSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {home,get} from './mistvale-evolution-inlet-purse-data.mjs'

const allowed=new Set(['stance-loop','stance-space-train','duet-loop','duet-second-loop',
  'duet-recall','duet-guard','duet-caution','duet-survival','rung-credit','rung-retain','rung-budget'])
const interval=lane=>['duet-recall','duet-guard'].includes(lane)?10:1
const keyPattern=/^[0-9a-f]{64}$/
export function validate(lane,key,n,planHash,storeKey){
  assert.ok(allowed.has(lane),'Unsupported SEARCH worker')
  assert.match(key,keyPattern)
  assert.match(planHash,keyPattern)
  if(lane==='stance-loop')assert.match(storeKey,keyPattern)
  else assert.equal(storeKey,'-')
  assert.ok(Number.isSafeInteger(n)&&n>0&&n<36000&&n%interval(lane)===0)
}
export function prefix(lane,n,files){
  const step=interval(lane),tag=step===10?'checked-':'closed-'
  const names=new Set(files.filter(f=>/^(checked|closed)-.*\.json$/i.test(f)))
  assert.equal(names.size,n/step,'Commit count changed')
  for(let k=step;k<=n;k+=step)assert.ok(names.has(tag+(k-1)+'.json'),'Non-contiguous prefix')
}
function checkDirectory(dir){
  for(const path of [dir,dirname(dir),home,join(home,'duet-watch')]){
    assert.ok(!lstatSync(path).isSymbolicLink())
    for(const flag of ['STOP','pause'])assert.ok(!existsSync(join(path,flag)),'Stop requested')
  }
  assert.ok(!existsSync(join(dir,'trainer.pid')),'Writer lock present')
}
export async function preflight(lane,key,n,planHash,storeKey){
  validate(lane,key,n,planHash,storeKey)
  const {root,run}=await import('./mistvale-evolution-inlet-'+lane+'.mjs')
  assert.equal(root,join(home,lane==='stance-space-train'?'stance-space':lane,key),'Version changed')
  const {root:upstream,setup}=await import('./mistvale-evolution-inlet-rung-loop.mjs')
  assert.deepEqual(get(upstream,'plan'),setup(),'Changed game environment')
  const {store}=await import('./mistvale-evolution-inlet-stance-play.mjs')
  function inspect(){
    checkDirectory(root)
    if(lane==='stance-loop'){
      assert.equal(store,join(home,'stance-play',storeKey))
      checkDirectory(store)
    }
    const content=readFileSync(join(root,'plan.json'))
    assert.equal(createHash('sha256').update(content).digest('hex'),planHash)
    const p=JSON.parse(content)
    assert.deepEqual([p.split,p.revision],['search',key])
    if(interval(lane)===10)assert.equal(p.interval,10)
    if(p.limit!==undefined)assert.ok(n<p.limit)
    prefix(lane,n,readdirSync(root))
  }
  inspect()
  await run('verify',n)
  inspect()
  console.log(['verified',lane,key,n,planHash,storeKey].join(' '))
}
if(import.meta.main){
  setPriority(0,constants.priority.PRIORITY_LOW)
  const [lane,key,count,hash,store]=process.argv.slice(2)
  if(lane==='--test'){
    const k='a'.repeat(64)
    validate('stance-loop',k,1,k,k)
    validate('duet-survival',k,11,k,'-')
    for(const bad of ['ladder-loop','rung-stop','duet-guard-web','../duet-loop','ladder-arena','quota-study'])
      assert.throws(()=>validate(bad,k,10,k,'-'))
    assert.throws(()=>validate('stance-loop',k,1,k,'-'))
    assert.throws(()=>validate('stance-space-train','../',1,k,'-'))
    assert.throws(()=>validate('duet-guard',k,11,k,'-'))
    assert.throws(()=>validate('rung-credit',k,0,k,'-'))
    prefix('duet-recall',20,['checked-9.json','plan.json','checked-19.json'])
    prefix('stance-loop',2,['closed-1.json','closed-0.json'])
    assert.throws(()=>prefix('duet-guard',10,['closed-9.json']))
    assert.throws(()=>prefix('duet-loop',2,['closed-0.json','closed-2.json']))
    console.log('SEARCH preflight test passed')
  }else await preflight(lane,key,Number(count),hash,store)
}
