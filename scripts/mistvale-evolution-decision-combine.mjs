// Join a frozen first panel with an untouched follow-up. Preserve both
// component reports, and recompute paired intervals over whole maps.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync,readFileSync} from 'node:fs'
import {parseArgs} from 'node:util'
import {setTimeout as delay} from 'node:timers/promises'
import {digest,read,save} from './mistvale-v13-auto-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {report} from './mistvale-evolution-campaign-stats.mjs'
import {checkRotation} from './mistvale-evolution-horizon-eval.mjs'
import {frozen,dir} from './mistvale-evolution-decision-fit.mjs'
import {load,render} from './mistvale-evolution-decision-report.mjs'

const indices=[7,8],methods=['base','shared','decision']
export const folder=join(dir,'evaluation','combined-7-8')
export async function combine({follow=false,verify=false}={}){
  const {summary}=frozen(),pairs=[],rows=[],tables=[]
  for(const index of indices){
    const home=join(dir,'evaluation','dev-'+index)
    const file=join(home,'summary.json')
    if(follow&&!verify)while(!existsSync(file))await delay(10000)
    const stats=read(file),games=read(join(home,'decisions.json'))
    assert.equal(stats.hash,digest(games))
    assert.equal(stats.frozen,digest(summary))
    assert.deepEqual(stats.indices,[index])
    assert.equal(stats.model,summary.model)
    assert.equal(stats.primary,'decisionVsBase')
    const table=load(index)
    assert.equal(games.length,table.rows.length)
    for(const [i,r] of games.entries()){
      const item=table.rows[i]
      assert.deepEqual([r.i,r.players,r.seat],[item.i,item.players,item.seat])
      assert.deepEqual(methods.map(k=>r.results[k].hash),item.results.map(g=>g.hash))
    }
    pairs.push({index,hash:digest(stats),revision:stats.revision,base:stats.sources})
    tables.push(table)
    rows.push(...games)
  }
  assert.equal(new Set(pairs.map(t=>t.revision)).size,1)
  assert.equal(checkRotation(rows,summary.terrains),72)
  assert.equal(rows.length,216)
  const stats=report(rows,methods),hash=digest(rows)
  const programs={}
  for(const [arm,used] of Map.groupBy(rows,t=>t.arm??'keep')){
    const count=fn=>used.filter(({results:r})=>fn(r.decision,r.base,r.shared)).length
    programs[arm]={seats:used.length,wins:count(t=>t.win),timeouts:count(t=>t.timeout),
      gained:count((t,b)=>t.win&&!b.win),lost:count((t,b)=>!t.win&&b.win),
      vsShared:count((t,b,s)=>t.win&&!s.win)-count((t,b,s)=>!t.win&&s.win)}
  }
  const result={model:summary.model,indices,primary:'decisionVsBase',pairs,hash,stats,programs}
  const html=render({...tables[0],indices,stats,hash,rows:tables.flatMap(t=>t.rows)})
  const file=join(folder,'逐局决策.html')
  write(folder,'summary',result,verify)
  if(verify||existsSync(file))assert.equal(readFileSync(file,'utf8'),html)
  else save(file,html)
  console.log(JSON.stringify({folder,hash,programs,all:stats.all}))
  return result
}
if(import.meta.main){
  const {values:v}=parseArgs({options:{verify:{type:'boolean'},follow:{type:'boolean'}}})
  await combine(v)
}
