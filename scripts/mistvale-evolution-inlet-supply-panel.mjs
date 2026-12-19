// Pre-registered, independent development set. One attempt per seat.
// Excludes the prior grids, old training pool and targeted extra boards.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {version,environment} from './mistvale-evolution-jobs.mjs'
import {sources} from './mistvale-evolution-toll-eval-control.mjs'
import {boards} from './mistvale-evolution-rank-boards.mjs'
import {home,get,save,digest} from './mistvale-evolution-inlet-purse-data.mjs'
import {queue as gaps} from './mistvale-evolution-inlet-gap-bank.mjs'
import {queue as halves} from './mistvale-evolution-inlet-prospect-bank.mjs'
import {queue as pairs} from './mistvale-evolution-inlet-pivot-bank.mjs'
import {history} from './mistvale-evolution-inlet-continuation-bank.mjs'
import {domain} from './mistvale-evolution-inlet-flow.mjs'
import {opponent,validate} from './mistvale-evolution-tideline-base.mjs'
import {root as fit} from './mistvale-evolution-inlet-supply-fit.mjs'
import {setup as grid} from './mistvale-evolution-inlet-grid-match.mjs'

const revision=version([...sources('mistvale-evolution-inlet-supply-panel.mjs')])
export const root=join(home,'../inlet-supply-panel',revision)
export const indices=Array.from({length:12},(_,j)=>15005+j)
const range=n=>Array.from({length:n},(_,j)=>j)
export function balanced(maps){
  validate(maps,'dev')
  assert.deepEqual(maps.map(m=>m.i),range(432).map(j=>15005*36+j))
  for(const index of indices){
    const ms=maps.filter(t=>t.index===index)
    assert.equal(ms.length,36)
    const groups=Map.groupBy(ms,t=>domain(t.config))
    assert.equal(groups.size,12)
    for(const [g,subset] of groups)assert.equal(subset.length,g.includes('/limited/')?4:2)
    for(const n of [2,3,4]){
      const subset=ms.filter(m=>m.players===n)
      assert.equal(subset.length,12)
      for(const seat of range(n))assert.deepEqual(subset.map(m=>m.config.races[seat]).sort(),range(6).flatMap(i=>[i,i]))
      for(const k of ['mode','size','victory','fog','richness']){
        const counts=Array.from(Map.groupBy(subset,m=>m.config[k]).values(),xs=>xs.length)
        assert.deepEqual(counts,['mode','size','victory'].includes(k)?[6,6]:[4,4,4])
      }
    }
  }
}
export function parameters(){
  const {config,key}=grid(),ticket=get(fit,'ticket'),heads=get(fit,'heads')
  assert.deepEqual([key,config.split,config.maps.at(-1).index,config.opponent,config.engine],
    ['25a19a736a36e3bb7216a0e8053da9b71726c97a9a78bb04ef66c9ba83f2a9e2','dev',15004,opponent,environment()])
  assert.deepEqual([digest(heads),ticket.heads,ticket.selection.challenger,get(fit,'plan').split],
    ['ce2f33e05486108a4b0637400792d83054f1f575694238b35a043fc8e7345529',digest(heads),'quote','search'])
  return {quote:heads.players.quote,open:config.weights}
}
export function reserve(verify){
  const previous=history(),sets=[gaps(),halves(),pairs()]
  const terrain=new Set([...previous.excluded,...sets.flatMap(s=>s.maps.map(m=>m.terrain))])
  const prior=get(join(home,'../inlet-grid-bank'),'manifest')
  assert.equal(digest(prior),'8884451f4a48bf892939aa177f5bd0fee0d4cdf5bb1d6a21c3f42ac6a11d6ae9')
  const seeds=new Set([...previous.seeds,...prior.maps.map(m=>m.config.seed)])
  const models=parameters()
  const maps=[],inputs=[]
  for(const index of indices){
    assert.ok(!existsSync(join(home,'../routing/dev/batch-'+index)))
    const panel=boards(index)
    inputs.push([index,panel.hash])
    for(const [i,tasks] of Map.groupBy(panel.tasks,t=>t.i)){
      const {row}=panel.load(tasks[0])
      for(const t of tasks)assert.deepEqual(panel.load(t).row,{...row,seat:t.seat})
      const {terrain:hash,config,split,rival}=row
      assert.deepEqual([split,rival,config.sides,i],['dev','v1312',tasks.length,index*36+maps.length%36])
      assert.ok(!terrain.has(hash)&&!seeds.has(config.seed))
      maps.push({index,i,terrain:hash,players:tasks.length,seats:tasks.map(t=>t.seat),config})
    }
  }
  balanced(maps)
  const plan={revision,split:'dev',engine:environment(),opponent,inputs,indices,models:digest(models),
    history:previous.key,excluded:terrain.size,extra:sets.map(t=>t.key),maps,
    primary:'Frozen public fifth-turn quote on limited, frozen Grid on open vs V13.12, all seats, no search retries.',
    strata:'Paired by map and starting combat stream, 95% whole-map bootstrap by player count; report limited separately.',
    timeout:'No credit for timeout. No export or promotion from development.'}
  const seal={key:digest(plan),maps:maps.length,seats:maps.reduce((n,t)=>n+t.players,0),
    limited:maps.filter(t=>t.config.townLimits?.actions).length}
  for(const [k,v] of Object.entries({models,plan,seal}))save(root,k,v,verify)
  return seal
}
if(import.meta.main)console.log(JSON.stringify(reserve(process.argv.includes('--verify'))))
