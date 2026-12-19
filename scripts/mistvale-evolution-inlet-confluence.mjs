import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {get} from './mistvale-evolution-cairn-arena.mjs'
import {setTimeout as wait} from 'node:timers/promises'
import {lock} from './train-mistvale-v13-auto.mjs'
import {sources} from './mistvale-evolution-toll-eval-control.mjs'
import {alive} from './mistvale-evolution-inlet-grid.mjs'
import {root as trainer} from './mistvale-evolution-inlet-grid-evolve.mjs'
import {root as films} from './mistvale-evolution-inlet-film.mjs'
import {panel} from './mistvale-evolution-inlet-horizon.mjs'
import {load} from './mistvale-evolution-inlet-rescue.mjs'
import {windowFor} from './mistvale-evolution-inlet-grid-view.mjs'
import {evaluate,next} from './mistvale-evolution-inlet-tandem-learn.mjs'
import {home} from './mistvale-evolution-inlet-panel.mjs'

const revision=version([...sources('mistvale-evolution-inlet-confluence.mjs')])
export const root=join(home,'confluence',revision)
export function stats(rows){
  const n=f=>rows.filter(f).length
  return {seats:rows.length,grid:n(t=>t.gridWin),launch:n(t=>t.parentWin),player:n(t=>t.won),
    rescue:n(t=>t.gains),better:n(t=>t.better),kept:n(t=>t.kept),extra:n(t=>t.newWin),final:n(t=>t.solved),
    wonBack:n(t=>!t.parentWin&&t.won),lost:n(t=>t.parentWin&&!t.won),changed:n(t=>t.changed),timeout:n(t=>t.timeout),
    plain:n(t=>!t.won&&t.outcomes.trained),fixed:n(t=>!t.won&&t.outcomes.fixed)}
}
export async function run(through,mode){
  assert.ok(Number.isInteger(through)&&through>=184&&through<=210&&['run','follow','verify'].includes(mode))
  const verify=mode==='verify',done=verify?()=>{}:lock(root)
  try{
    console.log(JSON.stringify({revision,mode,through}))
    const history=[],tests=[]
    let chain=revision
    for(let index=184;index<=through+1;index++){
      // The next executable weights exist even if its panel hasn't run.
      const model=next(history,index)
      const spec={chain,index,revision,split:'search',hash:digest(model)}
      const key=digest(spec),out=join(root,String(index),key)
      write(out,'plan',spec,verify)
      write(out,'model',model,verify)
      if(index>through)break
      const name='batch-'+index
      for(const parent of [trainer,films]){
        const ready=()=>existsSync(join(parent,name+'.json'))
        while(mode==='follow'&&!ready()&&alive(parent))await wait(20000)
        if(!ready()&&mode==='follow')return
      }
      const input=panel(index),reference=load(index)
      const rows=input.rows.map((t,j)=>{
        const r=reference.rows[j],x=t.windows[windowFor(t.group)[0]]?.x
        assert.deepEqual([t.i,t.seat],[r.i,r.seat])
        return {...t,gate:r.gate,city:x?.city??-1,rich:x?.rich??-1}
      })
      const picks=rows.map(t=>evaluate(model,t))
      tests.push(...picks)
      for(const [j,t] of rows.entries())history.push({...t,...picks[j]})
      const summary={key,index,source:reference.source,hash:digest(picks),stats:stats(picks),total:stats(tests),
        forward:stats(tests.filter(t=>t.index>=194))}
      write(out,'rows',picks,verify)
      write(root,name,summary,verify)
      chain=digest(summary)
      console.log(JSON.stringify({index,key,stats:summary.stats}))
    }
  }finally{done()}
}
if(import.meta.main)await run(Number(process.argv[2]??210),process.argv[3]?.replace(/^--/,'')??'run')
