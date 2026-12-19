// Reconcile independently sealed search archives. Keep the earlier
// catalogue verifiable, including its original scope and exclusions.
import assert from 'node:assert/strict'
import {existsSync,readFileSync} from 'node:fs'
import {join} from 'node:path'
import {home,get,digest,save} from './mistvale-evolution-inlet-purse-data.mjs'
import {build,indexSeat} from './mistvale-evolution-inlet-frontier.mjs'

const revision=digest(readFileSync(new URL(import.meta.url),'utf8'))
const sources={
  salvo:'eda6e32771cfb0223d896f862885abb12af83ea1fac413c1cf5eec1bdfec649a',
  breach:'7ca90a97da367e671c5e69b446ac52e230e9377735218f35b3b61102aa5b0c2f',
  uncovered:'79809e681124f404de1939d322d87443ea25d75cb2d1ad6b0c04d90d2675a3fa',
  margin:'a0961ab2d3d9ceeb25d478be8971952fe8dc381bc52ba904a07a27f290706852'
}
const folder=k=>join(home,k==='margin'?'rally-margin':k,sources[k])
const root=join(home,'..','inlet-coverage')
function collect(max,requested,add){
  const pages=[]
  const salvo=folder('salvo'),panel=get(salvo,'plan'),s=get(salvo,'summary'),rows=get(salvo,'rows')
  assert.deepEqual([panel.split,digest(panel),s.key,s.hash],['search',sources.salvo,sources.salvo,digest(rows)])
  assert.deepEqual(rows.map(({index,i,seat,arm})=>({index,i,seat,arm})),panel.tasks)
  for(const t of rows)for(const arm of panel.variants)add(t,'salvo','rows',arm,t[arm].y,t[arm].link,t.old.y)
  pages.push(['salvo',digest(s)])
  let chain=sources.breach
  for(let index=194;index<=210;index++){
    const name='batch-'+index,b=get(folder('breach'),name),dir=join(folder('breach'),String(index),b.key)
    const plan=get(dir,'plan'),job=get(join(dir,b.id),'plan'),rows=get(join(dir,b.id),'rows')
    assert.deepEqual([plan.revision,plan.index,plan.split,plan.chain,digest(plan),job.key,digest(job),digest(rows)],
      [sources.breach,index,'search',chain,b.key,b.key,b.id,b.hash])
    assert.deepEqual(rows.map(({i,seat,arm,kind})=>({i,seat,arm,kind})),job.tasks)
    for(const t of rows)for(const [arm,y] of Object.entries(t.result)){
      if(arm!=='old')add(t,'breach',name,arm,y,t.files[arm],t.result.old)
    }
    chain=digest(b)
    pages.push(['breach',name,chain])
  }
  const counts={}
  for(const stream of ['uncovered','margin']){
    const dir=folder(stream),plan=get(dir,'plan')
    assert.deepEqual([plan.split,plan.revision],['search',sources[stream]])
    let chain=digest(plan),n=0
    const cap=stream==='margin'?max:plan.jobs.length
    const limit=requested?.[stream]??cap
    assert.ok(Number.isSafeInteger(limit)&&limit>=0&&limit<=cap)
    while(n<limit&&existsSync(join(dir,'map-'+(n+1)+'.json'))){
      const name='map-'+(++n),p=get(dir,name),d=join(dir,String(p.i)),meta=get(d,'plan')
      assert.deepEqual([p.chain,meta.chain,meta.split,digest(meta)],[chain,chain,'search',p.key])
      if(stream==='margin'){
        const rows=get(d,'rows')
        assert.equal(digest(rows),p.hash)
        for(const t of rows){
          assert.equal(t.i,p.i)
          if(t.links.margin!==t.links.base)add(t,stream,name,stream,t.results.margin,t.links.margin,t.results.base)
        }
      }else{
        const trials=p.labels.map(k=>get(d,k))
        assert.deepEqual([digest(trials),meta.map.i,plan.jobs[n-1].i],[p.hash,p.i,p.i])
        for(const t of trials){
          assert.equal(t.i,p.i)
          add(t,stream,name,t.label,t.after,t.link,t.before)
        }
      }
      chain=digest(p)
      pages.push([stream,name,chain])
    }
    counts[stream]=n
  }
  return {pages,counts}
}
export function summarize(records){
  const stats={maps:0,all:0,partial:0,none:0,seats:records.length,attempts:0,unique:0,wins:0,frontier:0,
    original:0,rescued:0,improved:0,pending:0}
  for(const rows of Object.values(Object.groupBy(records,t=>t.i))){
    stats.maps++
    const won=rows.filter(r=>r.frontier.length).length
    stats[!won?'none':won===rows.length?'all':'partial']++
    for(const t of rows){
      stats.attempts+=t.attempts.length
      stats.unique+=t.traces.length
      stats.wins+=t.traces.filter(y=>y.win).length
      stats.frontier+=t.frontier.length
      for(const k of ['original','rescued','improved'])stats[k]+=Number(t[k])
      stats.pending+=Number(!t.frontier.length)
    }
  }
  assert.equal(stats.seats,stats.pending+stats.original+stats.rescued)
  return stats
}
export function run(verifyKey){
  if(verifyKey)assert.match(verifyKey,/^[0-9a-f]{64}$/)
  const old=verifyKey?get(join(root,verifyKey),'plan'):null
  const parent=build(old?.parent),dir=join(home,'..','inlet-frontier',parent.key)
  const records=get(dir,'records'),bySeat=new Map(records.map(r=>[r.i+'/'+r.seat,r]))
  const extra=new Map()
  function add(t,stream,page,label,y,link,origin){
    const r=bySeat.get(t.i+'/'+t.seat)
    assert.ok(r&&link.length===64&&y.hash.length===64)
    assert.equal(y.win,y.winner===t.seat)
    const pending=extra.get(r)??[]
    assert.ok(r.traces.some(z=>z.hash===origin.hash)||pending.some(z=>z.y.hash===origin.hash))
    pending.push({stream,page,label,y,link})
    extra.set(r,pending)
  }
  const {pages,counts}=collect(parent.counts['rally-series'],old?.counts,add)
  for(const [r,more] of extra){
    const attempts=r.attempts.map(({hash,weight,...a})=>({...a,y:r.traces.find(y=>y.hash===hash)}))
    Object.assign(r,indexSeat([...attempts,...more]))
  }
  const plan={revision,sources,split:'search',usage:'offline-only',parent:parent.key,pages,counts}
  const key=digest(plan),out=join(root,key)
  if(verifyKey)assert.equal(verifyKey,key)
  const pending=records.filter(t=>!t.frontier.length).map(t=>[t.i,t.seat])
  const summary={key,parent:parent.key,counts,baseCounts:parent.counts,stats:summarize(records),
    records:digest(records),pending:digest(pending)}
  for(const [name,x] of Object.entries({plan,records,pending,summary}))save(out,name,x,!!verifyKey)
  return summary
}
if(import.meta.main)console.log(JSON.stringify(run(process.argv[2])))
