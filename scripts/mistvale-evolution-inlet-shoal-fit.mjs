import assert from 'node:assert/strict'
import {join} from 'node:path'
import {version} from './mistvale-evolution-jobs.mjs'
import {sources} from './mistvale-evolution-toll-eval-control.mjs'
import {home,get,digest,save} from './mistvale-evolution-inlet-purse-data.mjs'
import {data,root as logs} from './mistvale-evolution-inlet-shoal-log.mjs'
import {fit,select,score,totals} from './mistvale-evolution-inlet-shoal-learn.mjs'
import {compare} from './mistvale-evolution-inlet-hex-review.mjs'
import {root as prior} from './mistvale-evolution-inlet-tide-fit.mjs'
const revision=version([...sources('mistvale-evolution-inlet-shoal-fit.mjs')])
export const root=join(home,'shoal-fit',revision)
const eq=assert.deepEqual
export function panel(first,last){
  const rows=[],seen=new Set(),p=get(logs,'summary')
  for(let j=first;j<=last;j++){
    eq(p.pages[j-184],get(logs,'page-'+j))
    for(const [tile,rs] of Map.groupBy(data(j),t=>t.terrain)){
      assert.ok(!seen.has(tile));seen.add(tile)
      eq(rs.map(t=>t.seat).sort(),Array.from({length:rs.length},(_,k)=>k))
      rows.push(...rs)
    }
  }
  eq(seen.size,36*(last-first+1))
  return rows
}
export function report(rows){
  const search=rows.map(t=>{
    const results={},routes={}
    for(const [k,r] of Object.entries(t.calls)){routes[k]=k;results[k]={win:!!r.hit,timeout:false}}
    return {i:t.i,seat:t.seat,results,routes}
  })
  const by=f=>Object.fromEntries([...Map.groupBy(rows,f)].map(([name,g])=>[name,totals(g)]))
  return {all:totals(rows),players:by(t=>t.c.n),modes:by(t=>t.group),live:compare(rows,'live','base'),
    vsFull:compare(search,'switch','full'),vsPair:compare(search,'switch','pair'),vsDeadline:compare(search,'switch','deadline')}
}
export function run(verify){
  const input=get(logs,'summary')
  const plan={revision,source:digest(input),split:'search',train:[184,200],cal:[201,204],test:[205,210],
    metric:'strict improvements within twice the reference command count, all players charged',
    primary:'switch vs full, same ordered schedule and width',secondary:'live vs V13.12',usage:'retrospective only'}
  eq(input.plan,digest(get(logs,'plan')))
  console.log(root)
  save(root,'plan',plan,verify)
  const train=panel(184,200),cal=panel(201,204)
  const frozen=fit(train),tune=select(frozen,cal)
  const ticket={plan:digest(plan),model:digest(frozen),train:digest(train),cal:digest(cal),...tune}
  save(root,'model',frozen,verify);save(root,'ticket',ticket,verify)
  console.log(JSON.stringify({live:tune.players[0],search:tune.engines[0]}))
  const test=panel(205,210),seen=new Set([...train,...cal].map(t=>t.terrain))
  assert.ok(seen.size===756&&test.every(t=>!seen.has(t.terrain)))
  const rows=test.map(t=>score(frozen,t,tune.chosen)),stats=report(rows)
  const limited=rows.filter(t=>t.c.slots),refs=get(prior,'test')
  eq(get(prior,'summary').rows,digest(refs))
  eq(limited.map(t=>[t.i,t.seat,t.results]),refs.map(t=>[t.i,t.seat,t.results]))
  stats.limited=totals(limited)
  stats.table=compare(limited.map((t,j)=>({i:t.i,seat:t.seat,routes:{a:'a',b:'b'},results:{
    a:{win:!!t.calls.switch.hit,timeout:false},b:{win:!!refs[j].calls.table.hit,timeout:false}}})),'a','b')
  save(root,'test',rows,verify)
  save(root,'summary',{ticket:digest(ticket),test:digest(rows),stats},verify)
  console.log(JSON.stringify({all:stats.all,live:stats.live.all,vsFull:stats.vsFull.all,table:stats.table.all}))
}
if(import.meta.main)run(process.argv.includes('--verify'))
