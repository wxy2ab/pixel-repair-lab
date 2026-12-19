// No engine, player, replay or trainer. Inputs are sealed SEARCH results
// and the public R1 board as it was recorded before the first decision.
import assert from 'node:assert/strict'
import {existsSync,readFileSync} from 'node:fs'
import {join} from 'node:path'
import {home,get,digest,save} from './mistvale-evolution-inlet-purse-data.mjs'
import {decide,predict} from './mistvale-evolution-inlet-shoal-value.mjs'
import {common,infer,network,route} from './mistvale-evolution-inlet-lance-routing.mjs'

const eq=assert.deepEqual
const study=join(home,'shoal-study','a392b82ffb297232c528fb5c5c9bfb9c08d8a5bf77d1a4eba58f6439336d73ff')
const forecast=join(home,'shoal-forecast','603df8fe5c8755b03a32ba6ea47863ca68b2feb16cc8a2ddba0ad2b01c5cd84d')
const series=join(home,'shoal-series','48d9b5ad2487380457ac5ae349aaa6c577dc6cea0f0a1f5931d1e4885b8f4ac6')
const history=join(home,'..','inlet-shoal-board','4e7c974ffae47e748c4478b6d9d51aad067fc6ffeb157ade778b8ccb75992bb0')
const stream=join(home,'..','inlet-shoal-board-stream','a82b049c8803fcd666d02cd15a00e512c447fc844152ff4bd1f94478ba3631a8')
const boundary=9
const files=['lance-routing','shoal-value','shoal-policy']
export const plan={
  split:'search',model:network,common,
  inputs:Object.fromEntries(files.map(k=>[k,digest(readFileSync(new URL('./mistvale-evolution-inlet-'+k+'.mjs',import.meta.url),'utf8').replaceAll('\r\n','\n'))])),
  retrospective:{grid:[205,210],series:[1,boundary]},
  later:{series:[boundary+1,30],stop:'first unsealed page'},
  policy:'slots 2..4, foundry to caravan, leaders line to base, otherwise keep Shoal-Net map',
  primary:'paired win difference on every limited seat, timeout is not a win',
  secondary:'all seats, modes, players, switched arms, timeout differences',
  interval:{unit:'terrain',strata:['source','goal','players','limited'],seed:55660,samples:20000},
  study:'e74997d3166526e5c5a7421700add15c17c8c52bc5164b957a769b59cb15c8c2',
  forecast:'c156380b4c5f9204d2739a595e07474ea0f779a04f725c8a38362a9a32528126',
  stamp:'98bfee19aa6a74bd69825a930807e79ec7f2c455b020f189378099e918df6529',
  anchor:'54bf6ba6675aee10e8bf6466357df012274d9a095062cda4159e30a1765917df',
  stream:'554befa5d935553d63dfa2e4aa506ae6a09330609cc707248b6ea9946702c213'
}
export const root=join(home,'lance-routing',digest(plan))

// Explicitly freeze only the already seen policy, weights and nine-page
// boundary. The study cannot auto-freeze on first read of a new page.
export function freeze(verify=true){
  const original=get(study,'plan'),summary=get(study,'summary'),models=get(study,'models')
  const forecastPlan=get(forecast,'plan'),stamp=get(forecast,'stamp')
  const model=models.map.model
  eq([original.split,forecastPlan.split,original.common,digest(model)],['search','search',common,network])
  eq([digest(summary),summary.plan,summary.models,forecastPlan.models],[plan.study,digest(original),digest(models),summary.models])
  eq([digest(forecastPlan),stamp.plan,digest(stamp),digest(get(forecast,'closed-'+boundary))],
    [plan.forecast,plan.forecast,plan.stamp,plan.anchor])
  save(root,'weights',model,verify)
  save(root,'plan',plan,verify)
  return {model,summary,original,forecastPlan,stamp}
}

export function pair(model,row,view){
  const {i,seat,c,terrain,group}=row
  eq([view.i,view.seat],[i,seat])
  eq(group,[c.goal,c.slots?'limited':'open',c.n].join('/'))
  const original=decide(predict(model,c,view.x),common)
  const selected=infer({model},c,view.x)
  eq([original,selected],[row.routes.map,route(c,original)])
  // Only now look up paired terminal outcomes. No best-of-two fallback.
  function outcome(arm){
    const {win,timeout,winner,hash,rounds}=row.results[arm]
    eq([win,typeof timeout],[winner===seat,'boolean'])
    assert.ok(!(win&&timeout)&&Number.isSafeInteger(rounds)&&rounds>=0)
    assert.match(hash,/^[0-9a-f]{64}$/)
    return {arm,win,timeout,rounds,hash}
  }
  const before=outcome(original),after=outcome(selected)
  return {i,seat,terrain,players:c.n,goal:c.goal,slots:c.slots,base:outcome('base').win,before,after,
    winDelta:+after.win-before.win,timeoutDelta:+after.timeout-before.timeout}
}

export function totals(rows){
  const count=f=>rows.reduce((n,t)=>n+Number(f(t)),0)
  const before=count(t=>t.before.win),after=count(t=>t.after.win)
  const timeBefore=count(t=>t.before.timeout),timeAfter=count(t=>t.after.timeout)
  return {maps:new Set(rows.map(t=>t.terrain)).size,seats:rows.length,
    changes:count(t=>t.before.arm!==t.after.arm),differentTraces:count(t=>t.before.hash!==t.after.hash),
    base:count(t=>t.base),before,after,gained:count(t=>t.winDelta>0),lost:count(t=>t.winDelta<0),net:after-before,
    timeBefore,timeAfter,newTimeout:count(t=>t.timeoutDelta>0),avoidedTimeout:count(t=>t.timeoutDelta<0),timeNet:timeAfter-timeBefore}
}

// Keep all seats of a physical map together and resample within each stratum.
export function interval(rows){
  if(!rows.length)return null
  const {samples,seed}=plan.interval
  let h=seed
  const uniform=()=>(h=(Math.imul(h,1664525)+1013904223)>>>0)/4294967296
  const groups=Object.values(Object.groupBy(rows,t=>[t.source,t.goal,t.players,Number(!!t.slots)].join('/')))
    .map(g=>Object.values(Object.groupBy(g,t=>t.terrain)).map(m=>totals(m).net))
  const values=[]
  for(let j=0;j<samples;j++){
    let d=0
    for(const g of groups)for(let i=0;i<g.length;i++)d+=g[Math.floor(uniform()*g.length)]
    values.push(100*d/rows.length)
  }
  values.sort((a,b)=>a-b)
  return [values[samples*.025],values[samples*.975-1]].map(v=>+v.toFixed(2))
}

function report(rows,full){
  const stat=v=>({...totals(v),...(full?{paired95pp:interval(v)}:{})})
  const limited=rows.filter(t=>t.slots)
  const groups=(v,key,fn=totals)=>Object.fromEntries(Object.entries(Object.groupBy(v,key)).map(([k,ts])=>[k,fn(ts)]))
  return {all:stat(rows),limited:stat(limited),byGoal:groups(limited,t=>t.goal,stat),
    byPlayers:groups(limited,t=>t.players,stat),bySlots:groups(limited,t=>t.slots),
    byChange:groups(limited.filter(t=>t.before.arm!==t.after.arm),t=>[t.goal,t.before.arm,t.after.arm].join('/'))}
}

export function validatePage(rows,seen){
  const maps=Map.groupBy(rows,t=>t.terrain)
  eq([maps.size,rows.length,rows.filter(t=>t.slots).length],[36,108,72])
  for(const [terrain,ts] of maps){
    assert.match(terrain,/^[0-9a-f]{64}$/)
    const {i,players,goal,slots}=ts[0]
    assert.ok(!seen.has(terrain)&&!seen.has(i),'Repeated SEARCH map')
    seen.add(terrain);seen.add(i)
    assert.ok([2,3,4].includes(players)&&['leaders','eliminate'].includes(goal)&&[0,1,2,3,4].includes(slots))
    eq(ts.map(t=>[t.i,t.seat,t.players,t.goal,t.slots]),Array.from({length:players},(_,seat)=>[i,seat,players,goal,slots]))
  }
}

// Read the prior records only, never a live match or a partial result.
export function* pages(data,limit){
  const {summary,original,forecastPlan,stamp}=data
  const hist=get(history,'summary'),test=get(study,'test')
  eq([digest(hist),digest(test),test.length],[original.archive,summary.test,648])
  for(let page=205;page<=210;page++){
    const key=hist.pages.find(t=>t.index===page).key
    const header=get(history,'page-'+page),views=get(history,String(page))
    const rows=test.slice((page-205)*108,(page-204)*108)
    eq([digest(header),header.index,header.hash,header.schema],[key,page,digest(views),hist.features])
    assert.ok(rows.every(t=>Math.floor(t.i/36)===page))
    yield {source:'grid',page,seal:key,views,rows}
  }
  const seriesPlan=get(series,'plan'),boards=get(stream,'plan')
  eq([seriesPlan.split,boards.split,digest(seriesPlan),digest(boards)],['search','search',forecastPlan.source,plan.stream])
  let prior=digest(seriesPlan),chain=digest(stamp),boardChain=plan.stream
  for(let page=1;page<=limit;page++){
    if(!existsSync(join(forecast,'closed-'+page+'.json'))){
      assert.ok(page>boundary,'Missing retrospective page')
      break
    }
    const seal=get(forecast,'closed-'+page),receipt=get(series,'closed-'+page),header=get(stream,'page-'+page)
    eq([seal.b,seal.chain,seal.tag,seal.source,seal.board],[page,chain,stamp.tags[page-1],digest(receipt),digest(header)])
    eq([receipt.b,receipt.prior,header.b,header.chain,header.closed,header.schema],
      [page,prior,page,boardChain,seal.source,hist.features])
    const views=get(stream,String(page)),rows=get(forecast,'rows-'+page)
    eq([header.hash,seal.rows],[digest(views),digest(rows)])
    eq([...new Set(rows.map(t=>t.i))],forecastPlan.queue.slice((page-1)*36,page*36))
    prior=seal.source;boardChain=seal.board;chain=digest(seal)
    if(page===boundary)eq(chain,plan.anchor)
    yield {source:'series',page,seal:chain,views,rows}
  }
}

export function run(mode='--read',limit=30){
  assert.ok(['--read','--save','--verify'].includes(mode))
  assert.ok(Number.isInteger(limit)&&limit>=boundary&&limit<=30)
  const data=freeze(),seen=new Set(),retrospective=[],later=[],index=[]
  const store=(name,value)=>{if(mode!=='--read')save(root,name,value,mode==='--verify')}
  let last=0
  for(const {source,page,seal,views,rows} of pages(data,limit)){
    eq(views.length,rows.length)
    const paired=rows.map((row,j)=>({source,page,...pair(data.model,row,views[j])}))
    validatePage(paired,seen)
    const unseen=source==='series'&&page>boundary
    if(source==='series')last=page
    const key=source+'-'+page
    const summary={source,page,seal,later:unseen,rows:digest(paired),...report(paired,false)}
    store('rows-'+key,paired)
    store('page-'+key,summary)
    index.push({key,hash:digest(summary)})
    const group=unseen?later:retrospective
    group.push(...paired)
  }
  const result={plan:digest(plan),last,index,retrospective:report(retrospective,true),later:later.length?report(later,true):null}
  store('through-'+last,result)
  return result
}

if(import.meta.main){
  const [mode='--read',limit]=process.argv.slice(2)
  if(mode==='--freeze'){
    freeze(false)
    console.log(root)
  }else{
    const result=run(mode,limit===undefined?30:Number(limit))
    console.log(root,JSON.stringify({last:result.last,retrospective:result.retrospective.limited,later:result.later?.limited??null}))
  }
}
