// A single-process, read-only check of a real source tree and a short
// matched comparison of the fingerprint input path. No jobs are submitted.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {basename,join} from 'node:path'
import {createHash} from 'node:crypto'
import {performance} from 'node:perf_hooks'
import {stats,release} from './mistvale-evolution-input-cache.mjs'

const hash=values=>createHash('sha256').update(JSON.stringify(values)).digest('hex')
const file=name=>new URL(name,import.meta.url)
const raw=name=>readFileSync(file(name),'utf8').replaceAll('\r\n','\n')
function direct(name,tree=new Map()){
  if(tree.has(name))return tree
  const text=raw(name)
  tree.set(name,text)
  for(const match of text.matchAll(/(?:from\s*|import\s*)['"]\.\/(mistvale-[a-z0-9-]+\.mjs)['"]/g))
    direct(match[1],tree)
  return tree
}
async function replay(){
  const {root}=await import('./mistvale-evolution-inlet-grid.mjs')
  const {get}=await import('./mistvale-evolution-cairn-arena.mjs')
  const {artifact}=await import('./mistvale-evolution-inlet-grid-snap.mjs')
  const {native,check}=await import('./mistvale-evolution-toll-eval-control.mjs')
  const {terminal}=await import('./mistvale-evolution-fork-play.mjs')
  const {grid,hash:rowHash}=get(root,'batch-194'),dir=join(root,'194',grid)
  const plan=get(dir,'plan'),rows=get(dir,'rows')
  assert.deepEqual([plan.config.split,plan.index,hash(plan),hash(rows)],['search',194,grid,rowHash])
  const i=6985,seat=0,arm='caravan',map=plan.maps.find(t=>t.i===i)
  const j=rows.findIndex(t=>t.i===i&&t.seat===seat)
  const {one,receipt,link}=artifact({plan,grid,dir},j,arm)
  assert.equal(link,rows[j].links[arm])
  assert.deepEqual(check(native(),map,one,seat),receipt)
  assert.deepEqual(terminal(one.data,seat),rows[j].results[arm])
  return {index:194,i,seat,arm,actions:one.data.trace.length,trace:one.data.hash}
}
export async function compare(withReplay=false){
  assert.doesNotMatch([process.env.NODE_OPTIONS,...process.execArgv].join(' '),/mistvale-v13-fast/)
  const name='mistvale-evolution-inlet-bourse.mjs',t0=performance.now()
  const {root}=await import('./mistvale-evolution-inlet-bourse.mjs')
  const elapsedMs=Math.round(performance.now()-t0),startup=stats()
  assert.ok(startup.reused>0)
  const {version}=await import('./mistvale-evolution-jobs.mjs')
  const {sources}=await import('./mistvale-evolution-toll-eval-control.mjs')
  const tree=direct(name),names=[...tree.keys()],expected=hash([...tree.values()])
  assert.deepEqual([...sources(name)],names)
  assert.equal(version(names),expected)
  assert.equal(basename(root),expected)
  // Alternate the order. Each block includes an empty pool on entry.
  const subset=names.slice(0,32),target=hash(subset.map(n=>tree.get(n)))
  const timings=[]
  for(const mode of ['native','shared','shared','native']){
    release()
    const a=stats(),start=performance.now()
    for(let j=0;j<8;j++)assert.equal(mode==='native'?hash(subset.map(raw)):version(subset),target)
    const b=stats()
    timings.push({mode,ms:+(performance.now()-start).toFixed(2),loaded:b.loaded-a.loaded,reused:b.reused-a.reused})
  }
  release()
  return {node:process.version,entry:name,elapsedMs,files:names.length,revision:expected,startup,
    benchmark:{files:subset.length,passes:8,timings},replay:withReplay?await replay():undefined}
}
if(import.meta.main)console.log(JSON.stringify(await compare(process.argv.includes('--replay')),null,2))
