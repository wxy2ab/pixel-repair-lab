// A game ending at the cap does not imply our own army was idle or
// even alive by that point. Preserve individual timeout evidence.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {version,root} from './mistvale-evolution-jobs.mjs'
import {get,verified} from './mistvale-evolution-cairn-arena.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'

const parent='27df77933ddb920905efbc42e164c90cc2dcc77e6417a4114e06f02f50a776ce'
const home=join(root,'training/mistvale/evolution')
const src=join(home,'inlet-return-field',parent),input=get(src,'plan')
const rows=get(src,'rows'),summary=get(src,'summary')
assert.deepEqual([digest(input),digest(rows),input.split],[parent,summary.hash,'search'])
const plan={parent,hash:summary.hash,revision:version([import.meta.url]),split:'search'}
const key=digest(plan),dir=join(home,'inlet-return-audit',key)
export function classify(d,seat){
  const end=d.trace.at(-1)[1],{lordHP,survivors,outAt}=d.result
  const recent=d.trace.filter(([k,r])=>k===seat&&r>end-10)
  const count=kind=>recent.filter(([, ,a])=>a.kind===kind).length
  return {end,outAt:outAt[seat],hp:lordHP[seat],army:survivors[seat],attacks:count('attack'),moves:count('move')}
}
const cases=[]
for(const {index,grid,hash} of input.stages){
  const folder=join(home,'inlet/grid',input.grid,String(index),grid)
  const p=get(folder,'plan'),items=get(folder,'rows')
  assert.deepEqual([digest(p),p.config.split,digest(items)],[grid,'search',hash])
  for(const [j,{i,seat,results,links,group}] of items.entries()){
    if(!group.includes('/limited/'))continue
    const map=p.maps.find(t=>t.i===i)
    for(const arm of ['base','caravan','foundry']){
      if(!results[arm].timeout)continue
      const source=p.tasks[j].items.find(t=>t.arm===arm)
      assert.equal(source.from,arm)
      const k=source.link?p.stamp.key:grid
      const where=source.link?join(home,'inlet/resume',input.resume,String(index),k):folder
      const {one,link,receipt}=verified(where,k,map,arm==='base'?null:seat,arm)
      assert.deepEqual([terminal(one.data,seat),link,receipt.hash],[results[arm],links[arm],results[arm].hash])
      cases.push({index,i,seat,group,arm,link,...classify(one.data,seat)})
    }
  }
}
for(const [j,t] of rows.entries()){
  const {map,seat}=input.tasks[j]
  const {one,link}=verified(src,parent,map,seat,t.arm)
  assert.deepEqual([terminal(one.data,seat),link],[t.result,t.link])
  if(t.result.timeout)cases.push({index:t.index,i:t.i,seat,arm:t.arm,group:'leaders/limited/4',link,...classify(one.data,seat)})
}
function analyze(items){
  const count=f=>items.filter(f).length
  return {timeout:items.length,eliminated:count(t=>t.outAt!==null),alive:count(t=>t.hp>0),
    aliveAndAttacking:count(t=>t.hp>0&&t.attacks>0)}
}
const armCounts=Object.fromEntries([...Map.groupBy(cases,t=>t.arm)].map(([k,r])=>
  [k,{all:analyze(r),leaders4:analyze(r.filter(t=>t.group==='leaders/limited/4'))}]))
const result={key,hash:digest(cases),armCounts}
for(const [k,v] of Object.entries({plan,cases,summary:result}))write(dir,k,v,process.argv.includes('--verify'))
console.log(JSON.stringify(result))
