// Preserve the original 78 physical assignments independently of any later
// improvements. Subsequent experiments may read roots without a new replay.
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {parseArgs} from 'node:util'
import {workerData,isMainThread} from 'node:worker_threads'
import {digest,read} from './mistvale-v13-auto-jobs.mjs'
import {version,compress,packed} from './mistvale-evolution-jobs.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {batch} from './mistvale-parallel.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {book,controls,cutoff,home} from './mistvale-evolution-duel-book.mjs'
import {readGames,evaluate} from './mistvale-evolution-duel-games.mjs'
import {dir as opening} from './mistvale-evolution-duel-opening.mjs'
import {dir as prior} from './mistvale-evolution-race-recover.mjs'

export const dir=join(home,'pursuit',cutoff)
const file=join(dir,'roots.json.gz')
const json=(folder,name)=>read(join(folder,name+'.json'))
const originalBook='7b07046b5dafd1617f030aca52a9bae2505a3224f6e123f22789d6a6d4808ee9'
function baseline(){
  const receipt=json(join(prior,'history'),cutoff)
  assert.equal(digest(receipt),cutoff)
  assert.equal(receipt.stats.won,946)
  assert.equal(receipt.remaining.length,78)
  assert.equal(new Set(receipt.remaining).size,78)
  const b=book('hard')
  assert.equal(b.hash,originalBook)
  assert.deepEqual(b.rows.map(t=>t.id),receipt.remaining)
  return b
}
function checkRoots(db,b){
  assert.equal(db.key,b.plan.key)
  assert.equal(db.rows.length,b.rows.length)
  for(const [j,r] of db.rows.entries()){
    const {id,stage,i,proof,base}=r,{seat,rival,terrain,config}=proof.row,t=b.rows[j]
    assert.equal(id,stage+'-'+i)
    assert.equal(proof.row.i,i)
    assert.deepEqual([id,i,seat,rival,terrain,config.races.length],
      [t.id,t.i,t.seat,t.rival,t.terrain,t.players])
    assert.equal(base.terrain,terrain)
    assert.equal(proof.hash,base.hash)
    assert.equal(base.win,false)
    assert.equal(t.original.win,false)
    assert.deepEqual(terminal(base,seat),t.original)
  }
  assert.equal(new Set(db.rows.map(r=>r.base.terrain)).size,78)
  const hash=digest(db)
  assert.equal(hash,'56cda22279537847c75987ee81906437365c70bace89e6e7a9fede41835b8fd0')
  return {cutoff,book:b.hash,key:db.key,count:db.rows.length,hash}
}
export function roots(){
  const db=packed(file),receipt=checkRoots(db,baseline())
  assert.deepEqual(receipt,json(dir,'roots'))
  return db
}
export function cacheRoots(){
  const release=lock(dir)
  try{
    const b=baseline()
    if(!existsSync(file)){
      assert.ok(!existsSync(join(dir,'roots.json')),'Missing sealed roots')
      const db=controls('hard')
      checkRoots(db,b)
      compress(file,db)
    }
    const receipt=checkRoots(packed(file),b)
    write(dir,'roots',receipt)
    return receipt
  }finally{release()}
}

const revision=version([import.meta.url,'mistvale-evolution-duel-book.mjs',
  'mistvale-evolution-duel-games.mjs','mistvale-evolution-duel-opening.mjs',
  'mistvale-evolution-fork-chain.mjs','mistvale-evolution-known-forts.mjs'])
const tag='duel-pursuit/'+revision
const pairReceipt='d7ced76618a54e0eaf7252182d8892b5c9e8abc292f59d5e7d5097919408a4aa'
const openingReceipt='09d63c9eb68987ba52a674c15e094670cfe9dfc8aafda49b0574bce6bfd3a176'

function sources(){
  const pair=readGames('hard'),b=pair.b
  assert.equal(b.hash,originalBook)
  assert.equal(digest(pair.receipt),pairReceipt)
  const main=b.rows.flatMap((t,j)=>t.events.length?[j]:[])
  const rest=b.rows.filter(t=>!t.events.length).map(t=>t.id)
  assert.deepEqual(pair.rows.map(r=>r.j),main)
  const opt=json(opening,'plan'),extra=json(opening,'summary')
  assert.equal(extra.plan,digest(opt))
  assert.equal(opt.source,b.hash)
  assert.deepEqual(opt.ids,rest)
  assert.deepEqual(extra.rows.map(t=>t.id),rest)
  assert.equal(digest(extra),openingReceipt)
  assert.equal(extra.attempts,extra.rows.reduce((n,t)=>n+t.rows.length,0))
  assert.deepEqual(extra.wins,extra.rows.filter(t=>t.rows.some(h=>h.result.win)).map(t=>t.id))
  const plan={revision,cutoff,book:b.hash,roots:digest(json(dir,'roots')),
    paired:pairReceipt,opening:openingReceipt}
  return {pair,extra,plan}
}

// Never let the evaluator regenerate a missing source. Every trial, even
// a duplicate or a loss, must have a correct chain, prefix and terminal.
function collect(db,{pair,extra}){
  const cases=db.rows.map(({id},j)=>({id,j,history:[]})),jobs=[]
  function append(j,source,point,arm,path,expected){
    const record=db.rows[j],entry=cases[j],chain=[{point,arm}]
    const checked=evaluate(null,record,chain,path,true)
    assert.deepEqual(checked,expected)
    assert.equal(checked.result.issued,point.options[arm].length)
    assert.ok(!entry.history.some(h=>h.input===checked.input))
    entry.history.push({source,chain,...checked})
    if(checked.result.win)jobs.push({record,chain,path,expected})
  }
  for(const r of pair.rows){
    const {j}=r,t=pair.b.rows[j]
    assert.deepEqual([r.id,r.i,r.seat,r.players,r.terrain,r.original],
      [t.id,t.i,t.seat,t.players,t.terrain,t.original])
    const {point}=t.events[0]
    assert.deepEqual(point.options.reset,[point.original])
    assert.notDeepEqual(point.options.matrix,point.options.reset)
    for(const arm of ['matrix','reset']){
      const path=join(pair.dir,'traces',j+'-'+arm+'.json.gz')
      const input=digest([t.original.hash,db.rows[j].proof,[{point,arm}]])
      append(j,'duel',point,arm,path,{input,link:r.links[arm],result:r[arm]})
    }
  }
  for(const t of extra.rows){
    const j=cases.findIndex(r=>r.id===t.id)
    assert.ok(j>=0&&!pair.b.rows[j].events.length)
    for(const {point,arm,...expected} of t.rows){
      const path=join(opening,'games',t.id+'-'+point.offset+'-'+arm+'.json.gz')
      append(j,'opening',point,arm,path,expected)
    }
  }
  return {rows:cases,jobs}
}

// Assign each first success to one arm in frozen source order. Additional
// winning lines are retained in the history, never counted as new maps.
export function tally(ids,rows,confirmed,previous=946){
  assert.deepEqual(rows.map(t=>t.id),ids)
  assert.equal(new Set(ids).size,ids.length)
  const table={},newWins=[],remaining=[],library=[],links=[]
  const summary=()=>({attempts:0,wins:0,first:0,actions:0})
  const total=summary(),bySource={duel:summary(),opening:summary()}
  for(const {id,j,history} of rows){
    let solved=false
    for(const t of history){
      const {source,chain,result,link}=t,arm=chain[0].arm
      assert.ok(Object.hasOwn(bySource,source))
      const counters=[total,bySource[source],table[arm]??=summary()]
      for(const c of counters){
        c.attempts++
        c.actions+=result.actions
        if(result.win)c.wins++
        if(result.win&&!solved)c.first++
      }
      if(!result.win)continue
      links.push(link)
      if(!solved){
        solved=true
        newWins.push(id)
        library.push({id,j,...t})
      }
    }
    if(!solved)remaining.push(id)
  }
  assert.equal(new Set(links).size,links.length)
  assert.deepEqual([...confirmed].sort(),[...links].sort(),'Missing uncached win replay')
  assert.equal(total.first,newWins.length)
  assert.equal(ids.length,newWins.length+remaining.length)
  const stats={previous,won:previous+newWins.length,eligible:ids.length,remaining:remaining.length,
    ...total,bySource,byArm:table}
  return {stats,newWins,remaining,library,confirmed:links}
}

if(workerData===tag){
  const M=runtime()
  installKnownForts(M)
  await batch(new URL(import.meta.url),tag,null,({record,chain,path,expected})=>{
    const actual=evaluate(M,record,chain,path,true,true)
    assert.deepEqual(actual,expected)
    assert.equal(actual.result.winner,record.proof.row.seat)
    return actual.link
  })
}
function describe(plan,rows,confirmed){
  const receipt=json(join(prior,'history'),cutoff)
  assert.equal(digest(receipt),cutoff)
  const result=tally(receipt.remaining,rows,confirmed,receipt.stats.won)
  assert.equal(result.stats.won+result.remaining.length,1024)
  return {plan:digest(plan),hash:digest(rows),...result}
}
export function readPursuit(){
  const {plan}=sources(),rows=json(dir,'rows'),summary=json(dir,'summary')
  assert.deepEqual(json(dir,'plan'),plan)
  assert.deepEqual(summary,describe(plan,rows,summary.confirmed))
  return {dir,plan,rows,summary,remaining:summary.remaining,library:summary.library}
}
export async function run({verify=false,threads=2}={}){
  assert.ok(Number.isSafeInteger(threads)&&threads>=1&&threads<=2)
  if(!verify&&!existsSync(join(dir,'roots.json')))cacheRoots()
  const db=roots(),input=sources(),{plan}=input
  const locked=verify||existsSync(join(dir,'summary.json'))
  const release=locked?()=>{}:lock(dir)
  try{
    const {rows,jobs}=collect(db,input)
    console.log(JSON.stringify({dir,controls:db.rows.length,replay:jobs.length,threads}))
    const confirmed=await batch(new URL(import.meta.url),tag,jobs,null,threads)
    const summary=describe(plan,rows,confirmed)
    write(dir,'plan',plan,locked)
    write(dir,'rows',rows,locked)
    write(dir,'summary',summary,locked)
    const out=readPursuit()
    console.log(JSON.stringify({digest:digest(summary),...summary.stats,newWins:summary.newWins}))
    return out
  }finally{release()}
}
if(isMainThread&&import.meta.main){
  const {values:v}=parseArgs({options:{threads:{type:'string'},verify:{type:'boolean'}}})
  if(v.threads!==undefined)v.threads=Number(v.threads)
  await run(v)
}
