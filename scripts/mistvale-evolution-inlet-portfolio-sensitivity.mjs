// Check whether an apparent gain depends on who happened to go first.
// Every pass pays the same command budget and carries entire maps together.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {lock} from './train-mistvale-v13-auto.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {sources} from './mistvale-evolution-toll-eval-control.mjs'
import {home,get,digest,save} from './mistvale-evolution-inlet-purse-data.mjs'
import {read} from './mistvale-evolution-inlet-supply-fit.mjs'
import {root as input} from './mistvale-evolution-inlet-portfolio-extend.mjs'
import {root as fit} from './mistvale-evolution-inlet-portfolio-fit.mjs'
import {modes,charge} from './mistvale-evolution-inlet-portfolio-control.mjs'

const revision=version([...sources('mistvale-evolution-inlet-portfolio-sensitivity.mjs')])
export const root=join(home,'portfolio-sensitivity',revision)
const mapMethods=f=>Object.fromEntries(modes.map(k=>[k,f(k)]))
export function compare(traces){
  const hits=t=>new Map(t.filter(e=>e.hit).map(e=>[e.i+'/'+e.seat,e]))
  const baseline=hits(traces.previous)
  const extra=(a,b)=>Array.from(a,([id,e])=>b.has(id)?null:e).filter(Boolean)
  return mapMethods(k=>{
    const next=hits(traces[k])
    return {gained:extra(next,baseline),lost:extra(baseline,next)}
  })
}
export function summarize(samples){
  return mapMethods(k=>{
    const delta=samples.map(t=>t[k].two-t.previous.two).sort((a,b)=>a-b)
    const n=delta.length
    return {n,min:delta[0],median:(delta[(n-1)>>1]+delta[n>>1])/2,max:delta[n-1],
      mean:delta.reduce((s,v)=>s+v,0)/n,
      gains:delta.filter(v=>v>0).length,ties:delta.filter(v=>!v).length,losses:delta.filter(v=>v<0).length}
  })
}
export function schedules(rows,seed,reps){
  const groups=Array.from(Map.groupBy(rows.map((_,j)=>j),j=>rows[j].i).values())
  const rotates=groups.map((_,j)=>groups.slice(j).concat(groups.slice(0,j)).flat())
  const sample=n=>{
    seed^=seed<<13;seed^=seed>>>17;seed^=seed<<5
    return Math.floor(n*(seed>>>0)/4294967296)
  }
  // Keep the same numbers of 2-, 3- and 4-player maps within each resample.
  const strata=Map.groupBy(groups,g=>rows[g[0]].invest.players)
  const bootstrap=Array.from({length:reps},()=>groups.flatMap(g=>{
    const pool=strata.get(rows[g[0]].invest.players)
    return pool[sample(pool.length)]
  }))
  return {rotates,bootstrap}
}
export function run(verify){
  const release=verify?()=>{}:lock(root)
  try{
    const src=read(),cfg=get(fit,'plan'),summary=get(input,'summary')
    assert.deepEqual([cfg.input,digest(get(input,'plan'))],[src.seal,summary.plan])
    const plan={revision,split:'search',usage:'retrospective',input:digest(summary),seed:417898,reps:240}
    save(root,'plan',plan,verify)
    console.log(root)
    const reports=[]
    for(const {name,report,blocks:stamp} of summary.reports){
      const from=join(input,name),rows=src.block(...cfg[name]),out=join(root,name)
      const picks=get(from,'picks'),traces=get(from,'traces'),blocks=get(from,'blocks')
      assert.deepEqual([digest(picks),digest(traces),digest(blocks)],[report.picks,report.traces,stamp])
      assert.deepEqual(picks.map(t=>[t.i,t.seat,t.base]),rows.map(t=>[t.i,t.seat,t.results.base]))
      const orders=schedules(rows,plan.seed,plan.reps)
      save(out,'orders',orders,verify)
      for(const task of ['rescue','polish']){
        const diff=compare(traces[task])
        const sample={blocks:blocks.map(t=>t.stats[task])}
        for(const [label,passes] of Object.entries(orders))sample[label]=passes.map(js=>{
          const {reports}=charge(js.map(j=>picks[j]),js.map(j=>rows[j]),task)
          for(const s of Object.values(reports))assert.equal(s.budget,reports.previous.budget)
          return reports
        })
        assert.deepEqual(sample.rotates[0],report.stats[task])
        const details={diff,sample}
        save(out,task,details,verify)
        const data={task,name,orders:digest(orders),details:digest(details),
          changes:mapMethods(k=>[diff[k].gained.length,diff[k].lost.length]),
          ...Object.fromEntries(Object.entries(sample).map(([k,v])=>[k,summarize(v)]))}
        reports.push(data)
        console.log(JSON.stringify(data))
      }
    }
    save(root,'summary',{plan:digest(plan),reports},verify)
  }finally{release()}
}
if(import.meta.main)run(process.argv.includes('--verify'))
