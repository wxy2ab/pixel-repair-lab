// Test a conservative takeover rule on the same training population.
// Only the first two batches are diagnostic. Keep later results separate.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {setTimeout as wait} from 'node:timers/promises'
import {lock} from './train-mistvale-v13-auto.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {native,sources} from './mistvale-evolution-toll-eval-control.mjs'
import {runOne} from './mistvale-evolution-tideline-base.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {home,get,digest,save,alive} from './mistvale-evolution-inlet-purse-data.mjs'
import {protectedView} from './mistvale-evolution-inlet-sight.mjs'
import {stages} from './mistvale-evolution-inlet-polish.mjs'
import {artifact} from './mistvale-evolution-inlet-grid-snap.mjs'
import {root as parent} from './mistvale-evolution-inlet-rally-series.mjs'
import {margin} from './mistvale-evolution-inlet-rally-margin.mjs'

const revision=version([...sources('mistvale-evolution-inlet-rally-margin-series.mjs')])
export const root=join(home,'rally-margin',revision)

function score(stats,results){
  for(const [arm,y] of Object.entries(results)){
    const t=stats[arm]??={n:0,wins:0,timeout:0,gained:0,lost:0,changed:0}
    t.n++
    t.wins+=Number(y.win)
    t.timeout+=Number(y.timeout)
    t.gained+=Number(y.win&&!results.base.win)
    t.lost+=Number(!y.win&&results.base.win)
    t.changed+=Number(y.hash!==results.base.hash)
  }
}
export async function run(limit,mode){
  assert.ok(Number.isInteger(limit)&&limit>=1&&limit<=216&&['run','verify','follow'].includes(mode))
  const source=get(parent,'plan'),verify=mode==='verify'
  assert.deepEqual([source.split,source.first,source.last,source.primary],['search',205,210,'spread'])
  assert.ok(parent.endsWith(source.revision))
  const spec={revision,split:'search',source:digest(source),diagnosticThrough:206}
  const M=native(),undo=installKnownForts(M),mask=protectedView(M),release=verify?()=>{}:lock(root)
  try{
    save(root,'plan',spec,verify)
    console.log(JSON.stringify(spec))
    const stats={diagnostic:{},later:{}}
    let n=0,chain=digest(spec),upstream=digest(source)
    for(const stage of stages(205,210))for(const map of stage.plan.maps){
      const name='map-'+(++n),i=map.i,index=stage.index
      const path=join(parent,name+'.json'),dir=join(root,String(i))
      while(mode==='follow'&&!existsSync(path)&&alive(parent))await wait(15000)
      if(mode==='follow'&&!existsSync(path))return
      const page=get(parent,name),plan=get(join(parent,String(i)),'plan'),input=get(join(parent,String(i)),'rows')
      assert.deepEqual([page.chain,page.index,page.i,page.key,page.hash,plan.chain,plan.source,
        input.i,input.rows.map(r=>r.seat)],[upstream,index,i,digest(plan),digest(input),upstream,stage.grid,i,map.seats])
      upstream=digest(page)
      const job={chain,upstream,i,index,split:'search'},key=digest(job),closed=existsSync(join(root,name+'.json'))
      save(dir,'plan',job,closed||verify)
      const rows=[]
      for(const row of input.rows){
        const {seat,first}=row,base=row.results.base,spread=row.results.spread
        const j=stage.rows.findIndex(t=>t.i===i&&t.seat===seat)
        assert.deepEqual([stage.rows[j].results.base,row.links.base],[base,stage.rows[j].links.base])
        // Before the first possible spread intervention, the two actors
        // have exactly the same history. A rejection can only delay it.
        let y=base,link=row.links.base
        if(first.spread){
          const old=artifact(stage,j,'base').one.data,offset=first.spread.offset
          const trial=runOne(M,mask,map,seat,'margin',dir,key,margin,verify||closed,verify)
          const actual=trial.one.data
          assert.equal(actual.combat,old.combat)
          assert.deepEqual(actual.trace.slice(0,offset),old.trace.slice(0,offset))
          for(const o of trial.one.orders[seat])assert.deepEqual(actual.trace[o.offset],[seat,o.round,o.action])
          y=terminal(actual,seat)
          link=trial.link
          console.log(JSON.stringify({i,seat,base:base.win,spread:spread.win,margin:y.win,reused:y.hash===base.hash}))
        }else assert.deepEqual(spread,base)
        const results={base,spread,margin:y}
        rows.push({i,seat,results,links:{base:row.links.base,spread:row.links.spread,margin:link}})
        score(index<=spec.diagnosticThrough?stats.diagnostic:stats.later,results)
      }
      save(dir,'rows',rows,closed||verify)
      const record={chain,key,index,i,hash:digest(rows),stats}
      save(root,name,record,closed||verify)
      chain=digest(record)
      if(n===limit&&limit<216)return
    }
    save(root,'summary',{chain,stats},verify)
  }finally{mask.close();undo();release()}
}
if(import.meta.main)await run(Number(process.argv[2]??216),process.argv[3]?.slice(2)??'run')
