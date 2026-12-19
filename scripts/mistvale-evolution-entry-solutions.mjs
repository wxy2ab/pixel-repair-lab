// Append economic retries to the verified development book. Keep every
// witness even when a second win finishes earlier or with fewer losses.
import assert from 'node:assert/strict'
import {join,relative} from 'node:path'
import {read,digest} from './mistvale-v13-auto-jobs.mjs'
import {root,version,packed} from './mistvale-evolution-jobs.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {readPanel} from './mistvale-evolution-routing-games.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {winners,replay} from './mistvale-evolution-entry-book.mjs'
import {select} from './mistvale-evolution-entry-retry-check.mjs'

const previous='229c19021fe5ad6a1266a5ebfd37c400bf29858222dc54fafc865de5ca4906e8'
const reserve='650488b5e545b5127200de8f8ee8c0ac98af5a71634f856d9987226cbda2ab60'
const revision=version([import.meta.url,...['entry-reserve','entry-book','entry-retry-check']
  .map(t=>'mistvale-evolution-'+t+'.mjs')])
function ledger(folder,key){
  const dir=join(folder,key)
  const plan=read(join(dir,'plan.json')),summary=read(join(dir,'summary.json')),rows=read(join(dir,'rows.json'))
  assert.equal(digest(plan),key)
  assert.equal(summary.key,key)
  assert.equal(digest(rows),summary.hash)
  return {dir,plan,rows,summary}
}
export function solutions(verify=false){
  assert.doesNotMatch([process.env.NODE_OPTIONS,...process.execArgv].join(' '),/mistvale-v13-fast/)
  const {folder,id}=select(true),M=runtime()
  const old=ledger(join(folder,'book'),previous),extra=ledger(join(folder,'reserve'),reserve)
  assert.equal(old.plan.id,id)
  assert.equal(extra.plan.id,id)
  const plan={revision,id,previous,reserve,sources:[old.summary.hash,extra.summary.hash]}
  const key=digest(plan),out=join(folder,'solutions',key)
  const envs=[20,21].map(k=>readPanel('dev',k).env)
  const updates=[],added=[],used=new Set()
  const rows=old.rows.map((t,j)=>{
    const options=t.options.slice()
    const env=envs[Math.floor(j/108)],task=env.input.tasks[j%108]
    assert.deepEqual([task.seat,task.i],[t.seat,t.i])
    for(const u of extra.rows.filter(r=>r.terrain===t.terrain&&r.seat===t.seat)){
      assert.equal(u.i,t.i)
      assert.ok(!used.has(u.j))
      used.add(u.j)
      const file=join(extra.dir,'games',u.j+'.json.gz')
      const {data,link}=packed(file),proof=env.input.load(task)
      assert.equal(digest([digest([reserve,u.j,proof,u.mode]),data]),link)
      assert.equal(link,u.link)
      assert.equal(data.terrain,t.terrain)
      assert.deepEqual(terminal(data,t.seat),u.result)
      if(u.result.win)replay(M,proof.row.config,data,t.seat)
      options.push({name:u.mode,file:relative(root,file).replaceAll('\\','/'),result:u.result})
    }
    const best=winners(options)[0]
    if(best&&best.name!==t.chosen)(t.chosen?updates:added).push([t.i,t.seat,t.chosen,best.name])
    return {...t,options,chosen:best?.name??null}
  })
  assert.equal(extra.rows.length,used.size)
  const solved=rows.filter(t=>t.chosen)
  const groups=[...Map.groupBy(rows,t=>t.terrain).values()]
  const summary={key,hash:digest(rows),total:rows.length,solved:solved.length,added,updates,
    maps:groups.length,covered:groups.filter(g=>g.some(t=>t.chosen)).length,
    complete:groups.filter(g=>g.every(t=>t.chosen)).length,
    byPlayers:[2,3,4].map(n=>solved.filter(t=>t.players===n).length),
    remaining:rows.filter(t=>!t.chosen).map(t=>[t.i,t.seat])}
  write(out,'plan',plan,verify)
  write(out,'rows',rows,verify)
  write(out,'summary',summary,verify)
  console.log(JSON.stringify({...summary,remaining:summary.remaining.length}))
}
if(import.meta.main)solutions(process.argv.includes('--verify'))
