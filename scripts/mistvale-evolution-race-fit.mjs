// The first 12 rotations initialize the predictors. On each later
// rotation freeze the model, grade all seats and only then append it.
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {parseArgs} from 'node:util'
import {setTimeout as delay} from 'node:timers/promises'
import {read,digest} from './mistvale-v13-auto-jobs.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {dir as fit,loadFrozen} from './mistvale-evolution-horizon-fit.mjs'
import {dir as data,readRows} from './mistvale-evolution-race-data.mjs'
import {fitModel} from './mistvale-evolution-race-learn.mjs'
import {allocate,archive,alternatives,choose,summary} from './mistvale-evolution-race-search.mjs'

export const revision=version([import.meta.url,'mistvale-evolution-race-search.mjs',
  'mistvale-evolution-race-learn.mjs','mistvale-evolution-horizon-fit.mjs'])
export const dir=join(data,'fit',revision)
const keys=['reference',...alternatives,'active']
const describe=rows=>Object.fromEntries(keys.map(k=>[k,summary(rows,k)]))
const start=12
export function frozen(n=24){
  assert.ok(Number.isSafeInteger(n)&&n>=start&&n<=24)
  const receipt=read(join(dir,'before-'+n+'.json'))
  const {model,selection,prior,terrains}=receipt
  assert.equal(receipt.n,n)
  assert.equal(receipt.revision,revision)
  const legacy=loadFrozen(n)
  assert.equal(prior,digest(legacy.summary))
  assert.deepEqual(terrains,legacy.summary.terrains)
  assert.equal(terrains.length,n*3)
  assert.equal(receipt.hash,digest([model,selection,prior,terrains]))
  return {receipt,model,selection,legacy}
}
export async function train({follow=false,verify=false}={}){
  if(follow&&!verify)while(!existsSync(join(data,'summary.json')))await delay(5000)
  const {info,rows}=readRows()
  const history=rows.slice(0,9*start),trials=[]
  const plan={revision,start,data:digest(info),arms:keys,multiplier:2}
  write(dir,'plan',plan,verify)
  let prev=digest(plan)
  for(let n=start;n<=24;n++){
    const legacy=loadFrozen(n),prior=digest(legacy.summary)
    const terrains=[...new Set(history.map(t=>t.terrain))]
    assert.deepEqual(terrains,legacy.summary.terrains)
    const selection=choose(trials),model=fitModel(history)
    const hash=digest([model,selection,prior,terrains])
    const receipt={n,revision,prev,prior,selection,terrains,model,hash}
    write(dir,'before-'+n,receipt,verify)
    if(n===24){
      const final={plan,hash,selection,prev,seats:trials.length,stats:describe(trials)}
      write(dir,'summary',final,verify)
      console.log(JSON.stringify({dir,...final}))
      break
    }
    const book=read(join(fit,'through-'+n+'.json'))
    assert.equal(book.frozen,prior)
    const items=rows.slice(n*9,n*9+9)
    assert.equal(new Set(items.map(t=>t.terrain)).size,3)
    const current=[]
    for(const [i,row] of items.entries()){
      const {q,id,seat,terrain}=row,baseline=book.trials[i]
      assert.ok(!terrains.includes(terrain))
      assert.deepEqual([id,seat,q.original],[baseline.id,baseline.seat,baseline.original])
      if(q.original.win)continue
      const budget=q.original.actions*2
      const {plans,cost}=baseline.search
      const methods={}
      for(const key of ['reference',...alternatives])
        methods[key]=allocate(q,plans.active,model,key,budget,k=>archive(row.trials[k]))
      const ref=methods.reference
      assert.deepEqual([!!ref.winner,ref.spent,ref.completed],
        [cost[2].active.won,cost[2].active.spent,cost[2].active.completed])
      methods.active=methods[selection.selected]
      current.push({id,seat,terrain,players:q.players,budget,methods})
    }
    trials.push(...current)
    history.push(...items)
    const stats=describe(trials)
    const entry={n,checkpoint:digest(receipt),source:digest(book),trials:current,stats}
    write(dir,'through-'+n,entry,verify)
    prev=digest(entry)
    console.log(JSON.stringify({n,seats:trials.length,used:selection.selected,
      wins:Object.fromEntries(keys.map(k=>[k,stats[k].wins]))}))
  }
}
if(import.meta.main){
  const {values:v}=parseArgs({options:{follow:{type:'boolean'},verify:{type:'boolean'}}})
  await train(v)
}
