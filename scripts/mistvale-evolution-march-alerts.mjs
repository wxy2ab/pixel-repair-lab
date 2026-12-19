// Commit one alert per physical seat before replaying commands to locate
// the actual fight. No later alert can repair an early miss.
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {parseArgs} from 'node:util'
import {read,digest} from './mistvale-v13-auto-jobs.mjs'
import {version,packed,compress} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {frames} from './mistvale-evolution-rendezvous-observe.mjs'
import {outcomes,score} from './mistvale-evolution-rendezvous-outcomes.mjs'
import {mainCluster} from './mistvale-evolution-rendezvous-clusters.mjs'
import {nextClash} from './mistvale-evolution-rendezvous-labels.mjs'
import {errors} from './mistvale-evolution-rendezvous-learn.mjs'
import {frontPredict} from './mistvale-evolution-rendezvous-front.mjs'
import {teamModel} from './mistvale-evolution-rendezvous-front-fit.mjs'
import {folder,trained} from './mistvale-evolution-march-fit.mjs'
import {prepare,rerank} from './mistvale-evolution-march-policy.mjs'

const revision=version([import.meta.url,'mistvale-evolution-march-policy.mjs','mistvale-evolution-rendezvous-outcomes.mjs'])
export const home=join(folder,'alerts',revision)

function forecasts(data,model){
  return data.rows.flatMap(({frames,id,i,terrain,seat})=>{
    const hist=[]
    let issued=false
    return frames.map(({offset,observation:s})=>{
      const r={id,i,terrain,seat,players:s.players,offset,round:s.round}
      if(issued)return r
      hist.push(s)
      if(hist.length>3)hist.shift()
      const d=prepare(hist,seat)
      const base=frontPredict(model,d.base)
      if(base.chance<.5||base.zones[0].step<3)return r
      const march=rerank(model,d)
      assert.equal(march.chance,base.chance)
      assert.equal(march.zones[0].step,base.zones[0].step)
      issued=true
      return {...r,base,march}
    })
  })
}
export function totals(rows){
  const calls=rows.filter(t=>t.called)
  const targets=calls.filter(t=>t.actual?.step>=3)
  const hits=(list,k)=>({top:list.filter(t=>t[k]===1).length,any:list.filter(t=>t[k]>0).length})
  const n=targets.length,base=hits(targets,'base'),march=hits(targets,'march')
  const gained=targets.filter(t=>t.base!==1&&t.march===1).length
  const lost=targets.filter(t=>t.base===1&&t.march!==1).length
  return {seats:rows.length,called:calls.length,withinFive:calls.filter(t=>t.actual).length,
    inWindow:n,base,march,gained,lost,allFive:{base:hits(calls,'base'),march:hits(calls,'march')}}
}
function labels(data,raw){
  const truth=outcomes(data),events=packed(join(truth.dir,'events.json.gz'))
  assert.equal(digest(events),truth.seal.events)
  const alerts=new Map(raw.filter(t=>t.march).map(t=>[t.id,t]))
  const rows=data.rows.map(({id,i,seat,terrain,frames},j)=>{
    const r=alerts.get(id),event=mainCluster(events[j],seat)
    const common={id,i,seat,terrain,players:frames[0].observation.players}
    const valid=r&&truth.set[j].decisions.some(t=>t.offset===r.offset)
    if(!valid)return {...common,called:false}
    const actual=event?nextClash([event],seat,r.offset,r.round,5):null
    const rank=p=>actual?p.zones.findIndex(q=>errors(q,actual,seat,r.players).hit)+1:0
    return {...common,called:true,offset:r.offset,round:r.round,step:r.base.zones[0].step,
      actual,base:rank(r.base),march:rank(r.march)}
  })
  assert.equal(rows.length,108)
  return {rows,truth:truth.seal}
}
async function panel(index,threads,verify,model,spec){
  const group='dev-'+index,data=frames(group),dir=join(home,group)
  const train=new Set(spec.plan.terrains)
  assert.ok(data.rows.every(r=>!train.has(r.terrain)))
  const locked=verify||existsSync(join(dir,'summary.json'))
  const release=locked?()=>{}:lock(dir)
  try{
    const path=join(dir,'forecast.json.gz')
    const raw=forecasts(data,model)
    if(!locked&&!existsSync(path))compress(path,raw)
    const before={revision,source:digest(data.seal),model:spec.seal,data:digest(raw)}
    assert.equal(digest(packed(path)),before.data)
    write(dir,'predictions',before,locked)
    console.log(group,'sealed',before.data)
    if(!locked)await score(group,{threads,prediction:{dir,rows:raw,source:before.source}})
    const {rows,truth}=labels(data,raw)
    const summary={before,truth,hash:digest(rows),stats:totals(rows)}
    write(dir,'rows',rows,locked)
    write(dir,'summary',summary,locked)
    console.log(group,JSON.stringify(summary.stats))
    return {rows,summary}
  }finally{release()}
}
export function readAlerts(index){
  const dir=join(home,'dev-'+index),get=name=>read(join(dir,name+'.json'))
  const rows=get('rows'),s=get('summary')
  assert.equal(s.before.revision,revision)
  assert.deepEqual(get('predictions'),s.before)
  assert.equal(digest(packed(join(dir,'forecast.json.gz'))),s.before.data)
  assert.deepEqual(s.before.model,trained().seal)
  assert.equal(digest(rows),s.hash)
  assert.deepEqual(totals(rows),s.stats)
  return {rows,summary:s}
}
if(import.meta.main){
  const {values:v}=parseArgs({options:{groups:{type:'string',default:'11,12,13'},threads:{type:'string',default:'3'},
    verify:{type:'boolean'}}})
  const spec=trained(),model={...teamModel().model,march:spec.model}
  for(const k of v.groups.split(',')){
    assert.match(k,/^(11|12|13|17|18)$/)
    await panel(Number(k),Number(v.threads),!!v.verify,model,spec)
  }
}
