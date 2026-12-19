// Freeze all three input ablations once, before their prospective maps.
// Only closed SEARCH panels are scored. Diagnostics never re-fit a model.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {setTimeout as wait} from 'node:timers/promises'
import {version,packed} from './mistvale-evolution-jobs.mjs'
import {sources} from './mistvale-evolution-toll-eval-control.mjs'
import {home,get,digest,save,alive} from './mistvale-evolution-inlet-purse-data.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {inputs} from './mistvale-evolution-inlet-relay-source.mjs'
import {root as series} from './mistvale-evolution-inlet-shoal-series.mjs'
import {read,root as boards} from './mistvale-evolution-inlet-shoal-board-stream.mjs'
import {controls,models,score,merge,report} from './mistvale-evolution-inlet-shoal-study.mjs'
import {totals} from './mistvale-evolution-inlet-shoal-learn.mjs'
const revision=version([...sources('mistvale-evolution-inlet-shoal-forecast.mjs')])
export const root=join(home,'shoal-forecast',revision)
const eq=assert.deepEqual
const file=(d,k)=>existsSync(join(d,k+'.json'))
export async function run(last,mode){
  assert.ok(Number.isInteger(last)&&last>=1&&last<=30)
  const verify=mode==='verify'
  assert.ok(verify||mode==='follow'||mode==='run')
  const unlock=verify?()=>{}:lock(root)
  try{
    const candidate=models(),control=controls(),src=inputs()
    const plan={revision,split:'search',source:digest(get(series,'plan')),models:digest(candidate),controls:digest(control),
      queue:src.queue.map(t=>t.i),protocol:'Frozen input ablations. Public R1, all seats. Report fixed thresholds first, tuned routes second.'}
    eq(get(series,'plan').provenance,src.provenance)
    save(root,'plan',plan,verify)
    const known=file(root,'stamp')
    const tags=known?get(root,'stamp').tags:Array.from({length:30},(_,j)=>src.started(j*36)?'retrospective':'forward')
    assert.match(tags.map(t=>t==='forward'?'f':t==='retrospective'?'r':'!').join(''),/^r*f*$/)
    eq(tags.length,30)
    const stamp={plan:digest(plan),tags}
    save(root,'stamp',stamp,known||verify)
    const history={retrospective:[],forward:[]}
    let chain=digest(stamp)
    console.log(root,JSON.stringify({first:tags.indexOf('forward')+1,chain}))
    const stop=()=>!verify&&existsSync(join(root,'STOP'))
    for(let b=1;b<=last;b++){
      if(stop())return
      while(!file(boards,'page-'+b)){
        if(verify)throw Error('Unsealed panel')
        if(mode!=='follow'||stop())return
        if(!alive(boards))throw Error('Public board producer stopped')
        await wait(15000)
      }
      const seal=get(series,'closed-'+b),d=join(series,'block-'+b),t=packed(join(d,'tapes.json.gz'))
      eq([seal.tapes,seal.b,t.ids],[digest(t),b,plan.queue.slice((b-1)*36,b*36)])
      const data=merge(t.rows,read(b)),tag=tags[b-1]
      const rows=data.map(t=>score(candidate,control,t))
      history[tag].push(...rows)
      const result={b,tag,chain,source:digest(seal),board:digest(get(boards,'page-'+b)),
        rows:digest(rows),stats:totals(rows),all:totals(history[tag])}
      save(root,'rows-'+b,rows,verify);save(root,'closed-'+b,result,verify)
      chain=digest(result)
      const {live,search}=result.all
      console.log(JSON.stringify({b,tag,n:result.all.n,win:Object.values(live).map(t=>t.win),hit:Object.values(search).map(t=>t.hit)}))
    }
    const summary={chain}
    for(const [k,rows] of Object.entries(history))if(rows.length)summary[k]=report(rows)
    save(root,'report-'+last,summary,verify)
    if(last===30)save(root,'summary',summary,verify)
  }finally{unlock()}
}
if(import.meta.main)await run(Number(process.argv[2]),process.argv[3]?.replace(/^--/,'')??'run')
