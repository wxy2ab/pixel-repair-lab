// Replay a search budget one completion at a time. The branch scores
// have been sealed at +5. Only the finish callback reads a terminal label.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {read,digest} from './mistvale-v13-auto-jobs.mjs'
import {version,packed} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {home} from './mistvale-evolution-maneuver-games.mjs'
import {run as initial} from './mistvale-evolution-maneuver-search.mjs'
import {run as audit} from './mistvale-evolution-maneuver-rejected.mjs'
import {candidates,improve,train,best} from './mistvale-evolution-maneuver-retry.mjs'
const revision=version([import.meta.url,'mistvale-evolution-maneuver-retry.mjs',
  'mistvale-evolution-maneuver-search.mjs','mistvale-evolution-maneuver-rejected.mjs'])

export async function fit(verify=false){
  const a=await initial({verify:true}),b=await audit({verify:true})
  for(const set of [a,b])assert.deepEqual(read(join(set.db.dir,'verified.json')),
    {parent:set.parent,wins:set.rows.filter(r=>r.actual.result.win).map(t=>t.link)})
  const plan={revision,selected:a.parent,other:b.parent,source:a.db.key,order:a.db.tasks.map(t=>t.job.id)}
  const key=digest(plan),dir=join(home,'maneuver-retry',key)
  const locked=verify||existsSync(join(dir,'summary.json'))
  write(dir,'plan',plan,locked)
  const rows=[],snapshots=[],terrains=new Set()
  let prior={}
  for(const [block,tasks] of Map.groupBy(a.db.tasks,t=>t.job.id.split('-')[0])){
    const batch=[]
    snapshots.push({block,prior})
    for(const {job,file} of tasks){
      assert.ok(!terrains.has(job.base.terrain))
      terrains.add(job.base.terrain)
      const {graph,results}=packed(file)
      const options=candidates(graph,a.db.plan.scripts)
      const extra=b.all.filter(t=>t.job.id===job.id)
      assert.equal(options.length,results.length+extra.length)
      const finish=(i,hash)=>{
        assert.equal(hash,graph.nodes[i].hash)
        const arm='leaf-'+i,index=graph.chosen.indexOf(i)
        const record=index>=0?results[index]:packed(extra.find(t=>t.arm===arm).file)
        const row=(index>=0?a:b).rows.find(t=>t.id===job.id&&t.arm===arm)
        assert.equal(record.link,row.link)
        assert.equal(hash,record.log.at(-1).hash)
        return {link:row.link,result:row.actual.result,orders:record.data.events.length}
      }
      const first=await improve({options,finish,budget:2})
      assert.deepEqual(first.completed.map(t=>t.i),graph.chosen)
      const full=await improve({options,finish,history:first.completed,budget:options.length,prior})
      const fixed=await improve({options,finish,budget:options.length})
      assert.equal(full.pending.length,0)
      assert.deepEqual(new Set(full.completed.map(t=>t.link)),new Set(fixed.completed.map(t=>t.link)))
      batch.push(...full.completed)
      rows.push({id:job.id,start:graph.root.start,history:full.completed,static:fixed.completed.map(t=>t.i),
        first:first.best,final:full.best})
    }
    prior=train(batch,prior)
  }
  const curve=learned=>Array.from({length:6},(_,j)=>{
    const visits=rows.map(t=>(learned?t.history:t.static.map(i=>t.history.find(u=>u.i===i))).slice(0,j+1))
    const wins=visits.map(best).filter(Boolean)
    return {width:j+1,attempts:visits.flat().length,wins:wins.length,
      shortest:wins.reduce((s,t)=>s+t.result.rounds,0),losses:wins.reduce((s,t)=>s+t.result.losses,0)}
  })
  const summary={key,rows:digest(rows),snapshots:digest(snapshots),prior,learned:curve(true),static:curve(false),
    solved:rows.filter(t=>t.final).map(t=>({id:t.id,firstVictory:t.history.findIndex(u=>u.result.win)+1,
      bestAt:t.history.indexOf(t.final)+1,rounds:t.final.result.rounds,losses:t.final.result.losses}))}
  assert.equal(summary.learned.at(-1).attempts,a.summary.unique)
  write(dir,'rows',rows,locked)
  write(dir,'snapshots',snapshots,locked)
  write(dir,'summary',summary,locked)
  console.log(JSON.stringify(summary))
  return summary
}
if(import.meta.main)await fit(process.argv.includes('--verify'))
