// Independent match runner. No restoration, beam, action archive or future
// observations are supplied to the players. Test both individual orders of
// duty and their combination on the same map and skill randomisation.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {compileFunction} from 'node:vm'
import {parseArgs} from 'node:util'
import {match} from './mistvale-evolution-rendezvous-play.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {open,play} from './mistvale-v138-ffa.mjs'
import {traceHash} from './mistvale-evolution-rescue.mjs'
import {adaptiveDriver} from './mistvale-evolution-adaptive-driver.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {offsetCombat} from './mistvale-evolution-duty-flank-check.mjs'
import {initial} from './mistvale-evolution-duty-tandem-check.mjs'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {compress,packed,version} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {tasks,unpack,loadModel} from './mistvale-evolution-joint-games.mjs'
import {order} from './mistvale-evolution-joint-policy.mjs'
import {context} from './mistvale-evolution-joint-search.mjs'
import {jointOrders} from './mistvale-evolution-joint-orders.mjs'
import {sighting} from './mistvale-evolution-rendezvous-sight.mjs'

const revision=version([import.meta.url,...['duty-flank-check','duty-tandem-check','rendezvous-play']
  .map(t=>'mistvale-evolution-'+t+'.mjs')])
const bind=compileFunction('return ('+match.toString()+')',
  ['open','play','digest','assert','adaptiveDriver','traceHash'])
export function ablations(script){
  const slots=script.flatMap((s,i)=>s==='base'?[]:[i])
  const variants={base:script.map(()=>'base')}
  if(slots.length>1)for(const k of slots)variants['omit'+k]=script.map((s,i)=>i===k?'base':s)
  variants.full=script
  return variants
}
export function replay(M,proof,model,origin,stream,start,script){
  const create=config=>{
    const g=open(config)
    try{
      assert.deepEqual(initial(g.s),origin)
      g.s.rng=offsetCombat(origin.combat,stream)
      return g
    }catch(e){g.dispose();throw e}
  }
  const run=bind(create,play,digest,assert,adaptiveDriver,traceHash)
  return run(M,proof,ctx=>{
    let history=[]
    // Keep the same event schema as simulator.turn. Compare all actual
    // commands and outcomes, without public proposal metadata.
    const scoped={...ctx,notify:({round,action,stage})=>ctx.notify({round,action,stage})}
    return live=>{
      const mode=script[live.round-start]??'base'
      const scene=mode!=='base'?context(M,live,history,model):null
      history=[...history.slice(-2),sighting(M,live)]
      return scene?order(M,live,scoped,model,mode,scene.forecast,jointOrders):ctx.fallback(live)
    }
  })
}
export function inspect({id='1-94',window='approach',verify=false,streams=8}={}){
  assert.doesNotMatch([process.env.NODE_OPTIONS,...process.execArgv].join(' '),/mistvale-v13-fast/)
  assert.ok(Number.isInteger(streams)&&streams>0&&streams<=8)
  const db=tasks(window),job=db.jobs.find(t=>t.record.id===id)
  assert.ok(job&&existsSync(job.file))
  const {row,value}=unpack(job),best=value.results.find(t=>t.result.win)
  assert.ok(best)
  const {record,round}=job,{proof,base}=record
  const g=open(proof.row.config)
  const origin=initial(g.s)
  g.dispose()
  const scripts=ablations(best.script)
  const plan={revision,id,streams,origin,window,round,scripts,source:row.link}
  const key=digest(plan),dir=join(db.folder,'checks',id,key)
  const M=runtime(),remove=installKnownForts(M),{model}=loadModel()
  try{
    write(dir,'plan',plan,verify)
    const rows=[]
    for(let stream=0;stream<=streams;stream++)for(const [name,script] of Object.entries(scripts)){
      const file=join(dir,'games',stream+'-'+name+'.json.gz')
      const input=digest([key,stream,name])
      if(!verify&&!existsSync(file)){
        const data=replay(M,proof,model,origin,stream,round,script)
        compress(file,{data,link:digest([input,data])})
      }
      const {data,link}=packed(file)
      assert.equal(digest([input,data]),link)
      assert.equal(data.terrain,base.terrain)
      assert.equal(data.combat,offsetCombat(origin.combat,stream))
      if(!stream&&name==='base')assert.equal(data.hash,base.hash)
      if(!stream&&name==='full')assert.deepEqual(data,best.data)
      const result=terminal(data,proof.row.seat)
      rows.push({stream,name,link,result,orders:data.events.map(t=>[t.round,t.stage])})
    }
    const stats={}
    for(const [name,part] of Map.groupBy(rows,t=>t.name)){
      const control=rows.filter(t=>t.name==='base')
      const shifted=part.slice(1)
      stats[name]={selected:part[0].result,wins:shifted.filter(t=>t.result.win).length,
        gained:shifted.filter(t=>t.result.win&&!control[t.stream].result.win).length,
        lost:shifted.filter(t=>!t.result.win&&control[t.stream].result.win).length,
        active:shifted.filter(t=>t.orders.length>0).length}
    }
    const summary={key,hash:digest(rows),stats}
    write(dir,'rows',rows,verify)
    write(dir,'summary',summary,verify)
    console.log(JSON.stringify({dir,plan,stats}))
    return {summary,rows,dir}
  }finally{remove()}
}
if(import.meta.main){
  const {values:o}=parseArgs({options:{window:{type:'string'},id:{type:'string'},verify:{type:'boolean'},
    streams:{type:'string'}}})
  inspect({...o,streams:Number(o.streams??8)})
}
