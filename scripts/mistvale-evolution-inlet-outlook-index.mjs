// Materialize the fixed forward results and only whole, sealed replay
// passes. The comparison of all fixed pairs is a retrospective diagnostic.
import assert from 'node:assert/strict'
import {join,relative} from 'node:path'
import {readFileSync,existsSync} from 'node:fs'
import {setTimeout as wait} from 'node:timers/promises'
import {verified} from './mistvale-evolution-cairn-arena.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {home,get,digest,save,alive} from './mistvale-evolution-inlet-purse-data.mjs'
import {indexSeat} from './mistvale-evolution-inlet-frontier.mjs'
import {verifyTrace} from './mistvale-evolution-inlet-archive-source.mjs'
import {improves} from './mistvale-evolution-inlet-revisit-rank.mjs'
import {queue} from './mistvale-evolution-inlet-outlook-bank.mjs'
import {root as flow} from './mistvale-evolution-inlet-outlook-flow.mjs'
import {root as revisit,block} from './mistvale-evolution-inlet-outlook-revisit.mjs'
import {arms} from './mistvale-evolution-inlet-outlook-rush.mjs'
import {pairs,summarize} from './mistvale-evolution-inlet-outlook-learn.mjs'

const eq=assert.deepEqual
export const root=join(home,'../inlet-outlook-index')
const revision=digest(readFileSync(new URL(import.meta.url),'utf8').replaceAll('\r\n','\n'))
const closed=n=>existsSync(join(revisit,'closed-'+n+'.json'))
export function diagnosis(examples){
  const fixed=pairs.map(order=>{
    const t=summarize(examples.map(e=>e.trip?{...e,decision:{...e.decision,order}}:e))
    return {order,first:t.first,total:t.search,second:t.search-t.first,cost:t.cost}
  })
  const missed=[],saved=[],lost=[]
  for(const t of examples.filter(r=>r.trip)){
    const {i,seat,base,decision:{live,order},results}=t
    const good=arms.filter(k=>improves(base,results[k].y))
    const y=results[live]?.y??base
    if(good.length&&!good.some(k=>order.includes(k)))missed.push({i,seat,order,good,original:base.win})
    if(y.win!==base.win)(y.win?saved:lost).push({i,seat,live,round:t.trip.round,good})
  }
  return {fixed,missed,saved,lost}
}
export function replay(record,t){
  const {dir,key,actor,arm}=t.ref
  assert.ok(!dir.includes('..')&&/^outlook-(flow|revisit)\//.test(dir))
  assert.match(arm,/^[a-z0-9-]+$/)
  assert.ok(actor===null||actor===record.seat)
  const {one,link,receipt}=verified(join(home,dir),key,record.map,actor,arm)
  const y=record.traces.find(q=>q.hash===t.hash)
  eq([link,receipt.n,receipt.repairs,terminal(one.data,record.seat)],[t.link,one.data.trace.length,0,y])
  verifyTrace(one.data)
  for(const e of one.orders[record.seat])eq(one.data.trace[e.offset],[record.seat,e.round,e.action])
  return one.data
}
function ref(dir,key,actor,arm){return {dir:relative(home,dir).replaceAll('\\','/'),key,actor,arm}}
export function project(n){
  assert.ok(Number.isInteger(n)&&n>=0&&n<=6)
  const {maps,key}=queue(),p=get(flow,'plan'),end=get(flow,'summary'),rp=get(revisit,'plan')
  eq([p.split,p.bank,end.plan,rp.source,rp.split],['search',key,digest(p),digest(p),'search'])
  let chain=digest(p),after=digest(rp),progress=null
  const samples=[],records=[],examples=[],unresolved=[],blocks=[]
  for(let b=1;b<=6;b++){
    const s=block(b,maps,chain),dir=join(revisit,'block-'+b)
    chain=s.chain
    const extra=new Map()
    if(b<=n){
      const spec=get(dir,'plan'),id=digest(spec)
      eq([spec.previous,spec.jobs,spec.chain],[chain,s.jobs,after])
      let model=spec.prior
      for(const [j,job] of s.jobs.entries()){
        const folder=join(dir,'route-'+(j+1)),done=get(folder,'done'),{row}=done
        eq([done.key,done.chain,done.prior,row.job],[id,after,model,job])
        let best=job.y,from=job.link
        for(const t of row.attempts){
          eq([get(folder,t.label),t.before,t.from,t.accepted],[t,best,from,improves(best,t.after)])
          if(t.accepted){best=t.after;from=t.link}
          const k=job.i+'/'+job.seat
          if(!extra.has(k))extra.set(k,[])
          extra.get(k).push({stream:'revisit',root:job.arm,ref:ref(folder,id,job.seat,t.label),
            from:t.from,link:t.link,y:t.after,method:t.method,point:t.point,action:t.action,accepted:t.accepted})
        }
        eq([best,from],[row.best,row.link])
        after=digest(done);model=done.after
      }
      const closed=get(revisit,'closed-'+b)
      eq([closed.key,closed.chain,closed.previous,digest(closed.model)],[id,after,chain,model])
      after=digest(closed);progress=closed.totals
    }
    const batch=[]
    for(const map of s.scheduled){
      const dir=join(s.dir,''+map.i),choices=get(dir,'choices')
      for(const t of get(dir,'rows').examples){
        const {i,seat}=t,slot=i+'/'+seat
        batch.push(t)
        const all=[{stream:'grid',ref:ref(dir,s.key,null,'base'),link:choices.baseline,y:t.base}]
        for(const [arm,r] of Object.entries(t.results)){
          all.push({stream:'outlook',ref:ref(join(dir,'seat-'+seat),s.key,seat,arm),link:r.link,y:r.y,
            from:choices.baseline,firstDiff:r.diff?.offset??null})
        }
        const result=indexSeat([...all,...(extra.get(slot)??[])])
        const record={map,i,seat,trip:t.trip,decision:t.decision,...result}
        records.push(record)
        const prior=new Map()
        for(const a of result.attempts){
          const data=replay(record,a)
          if(a.from){
            const src=prior.get(a.from)
            assert.ok(src)
            eq(src.combat,data.combat)
            if(a.point){
              const {offset,round}=a.point
              eq(data.trace.slice(0,offset),src.trace.slice(0,offset))
              eq(data.trace[offset],[seat,round,a.action])
              assert.notDeepEqual(data.trace[offset],src.trace[offset])
            }
          }
          prior.set(a.link,data)
          if(a.weight)samples.push({id:slot+'/'+a.hash,i,seat,ref:a.ref,link:a.link,
            label:result.traces.find(y=>y.hash===a.hash),frontier:result.frontier.includes(a.hash)})
        }
        if(!result.frontier.length)unresolved.push([i,seat])
      }
    }
    blocks.push(summarize(batch));examples.push(...batch)
  }
  eq([chain,blocks,summarize(examples)],[end.chain,end.blocks,end.totals])
  eq(new Set(samples.map(t=>t.id)).size,samples.length)
  const attempts=records.reduce((n,t)=>n+t.attempts.length,0)
  eq(attempts,end.totals.attempts+(progress?.attempts??0))
  const totals={maps:maps.length,seats:records.length,attempts,unique:samples.length,
    wins:samples.filter(t=>t.label.win).length,solved:records.length-unresolved.length,
    rescued:records.filter(t=>t.rescued).length,improved:records.filter(t=>t.improved).length}
  const report={totals,unresolved,forward:end.totals,progress,comparison:diagnosis(examples)}
  const plan={revision,split:'search',usage:'offline-only',n,chain,after,records:digest(records),
    samples:digest(samples),report:digest(report)}
  return {plan,records,samples,summary:{key:digest(plan),...report}}
}
export function readSnapshot(key){
  assert.match(key,/^[0-9a-f]{64}$/)
  const dir=join(root,key),plan=get(dir,'plan'),summary=get(dir,'summary')
  const {key:stamp,...report}=summary,records=get(dir,'records'),samples=get(dir,'samples')
  eq([stamp,digest(plan),plan.split,plan.records,plan.samples,plan.report],
    [key,key,'search',digest(records),digest(samples),digest(report)])
  return {plan,summary,records,samples}
}
export function publish(key){
  let n=0
  if(key)n=readSnapshot(key).plan.n
  else while(n<6&&closed(n+1))n++
  const out=project(n),stamp=out.summary.key
  if(key)eq(stamp,key)
  for(const [k,v] of Object.entries(out))save(join(root,stamp),k,v,!!key)
  const {summary:{totals,forward,progress}}=readSnapshot(stamp)
  console.log(JSON.stringify({key:stamp,n,totals,forward,progress}))
  return n
}
if(import.meta.main){
  const [mode,key]=process.argv.slice(2)
  assert.ok(mode==='--verify'?key:!key&&['--follow','--snapshot'].includes(mode))
  let n=publish(key)
  while(mode==='--follow'&&n<6){
    if(closed(n+1))n=publish()
    else if(!alive(revisit)||existsSync(join(root,'STOP')))break
    else await wait(30000)
  }
}
