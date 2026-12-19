// Targeted examples, followed by every seat in six duel training batches.
// The latter informed the threat hypothesis, so this is diagnostic only.
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {version} from './mistvale-evolution-jobs.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {native,sources} from './mistvale-evolution-toll-eval-control.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {runOne} from './mistvale-evolution-tideline-base.mjs'
import {home,get,save,digest,grid} from './mistvale-evolution-inlet-purse-data.mjs'
import {protectedView} from './mistvale-evolution-inlet-sight.mjs'
import {stages} from './mistvale-evolution-inlet-polish.mjs'
import {artifact} from './mistvale-evolution-inlet-grid-snap.mjs'
import {safety,methods} from './mistvale-evolution-inlet-burst-safety.mjs'

const revision=version([...sources('mistvale-evolution-inlet-burst-matches.mjs')])
export const root=join(home,'burst-matches',revision)
export const modelDir=join(home,'..','inlet-early-threat','c09b14819a17de5add8edacfbbcfd5bd451408beacf488946f0ef3e5a7a6df32',
  'duel','4bb66f97d035f8694f34e5fb27c16ffcd5598dc98ddf934c95e4b18dc473f05d','e35b16039a7646232ccc01cb66e654761155893bb77c5ffde2da9b959d611911')
export function schedule(){
  const samples=[],panel=[]
  for(let index=184;index<=210;index++){
    const stamp=get(grid,'batch-'+index),plan=get(join(grid,String(index),stamp.grid),'plan')
    assert.deepEqual([digest(plan),plan.config.split],[stamp.grid,'search'])
    for(const map of plan.maps){
      if(map.players!==2||map.config.victory!=='leaders'||!map.config.townLimits?.actions)continue
      const row={i:map.i,source:stamp.grid,index}
      if([7254,6948].includes(map.i))samples.push({...row,seats:[map.i===7254?1:0],sample:true})
      if(index>=205)panel.push({...row,seats:map.seats,sample:false})
    }
  }
  assert.deepEqual([samples.length,panel.length],[2,24])
  return [...samples,...panel]
}
export function record(t,stats){
  const base=t.results.base
  for(const [arm,y] of Object.entries(t.results)){
    const s=stats[arm]??={n:0,changed:0,earlyOut:0,saved:0,newEarlyOut:0,wins:0,gained:0,lost:0,timeouts:0}
    s.n++
    s.changed+=Number(y.hash!==base.hash)
    s.earlyOut+=Number(y.early)
    s.saved+=Number(base.early&&!y.early)
    s.newEarlyOut+=Number(!base.early&&y.early)
    s.wins+=Number(y.win)
    s.gained+=Number(y.win&&!base.win)
    s.lost+=Number(base.win&&!y.win)
    s.timeouts+=Number(y.timeout)
  }
}
export function run(limit,verify){
  const models=get(modelDir,'model'),plan={revision,models:digest(models),split:'search',purpose:'diagnostic',methods,jobs:schedule()}
  assert.ok(Number.isInteger(limit)&&limit>=1&&limit<=plan.jobs.length)
  const release=verify?()=>{}:lock(root),M=native(),undo=installKnownForts(M),mask=protectedView(M)
  try{
    save(root,'plan',plan,verify)
    console.log(JSON.stringify({revision,limit}))
    let chain=digest(plan)
    const stats={sample:{},panel:{}}
    for(const [j,job] of plan.jobs.slice(0,limit).entries()){
      const {index,i,source}=job,[stage]=stages(index,index),map=stage.plan.maps.find(m=>m.i===i)
      const ref=artifact(stage,stage.rows.findIndex(r=>r.i===i),'base'),data=ref.one.data
      assert.equal(stage.grid,source)
      const name='map-'+(j+1),closed=existsSync(join(root,name+'.json')),dir=join(root,String(i))
      const meta={chain,job,split:'search',map},key=digest(meta)
      save(dir,'plan',meta,verify||closed)
      const rows=[]
      for(const seat of job.seats){
        function result(d){
          const out=d.result.outAt[seat]
          return {...terminal(d,seat),out,early:out!=null&&out<=models.duel.finalRound}
        }
        const results={base:result(data)},links={base:ref.link},events={}
        for(const arm of methods){
          const {one,link}=runOne(M,mask,map,seat,arm,dir,key,safety(arm,models),verify||closed,verify)
          const orders=one.orders[seat],prefix=orders[0]?.offset??data.trace.length
          assert.equal(one.data.combat,data.combat)
          assert.deepEqual(one.data.trace.slice(0,prefix),data.trace.slice(0,prefix))
          for(const e of orders)assert.deepEqual(one.data.trace[e.offset],[seat,e.round,e.action])
          results[arm]=result(one.data)
          links[arm]=link
          events[arm]={prefix,alarms:one.observations.map(t=>t.value),actions:orders.map(t=>[t.round,t.why])}
          console.log(JSON.stringify({i,seat,arm,orders:orders.length,win:results[arm].win,out:results[arm].out,rounds:results[arm].rounds}))
        }
        const row={i,seat,results,links,events}
        record(row,job.sample?stats.sample:stats.panel)
        rows.push(row)
      }
      const page={key,chain,i,rows,stats}
      save(root,name,page,closed||verify)
      chain=digest(page)
    }
    if(limit===plan.jobs.length)save(root,'summary',{chain,stats},verify)
  }finally{mask.close();undo();release()}
}
if(import.meta.main)run(Number(process.argv[2]??26),process.argv[3]==='--verify')
