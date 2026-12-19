// Search the full residual training set, including seats with no options.
// Only independently replayed wins may enter the monotone coverage book.
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {parseArgs} from 'node:util'
import {setTimeout as delay} from 'node:timers/promises'
import {workerData,isMainThread} from 'node:worker_threads'
import {digest,read,save} from './mistvale-v13-auto-jobs.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {batch} from './mistvale-parallel.mjs'
import {packed,compress,version} from './mistvale-evolution-jobs.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {installRankCache} from './mistvale-evolution-rank-cache.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {hard} from './mistvale-evolution-fork-hard.mjs'
import {bestIndex} from './mistvale-evolution-fork-order.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {dir as previous} from './mistvale-evolution-observe-search.mjs'
import {folder,loadFrozen,dir as training} from './mistvale-evolution-horizon-fit.mjs'
import {sequence,forecast,windows,prioritize,playWindows,validateWindow} from './mistvale-evolution-horizon-windows.mjs'

const cutoff='8ab1552c6b4a1441e0ea30ddb8a3f1be7f9fa3b6faa2b14594184a9a56829789'
const snapshot=join(previous,'rescue','44ad8209edaa270e23c0ebfec971b423df08e3e4a46838217a4833d3dd5f4072',
  'history',cutoff+'.json')
const revision=version([import.meta.url,...['horizon-windows','fork-order','fork-hard',
  'horizon-fit','observe-window'].map(n=>'mistvale-evolution-'+n+'.mjs')])
// Keep paths short enough for Windows applications with legacy path limits.
export const dir=join(previous,'windows',digest([training.split(/[\\/]/).at(-1),revision]))
const tag='horizon-recovery/'
const file=key=>join(dir,'games',key+'.json.gz')
function loadParent(t,j){
  if(!j)return t.base
  const entry=t.history[j],{link,data}=packed(file(entry.input))
  assert.equal(link,entry.link)
  assert.equal(link,digest([entry.input,data]))
  return {...data,win:entry.result.win}
}

export function parents(history,step){
  const best=bestIndex(history)
  const newest=history.map((_,i)=>i).reverse()
  if(history[best].result.win)return [...new Set([best,...newest])]
  return [...new Set(step%3===0?[0,...newest]:[...newest,0])]
}

function choose(M,t,step,search){
  const tried=new Set(t.history.map(h=>sequence(h.steps)))
  const ratings=forecast(M,t,search)
  for(const parent of parents(t.history,step)){
    const base=loadParent(t,parent),record={base,proof:t.proof}
    const previous=t.history[parent].steps
    const last=base.edits?.at(-1)?.round??0
    const points=windows(M,record,last)
    const queue=prioritize(points,previous,tried,ratings,step)
    if(!queue.length)continue
    const [pick]=queue
    const alternatives=queue.map(({from,arm,offset,depth,rating,risk,value})=>({from,arm,offset,depth,rating,risk,value}))
    return {parent,pick,alternatives,losses:points.losses}
  }
}

function attempt(M,{t,key,step,search,locked}){
  const chosen=choose(M,t,step,search)
  if(!chosen)return null
  const {parent,pick}=chosen,{steps}=pick,base=loadParent(t,parent)
  const input=digest([key,t.id,t.origin,base.hash,steps])
  if(!existsSync(file(input))){
    assert.ok(!locked,'Incomplete sealed search')
    const data=playWindows(M,t.proof,steps)
    validateWindow(base,t.proof.row.seat,pick,data)
    compress(file(input),{link:digest([input,data]),data})
  }
  const {link,data}=packed(file(input))
  assert.equal(link,digest([input,data]))
  const result=validateWindow(base,t.proof.row.seat,pick,data)
  return {id:t.id,input,link,result,steps,edits:data.edits,...chosen}
}
if(workerData?.startsWith?.(tag)){
  const M=runtime()
  installKnownForts(M)
  const check=workerData===tag+'check'
  if(!check)installRankCache(M)
  await batch(new URL(import.meta.url),workerData,null,job=>{
    if(!check)return attempt(M,job)
    const {entry,proof}=job
    const data=playWindows(M,proof,entry.steps)
    assert.equal(digest([entry.input,data]),entry.link)
    assert.equal(data.result.winner,proof.row.seat)
    return entry.link
  })
}

export async function recover({until=4,threads=3,verify=false,replay=false,follow=false}={}){
  assert.ok(Number.isInteger(until)&&until>=1&&until<=6&&Number.isInteger(threads)&&threads>0&&threads<=16)
  const release=verify?()=>{}:lock(dir)
  try{
    const book=read(snapshot)
    assert.equal(digest(book),cutoff)
    assert.equal(book.won+book.remaining.length,1024)
    const cohort=hard(),rows=cohort.rows.filter(t=>book.remaining.includes(t.id))
    assert.equal(rows.length,book.remaining.length)
    assert.equal(new Set(rows.map(t=>t.id)).size,rows.length)
    for(const t of rows)t.history=[{steps:[],result:terminal(t.base,t.proof.row.seat)}]
    const plan={revision,cutoff,source:cohort.key,ids:rows.map(t=>[t.id,t.origin])}
    write(dir,'plan',plan,verify)
    console.log(JSON.stringify({dir,maps:rows.length,base:book.won}))
    const run=(mode,tasks)=>batch(new URL(import.meta.url),tag+mode,tasks,null,threads)
    let prev=digest(plan),attempts=0,improvements=0,completed=0
    for(let step=1;step<=until;step++){
      const n=4*step
      if(follow&&!verify)while(!existsSync(join(folder(n),'summary.json')))await delay(15000)
      const {summary,search}=loadFrozen(n)
      assert.ok(rows.every(t=>!summary.terrains.includes(t.base.terrain)),'Training map overlap')
      const key=digest([digest(plan),step,summary.search])
      for(let start=0;start<rows.length;start+=8){
        const group=start/8,label='step-'+step+'-'+group
        const cohort=rows.slice(start,start+8)
        const locked=verify||existsSync(join(dir,label+'.json'))
        const results=await run('try',cohort.map(t=>({key,t,step,search,locked})))
        const confirmations=[],newWins=[],improved=[]
        for(const [i,t] of cohort.entries()){
          const entry=results[i]
          if(!entry)continue
          assert.equal(t.id,entry.id)
          assert.ok(!t.history.some(h=>sequence(h.steps)===sequence(entry.steps)))
          attempts++
          const old=t.history[bestIndex(t.history)]
          t.history.push(entry)
          if(!entry.result.win)continue
          confirmations.push({proof:t.proof,entry})
          if(t.history[bestIndex(t.history)]!==old)
            (old.result.win?improved:newWins).push(t.id)
        }
        const confirmed=confirmations.map(c=>c.entry.link)
        if(confirmed.length&&(!locked||replay))assert.deepEqual(await run('check',confirmations),confirmed)
        const record={prev,key,step,group,n,results,confirmed,newWins,improved}
        write(dir,label,record,locked)
        prev=digest(record)
        const wins=rows.map(t=>t.history[bestIndex(t.history)]).filter(e=>e.result.win)
        const remaining=book.remaining.filter(id=>!wins.some(e=>e.id===id))
        improvements+=improved.length
        completed+=cohort.length
        const stats={step,group,n,completed,attempts,improvements,newWins,improved,won:1024-remaining.length}
        const library=wins.map(({id,input,link,result,steps,edits})=>({id,input,link,result,steps,edits}))
        const status={cutoff,prev,stats,remaining,library}
        write(join(dir,'history'),digest(status),status,verify)
        if(!verify){
          const latest=join(dir,'latest.json')
          if(!existsSync(latest)||read(latest).stats.completed<completed)save(latest,status)
        }
        console.log(JSON.stringify(stats))
      }
    }
  }finally{release()}
}
if(isMainThread&&import.meta.main){
  const {values:v}=parseArgs({options:{until:{type:'string'},threads:{type:'string'},
    verify:{type:'boolean'},replay:{type:'boolean'},follow:{type:'boolean'}}})
  for(const k of ['threads','until'])if(k in v)v[k]=Number(v[k])
  await recover(v)
}
