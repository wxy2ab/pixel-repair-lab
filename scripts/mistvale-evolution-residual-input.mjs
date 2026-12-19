// Snapshot the unsolved training games at fixed cumulative budgets.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {read,digest,stagePath} from './mistvale-v13-auto-jobs.mjs'
import {root,packed} from './mistvale-evolution-jobs.mjs'
import {inspect} from './mistvale-evolution-expeditions.mjs'

export const base=join(root,'training/mistvale/evolution')
export function unresolved(stage){
  assert.ok([4,5].includes(stage))
  const dir=join(base,stage===4?'expeditions/river-4-12':'deepening/river-5-4')
  const until=stage===4?16:8
  const config=read(join(dir,'config.json')),summary=read(join(dir,'until-'+until+'.json'))
  const {key,games}=summary
  assert.equal(digest(config),key)
  assert.deepEqual(games.map(t=>t.i),config.jobs.map(t=>t.i))
  function load(i){
    const job=config.jobs.find(t=>t.i===i),t=games.find(t=>t.i===i)
    assert.ok(job&&t&&!t.win)
    const {row,hash}=packed(join(stagePath(join(base,'river'),stage),'search',i+'.json.gz'))
    assert.equal(digest(row),job.origin)
    assert.equal(hash,job.origin)
    assert.equal(row.i,i)
    assert.ok((row.split===undefined||row.split==='search')&&row.config.seed>0&&row.config.seed<0x80000000)
    const records=[]
    let link=digest([key,job])
    if(stage===5){
      const {result}=packed(join(base,'validation/river-5-4/games',i+'.json.gz'))
      assert.equal(digest(result),job.hash)
      assert.ok(!result.extra.win)
      records.push(...result.extra.records)
    }
    for(let k=records.length;k<=t.attempts;k++){
      const data=packed(join(dir,'games',String(i),k+'.json.gz'))
      assert.equal(data.prev,link)
      assert.ok(!data.win)
      link=digest([link,data.record,data.restored,data.win])
      assert.equal(data.hash,link)
      records.push(data.record)
    }
    assert.equal(link,t.link??t.hash)
    assert.equal(records.length,t.attempts+1)
    inspect(row,{records})
    return {row,records,pool:config.pool}
  }
  return {load,hash:digest(summary),tasks:games.filter(t=>!t.win).map(({i})=>({stage,i}))}
}
