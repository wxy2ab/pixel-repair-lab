// Train duel heads separately. Compare the two disjoint seat populations.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {readFileSync} from 'node:fs'
import {digest,get,save} from './mistvale-evolution-inlet-purse-data.mjs'
import {root as multi} from './mistvale-evolution-inlet-early-threat-data.mjs'
import {root as duel} from './mistvale-evolution-inlet-early-threat-duel.mjs'
import {root as old,cut,partition,learn} from './mistvale-evolution-inlet-early-threat-fit.mjs'
import {estimate} from './mistvale-evolution-inlet-early-threat-score.mjs'

const revision=digest(['report','alert','fit','score'].map(id=>readFileSync(new URL('./mistvale-evolution-inlet-early-threat-'+id+'.mjs',import.meta.url),'utf8')))
export const root=join(duel,revision)
const targets=['attacked','damaged','lost'],phases=['start','end']
function data(dir){
  const plan=get(dir,'plan'),seal=get(dir,'complete')
  assert.equal(plan.split,'search')
  assert.equal(digest(plan),seal.plan)
  const pages=seal.pages.map((hash,j)=>{
    const p=get(dir,'batch-'+(plan.first+j))
    assert.deepEqual([digest(p),p.hash,p.revision],[hash,digest(p.rows),plan.revision])
    return p
  })
  return {plan,source:digest(seal),maps:pages.flatMap(p=>p.rows.map(t=>t.terrain)),...partition(pages,plan)}
}
function fit(source){
  const model={finalRound:source.plan.finalRound}
  for(const phase of phases){
    const heads=model[phase]={}
    for(const target of targets){
      const h=learn(source.fit,phase,target)
      heads[target]={...h,threshold:cut(source.calibration.map(t=>estimate(h,t[phase])))}
    }
  }
  return model
}
const count=(xs,fn)=>xs.filter(fn).length
function distribution(rows,f){
  return Object.fromEntries(Object.entries(Object.groupBy(rows,f)).map(([k,a])=>[k,a.length]))
}
export function audit(rows,phase,target,model){
  const h=model[phase][target]
  const y=rows.filter(t=>t[target]),alerts=rows.filter(t=>estimate(h,t[phase])>=h.threshold)
  const errors=alerts.filter(t=>!t[target])
  const normal=rows.filter(t=>t[phase].now>0)
  return {n:rows.length,threshold:h.threshold,positive:y.length,trueHits:alerts.length-errors.length,
    alerts:alerts.length,falsePositive:errors.length,missed:y.length-(alerts.length-errors.length),
    falseByPlayers:distribution(errors,t=>t[phase].players),falseByRound:distribution(errors,t=>t.round),
    falseByVisibility:distribution(errors,t=>t[phase].unseen?'none':t[phase].fog?'partial':'full'),
    falseButAttacked:count(errors,t=>t.attacked),
    inRange:{alerts:normal.length,trueHits:count(normal,t=>t[target])}}
}
function outcome(t,model,split){
  const frames={}
  for(const phase of phases){
    const h=model[phase].lost,x=t[phase],p=estimate(h,x)
    frames[phase]={p,alert:p>=h.threshold,hp:x.hp,now:x.now,nearest:x.nearest,front:x.front,soon:x.soon}
  }
  return {split,i:t.i,seat:t.seat,players:t.start.players,round:t.round,offset:t.offset,attacked:t.attacked,
    damaged:t.damaged,lost:t.lost,damage:t.damage,...frames}
}
export function run(verify=false){
  const population={multi:data(multi),duel:data(duel)}
  const maps=Object.values(population).flatMap(p=>p.maps)
  assert.equal(new Set(maps).size,324)
  const model={multi:get(old,'model'),duel:fit(population.duel)}
  assert.deepEqual([digest(model.multi),population.multi.source],[get(old,'plan').model,get(old,'plan').source])
  const plan={revision,model:digest(model),multi:population.multi.source,duel:population.duel.source}
  save(root,'plan',plan,verify)
  save(root,'model',model,verify)
  const stats={},losses=[],examples=[]
  for(const [key,p] of Object.entries(population)){
    const heads=model[key]
    const info=stats[key]={}
    info.splits=['fit','calibration','check'].map(split=>{
      const rows=p[split],gone=rows.filter(t=>t.lost)
      losses.push(...gone.map(t=>outcome(t,heads,split)))
      examples.push(...rows.filter(t=>[6948,7254].includes(t.i)).map(t=>outcome(t,heads,split)))
      return {split,maps:new Set(rows.map(t=>t.i)).size,n:rows.length,lost:gone.length,
        attacked:count(rows,t=>t.attacked),damaged:count(rows,t=>t.damaged)}
    })
    for(const phase of phases){
      const data=info[phase]={}
      for(const k of targets)data[k]=audit(p.check,phase,k,heads)
    }
  }
  const summary={...plan,stats,losses:digest(losses),examples:digest(examples)}
  save(root,'losses',losses,verify)
  save(root,'examples',examples,verify)
  save(root,'summary',summary,verify)
  return summary
}
if(import.meta.main)console.log(JSON.stringify(run(process.argv[2]==='--verify')))
