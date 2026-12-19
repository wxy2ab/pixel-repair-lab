// Fixed overlays on the already frozen contact-forward selector. The
// predictor always excludes the entire block containing the current map.
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {setTimeout as wait} from 'node:timers/promises'
import {lock} from './train-mistvale-v13-auto.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {sources} from './mistvale-evolution-toll-eval-control.mjs'
import {home,get,digest,save,alive} from './mistvale-evolution-inlet-purse-data.mjs'
import {root as series,deck} from './mistvale-evolution-inlet-contact-series.mjs'
import {root as upstream,lag} from './mistvale-evolution-inlet-contact-forward.mjs'
import {strict} from './mistvale-evolution-inlet-contact-model.mjs'
import {root as trained,load} from './mistvale-evolution-inlet-prospect-fit.mjs'
import {metrics,foldOf} from './mistvale-evolution-inlet-prospect-train.mjs'
import {predict} from './mistvale-evolution-inlet-prospect-value.mjs'
import {route,variants} from './mistvale-evolution-inlet-prospect-policy.mjs'

const revision=version([...sources('mistvale-evolution-inlet-prospect-flow.mjs')])
export const root=join(home,'prospect-flow',revision)
export function compare(map,value,model,rows,previous){
  assert.equal(rows.length,map.players)
  return rows.map((row,k)=>{
    const {y,observations}=map.rows[k]
    assert.deepEqual([row.i,row.seat,row.links.base,row.results.base],[map.i,k,map.link,y])
    const t=row.contact
    let p=null
    if(t){
      const {x}=observations.find(s=>s.offset===t.offset)
      assert.deepEqual([x.round,x.players,x.own,x.enemies],[t.round,map.players,t.x.own,t.x.visible])
      p=predict(value,x)
    }
    const arms=route(model,t?.x,p)
    const played=previous.decisions[k]
    assert.deepEqual([played.seat,played.routes.live,played.live.live],[k,arms.live,row.results[arms.live]])
    return {seat:k,offset:t?.offset??null,p,arms,results:Object.fromEntries(variants.map(a=>[a,row.results[arms[a]]]))}
  })
}
export function report(pages){
  const stats=Object.fromEntries(variants.map(k=>[k,{wins:0,gained:0,lost:0,timeout:0,improved:0,
    switches:0,savedVsLive:0,lostVsLive:0}]))
  const contact=[]
  let seats=0
  for(const page of pages)for(const {seat:k,p,results} of page.decisions){
    const base=results.base,live=results.live
    seats++
    if(p!==null)contact.push({i:page.i,k,p,base:1/page.decisions.length,y:Number(base.win)})
    for(const kind of variants){
      const t=stats[kind],y=results[kind]
      t.wins+=Number(y.win)
      t.gained+=Number(y.win&&!base.win)
      t.lost+=Number(!y.win&&base.win)
      t.timeout+=Number(y.timeout)
      t.improved+=Number(base.win&&strict(base,y))
      t.switches+=Number(y.hash!==live.hash)
      t.savedVsLive+=Number(y.win&&!live.win)
      t.lostVsLive+=Number(!y.win&&live.win)
    }
  }
  return {maps:pages.length,seats,contacts:metrics(contact),stats}
}
export async function run(limit,mode){
  const verify=mode==='verify'
  assert.ok(['follow','verify','run'].includes(mode))
  const release=verify?()=>{}:lock(root)
  try{
    while(mode==='follow'&&!existsSync(join(trained,'summary.json'))&&alive(trained))await wait(5000)
    const panel=deck(),parent=get(upstream,'plan'),summary=get(trained,'summary'),{maps,seal}=load()
    assert.deepEqual(panel,get(series,'plan'))
    assert.equal(summary.source,digest(seal))
    assert.equal(parent.lag,lag)
    const models=summary.folds.map((hash,j)=>{
      const {value,omit}=get(trained,'fold-'+j)
      assert.deepEqual([digest(value),omit],[hash,maps.filter(m=>foldOf(m.index)===j).map(m=>m.terrain)])
      return value
    })
    const lookup=new Map(maps.map(m=>[m.i,m]))
    assert.ok(Number.isSafeInteger(limit)&&limit>0&&limit<=panel.jobs.length)
    const spec={revision,source:digest(panel),parent:digest(parent),trained:digest(summary),split:'search',variants}
    // Both this overlay and the upstream selector must precede the first
    // intervention. After a crash any unmarked map is treated conservatively.
    save(root,'plan',spec,verify)
    const fixed=existsSync(join(root,'admission.json'))
    const started=fixed?get(root,'admission').started:
      panel.jobs.filter(t=>existsSync(join(series,String(t.map.i),'plan.json'))).map(t=>t.map.i)
    const admission={plan:digest(spec),started}
    save(root,'admission',admission,verify||fixed)
    const past=[],forward=[]
    let chain=digest(admission),previous=digest(parent),origin=digest(panel)
    console.log(JSON.stringify({root,started:started.length}))
    for(let n=0;n<limit;n++){
      const job=panel.jobs[n],dir=join(upstream,'step-'+n),file=join(dir,'closed.json')
      while(mode==='follow'&&!existsSync(file)&&alive(upstream))await wait(5000)
      if(!verify&&!existsSync(file))return
      const ready=get(dir,'ready'),model=get(dir,'model'),prior=get(dir,'closed')
      const stamp=get(series,'map-'+(n+1)),rows=get(join(series,String(job.map.i)),'rows')
      assert.deepEqual([ready.job,ready.n,ready.model,ready.learned,prior.ready,prior.chain,prior.upstream,
        stamp.chain,stamp.hash,stamp.i,prior.i],
        [digest(job),n,digest(model),Math.max(0,n-lag+1),digest(ready),previous,digest(stamp),
          origin,digest(rows),job.map.i,job.map.i])
      origin=digest(stamp)
      previous=digest(prior)
      const map=lookup.get(job.map.i),fold=foldOf(map.index)
      assert.deepEqual([map.index,map.terrain],[job.map.index,job.map.terrain])
      const decisions=compare(map,models[fold],model,rows,prior)
      const trainOnly=started.includes(map.i)||ready.trainOnly
      const data={chain,previous,n,i:map.i,fold,trainOnly,decisions}
      past.push(data)
      if(!trainOnly)forward.push(data)
      const page={...data,all:report(past),forward:report(forward)}
      save(root,'map-'+(n+1),page,verify)
      chain=digest(page)
      console.log(JSON.stringify({maps:n+1,forward:forward.length,live:page.forward.stats.live.wins,
        selective:page.forward.stats.selective.wins}))
    }
    if(limit===panel.jobs.length)save(root,'summary',{chain,all:report(past),forward:report(forward)},verify)
  }finally{release()}
}
if(import.meta.main)await run(Number(process.argv[2]??323),process.argv[3]?.slice(2)??'run')
