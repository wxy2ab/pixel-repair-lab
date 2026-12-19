// Recheck both outcomes that changed under the old reserve treatment,
// then the rest of the training panel. The fixed order is diagnostic.
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {version} from './mistvale-evolution-jobs.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {native,sources} from './mistvale-evolution-toll-eval-control.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {runOne} from './mistvale-evolution-tideline-base.mjs'
import {home,get,save,digest} from './mistvale-evolution-inlet-purse-data.mjs'
import {protectedView} from './mistvale-evolution-inlet-sight.mjs'
import {stages} from './mistvale-evolution-inlet-polish.mjs'
import {artifact} from './mistvale-evolution-inlet-grid-snap.mjs'
import {modelDir,schedule,record} from './mistvale-evolution-inlet-burst-matches.mjs'
import {methods,protection} from './mistvale-evolution-inlet-incense-policy.mjs'

const revision=version([...sources('mistvale-evolution-inlet-incense-matches.mjs')])
export const root=join(home,'incense-matches',revision)
export function run(limit,verify){
  const order=[7503,7527,7407,7413,6948,7254]
  const rank=t=>order.includes(t.i)?order.indexOf(t.i):order.length
  const jobs=schedule().sort((a,b)=>rank(a)-rank(b))
  const models=get(modelDir,'model'),plan={revision,split:'search',purpose:'diagnostic',methods,jobs,models:digest(models)}
  assert.ok(Number.isSafeInteger(limit)&&limit>=1&&limit<=jobs.length)
  const release=verify?()=>{}:lock(root),M=native(),undo=installKnownForts(M),mask=protectedView(M)
  try{
    save(root,'plan',plan,verify)
    console.log(JSON.stringify({revision,limit}))
    let chain=digest(plan)
    const stats={sample:{},panel:{}}
    for(const [j,job] of jobs.slice(0,limit).entries()){
      const {i,index}=job,[stage]=stages(index,index),map=stage.plan.maps.find(m=>m.i===i)
      assert.equal(job.source,stage.grid)
      const ref=artifact(stage,stage.rows.findIndex(t=>t.i===i),'base'),base=ref.one.data
      const dir=join(root,String(i)),name='map-'+(j+1),closed=existsSync(join(root,name+'.json'))
      const meta={chain,job,map,split:'search'},key=digest(meta)
      save(dir,'plan',meta,verify||closed)
      const rows=[]
      for(const seat of job.seats){
        const result=d=>{
          const out=d.result.outAt[seat]
          return {...terminal(d,seat),out,early:out!=null&&out<=models.duel.finalRound}
        }
        const results={base:result(base)},links={base:ref.link},events={}
        for(const arm of methods){
          const {one,link}=runOne(M,mask,map,seat,arm,dir,key,protection(arm,models),verify||closed,verify)
          const orders=one.orders[seat],prefix=orders[0]?.offset??base.trace.length
          assert.equal(one.data.combat,base.combat)
          assert.deepEqual(one.data.trace.slice(0,prefix),base.trace.slice(0,prefix))
          for(const o of orders)assert.deepEqual(one.data.trace[o.offset],[seat,o.round,o.action])
          results[arm]=result(one.data)
          links[arm]=link
          events[arm]={prefix,decisions:one.observations,orders}
          console.log(JSON.stringify({i,seat,arm,win:results[arm].win,out:results[arm].out,orders:orders.length,prefix}))
        }
        const row={i,seat,results,links,events}
        record(row,job.sample?stats.sample:stats.panel)
        rows.push(row)
      }
      const page={chain,key,i,rows,stats}
      save(root,name,page,verify||closed)
      chain=digest(page)
    }
    if(limit===jobs.length)save(root,'summary',{chain,stats},verify)
  }finally{mask.close();undo();release()}
}
if(import.meta.main)run(Number(process.argv[2]??26),process.argv[3]==='--verify')
