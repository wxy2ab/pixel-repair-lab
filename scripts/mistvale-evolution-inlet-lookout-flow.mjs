// Entire maps stay together. Forecast each six-map block before loading
// its outcomes. All archived counterfactuals are historical SEARCH.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {setTimeout as wait} from 'node:timers/promises'
import {version} from './mistvale-evolution-jobs.mjs'
import {sources} from './mistvale-evolution-toll-eval-control.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {home,get,digest,save,alive} from './mistvale-evolution-inlet-purse-data.mjs'
import {root as source,read} from './mistvale-evolution-inlet-lookout-branches.mjs'
import {root as archive} from './mistvale-evolution-inlet-lookout-fit.mjs'
import {controls} from './mistvale-evolution-inlet-shoal-study.mjs'
import {exercise,report,fit} from './mistvale-evolution-inlet-lookout-learn.mjs'
const revision=version([...sources('mistvale-evolution-inlet-lookout-flow.mjs')])
export const root=join(home,'lookout-flow',revision)
const eq=assert.deepEqual
const has=(d,k)=>existsSync(join(d,k+'.json'))
export function setup(){
  const p=get(source,'plan'),{old}=controls(),label='interim'
  const {simple,rule}=get(archive,label+'-controls')
  const models={board:get(archive,label),simple,rule}
  const stamp=get(archive,label+'-seal')
  eq([p.split,p.schema,p.ids.length,models.board.through,stamp.models,stamp.key],
    ['search',digest(models.board.keys),216,191,digest(models),digest(get(archive,'plan'))])
  const plan={revision,split:p.split,source:digest(p),old:digest(old),models:digest(models),
    pages:36,protocol:'Historical SEARCH. Same ordering and 2x reference cost. No prefix credit. Only completed selected rolls supply labels.'}
  return {plan,old,models,p}
}
export async function run(mode){
  const verify=mode==='verify'
  assert.ok(verify||mode==='run'||mode==='follow')
  const unlock=verify?()=>{}:lock(root)
  try{
    console.log(root)
    const {plan,old,models,p}=setup(),history=[]
    save(root,'plan',plan,verify)
    let chain=digest(plan)
    const stop=()=>!verify&&existsSync(join(root,'STOP'))
    for(let b=0;b<36;b++){
      if(stop())return
      const decision=fit(history),head={b,chain,ids:p.ids.slice(b*6,b*6+6),decision}
      save(root,'ticket-'+b,head,verify)
      while(!has(source,'map-'+(b*6+5))){
        if(mode==='run'||stop())return
        assert.ok(!verify&&alive(source),'Missing source page')
        await wait(10000)
      }
      const input=head.ids.flatMap(([i,terrain],j)=>{
        const rows=read(b*6+j)
        eq(rows.map(t=>[t.i,t.terrain,t.seat]),Array.from({length:rows[0].c.n},(_,k)=>[i,terrain,k]))
        return rows
      })
      eq(input.length,18)
      const rows=input.map(t=>exercise(old,models,decision,t))
      history.push(rows)
      const receipt={b,chain,head:digest(head),input:digest(input),rows:digest(rows),
        current:report(rows),total:report(history.flat())}
      save(root,'rows-'+b,rows,verify);save(root,'closed-'+b,receipt,verify)
      chain=digest(receipt)
      console.log(b,decision.mode,decision.n,JSON.stringify(receipt.total))
    }
    save(root,'summary',{chain,total:report(history.flat())},verify)
  }finally{unlock()}
}
if(import.meta.main)await run(process.argv[2]?.replace(/^--/,''))
