// Same-seat counterfactuals. Only the "search" namespace is allowed.
// Tag each available divergence in the actual order seen by the driver.
// Initial alternatives and the value of waiting have different clocks.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {parseArgs} from 'node:util'
import {read,digest} from './mistvale-v13-auto-jobs.mjs'
import {root,version} from './mistvale-evolution-jobs.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {readPanel,load} from './mistvale-evolution-routing-games.mjs'
import {samples} from './mistvale-evolution-entry-data.mjs'
import {reviewed} from './mistvale-evolution-entry-review.mjs'
import {trials} from './mistvale-evolution-mandate-games.mjs'
import {menuInput} from './mistvale-evolution-mandate-policy.mjs'

const revision=version([import.meta.url,...['mandate-games','mandate','mandate-policy',
  'entry-data','entry-review','routing-games','duty-trial'].map(t=>'mistvale-evolution-'+t+'.mjs')])
export const dir=join(root,'training/mistvale/evolution/mandate',revision)
export const columns=['shared','now','defer','original','purchase']
export function timeline({seat,trace,menu,first,bid}){
  const events=[]
  if(first){
    const offset=trace.findIndex(([k,r])=>k===seat&&r===first.round)
    events.push({arms:[1,2],x:first.input,offset})
  }
  if(menu)events.push({arms:[3],x:menuInput(menu.kind,menu.plans,menu.choice),offset:menu.offset})
  if(bid){
    assert.deepEqual(trace[bid.offset],[seat,bid.round,bid.before.action])
    assert.notEqual(bid.before.action.kind,bid.after.action.kind)
    assert.deepEqual(bid.action,bid.after.action)
    events.push({arms:[4],x:bid.x,offset:bid.offset})
  }
  for(const t of events){
    assert.equal(trace[t.offset]?.[0],seat)
    assert.equal(t.x.length,({1:64,3:55,4:69})[t.arms[0]])
    assert.ok(t.x.every(Number.isFinite))
  }
  // Tactical proposals run at turn entry. An economy menu runs when
  // retrieving the order and a cross-category swap can only follow it.
  return events.sort((a,b)=>a.offset-b.offset||a.arms[0]-b.arms[0])
}
export function budget(trace,seat,bid){
  const counts=[0,0],later=[]
  for(const [k,r,a] of trace.slice(bid.offset)){
    if(r>bid.round+2)break
    if(k!==seat||!['hireHero','recruit'].includes(a.kind))continue
    counts[+(a.kind==='hireHero')]++
    later.push([r,a.hero??a.type])
  }
  return {counts,later}
}
export function assemble(index,verify=false){
  assert.ok(Number.isInteger(index)&&index>=0&&index<16384)
  const group='search-'+index
  const db=trials.readTrial(group,'swap'),panel=readPanel('search',index)
  const timing=samples(index),review=reviewed(group)
  assert.equal(db.plan.source,panel.book.hash)
  const plan={revision,index,panel:panel.book.hash,swap:db.summary.hash,
    timing:timing.summary.hash,review:review.totals.hash}
  const rows=db.jobs.map((job,j)=>{
    const {row,data}=load(panel.env,panel.env.input.tasks[j])
    assert.deepEqual(row,panel.book.rows[j])
    const first=review.rows[j],r=timing.rows[j],other=trials.unpack(job)
    assert.deepEqual(other.row,db.rows[j])
    const {i,seat,players,terrain}=row
    for(const t of [first,r])assert.deepEqual([t.i,t.seat,t.key,t.j],[i,seat,terrain,j])
    const g=r.games[0]
    assert.deepEqual(g[0],first.outcome)
    assert.deepEqual(g[0],other.row.results.control)
    assert.deepEqual(first.first?.input??null,r.input)
    assert.equal(first.second?.round??null,r.later)
    const shared=data.shared??data.base,menu=shared.menus.find(m=>m.choice)
    const bid=other.data.events[0]
    assert.ok(other.data.events.length<=1)
    if(menu)assert.deepEqual([menu.kind,menu.choice,menu.plans],[row.menu.kind,row.menu.choice,row.menu.plans])
    const events=timeline({seat,trace:shared.trace,first:first.first,menu,bid})
    const games=[...g,terminal(data.base,seat),other.row.results.trial]
    for(const arm of [1,2,3,4])if(!events.some(t=>t.arms.includes(arm))||arm===2&&!first.second)
      assert.deepEqual(games[arm],games[0])
    const trade=bid?{before:bid.before,after:bid.after,round:bid.round,offset:bid.offset,
      short:[budget(shared.trace,seat,bid),budget(other.data.trace,seat,bid)]}:null
    return {key:terrain,index,j,i,seat,players,events,games,later:r.later,trade}
  })
  const swaps=rows.filter(t=>t.trade)
  const series=f=>swaps.filter(f).length
  const summary={plan:digest(plan),hash:digest(rows),columns,wins:columns.map((_,k)=>rows.filter(r=>r.games[k].win).length),
    slots:rows.length,usable:swaps.length,fromHire:series(r=>r.trade.before.action.kind==='hireHero'),
    compositionChanged:series(r=>digest(r.trade.short[0].counts)!==digest(r.trade.short[1].counts)),
    gained:series(r=>r.games[4].win&&!r.games[0].win),lost:series(r=>r.games[0].win&&!r.games[4].win),
    added:series(r=>r.games[4].win&&!r.games.slice(0,4).some(g=>g.win))}
  const folder=join(dir,group)
  write(folder,'plan',plan,verify)
  write(folder,'rows',rows,verify)
  write(folder,'summary',summary,verify)
  console.log(JSON.stringify({folder,...summary}))
  return {plan,rows,summary}
}
export function panel(index){
  assert.ok(Number.isInteger(index)&&index>=0&&index<16384)
  const home=join(dir,'search-'+index),fetch=k=>read(join(home,k+'.json'))
  const plan=fetch('plan'),rows=fetch('rows'),summary=fetch('summary')
  assert.equal(plan.revision,revision)
  assert.equal(plan.index,index)
  assert.equal(summary.plan,digest(plan))
  assert.equal(summary.hash,digest(rows))
  assert.ok(rows.length===108&&new Set(rows.map(r=>r.key)).size===36&&rows.every(t=>t.index===index))
  return {plan,rows,summary}
}
if(import.meta.main){
  const {values:o}=parseArgs({options:{index:{type:'string'},verify:{type:'boolean'}}})
  for(const n of (o.index??'0').split(',').map(Number))assemble(n,o.verify)
}
