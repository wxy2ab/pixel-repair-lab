import test from 'node:test'
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {get,digest} from '../scripts/mistvale-evolution-inlet-purse-data.mjs'
import {labels} from '../scripts/mistvale-evolution-inlet-outlook-data.mjs'
import {design} from '../scripts/mistvale-evolution-inlet-outlook-bank.mjs'
import {scan} from '../scripts/mistvale-evolution-inlet-outlook-view.mjs'
import {advice,features} from '../scripts/mistvale-evolution-inlet-outlook-signal.mjs'
import {commit} from '../scripts/mistvale-evolution-inlet-outlook-guard.mjs'
import {arms} from '../scripts/mistvale-evolution-inlet-outlook-rush.mjs'
import {frame,decide} from '../scripts/mistvale-evolution-inlet-outlook-rank.mjs'
import {summarize,plan,train,pairs,searchTargets} from '../scripts/mistvale-evolution-inlet-outlook-learn.mjs'
import {bootstrap,root} from '../scripts/mistvale-evolution-inlet-outlook-flow.mjs'
import {root as previous} from '../scripts/mistvale-evolution-inlet-outlook-play.mjs'
import {menu} from '../scripts/mistvale-evolution-inlet-ground-patience-play.mjs'

const eq=assert.deepEqual
test('the next physical activation bounds exposure, including a terminal attack without end',()=>{
  const wind={kind:'use',item:'tailwind'},end={kind:'end'}
  const trace=[[1,7,end],[0,8,wind],[0,8,wind],[0,8,{kind:'attack',target:2}],[0,8,end],
    [1,8,{kind:'attack',target:1}]]
  const points=[{offset:0,round:7,seat:1,id:2},{offset:1,round:8,seat:0,id:1},{offset:5,round:8,seat:1,id:2}]
  const q=labels(trace,{winner:1},points)
  eq(q.map(t=>[t.seat,t.ended,t.win,t.lost,t.wind,t.spent,t.hits]),
    [[1,true,0,0,2,0,1],[0,true,0,1,0,2,1],[1,false,1,0,0,0,0]])
  assert.ok(labels(trace,{winner:1,timeout:true},points).every(t=>!t.lost&&!t.win))
})
test('each new block has six war/1 layouts and two controls, with disjoint races',()=>{
  for(let b=0;b<6;b++){
    const rows=Array.from({length:8},(_,k)=>design(b*8+k,123))
    eq(rows.map(t=>[t.mode,t.townLimits.actions]),[...Array(6).fill(['war',1]),['city',1],['war',2]])
    eq(new Set(rows.slice(0,6).map(t=>[t.size,t.fog].join('-'))).size,6)
    assert.ok(rows.every(t=>t.races[0]!==t.races[1]))
    for(const config of [{...rows[1],sides:3},{...rows[0],victory:'eliminate'},{...rows[0],townLimits:{}}])
      eq(scan(null,{config,round:2}),null)
    eq(scan(null,{config:rows[0],round:15}),null)
  }
})
test('masked inventory proposal is discarded before notification on the real board',()=>{
  const item={kind:'use',id:7,item:'tailwind'},stop={kind:'end'},events=[],records=[]
  const M={stats:()=>({mp:3}),usable:(v,u,k)=>u.mp<3&&k==='tailwind'}
  const go=commit(M,{notify:e=>events.push(e)},()=>({next:()=>stop}),t=>records.push(t),
    (M,ctx)=>()=>({next(){ctx.notify(item);return item}}))
  const v={round:8,units:[{id:7,side:0,mp:3}]}
  eq(go(v).next(v),stop);eq(events,[]);eq(records[0].stage,'reservation')
  v.units[0].mp=1
  eq(go(v).next(v),item);eq(events,[item])
  const actual=get(join(previous,'7572-1'),'escort')
  eq(actual.reservations.map(t=>[t.offset,t.value.id,t.value.item]),[[142,7,'tailwind']])
})
test('a second attempt must cover a failure, and a cheaper rescue comes first',()=>{
  const y=(hash,win=false)=>({hash,win,rounds:14,losses:3,timeout:false,actions:200})
  const base=y('a'),results=Object.fromEntries(arms.map((k,j)=>[k,{y:y(['a','b','c','c'][j],j>=2)}]))
  const t={i:2,base,trip:{},results,decision:{order:['escort','together'],live:'base'}}
  const scores=searchTargets(t),score=(a,b)=>scores[pairs.findIndex(p=>p[0]===a&&p[1]===b)]
  assert.ok(score('together','escort')>score('escort','together'))
  assert.ok(score('escort','together')>score('escort','sortie'))
  const s=summarize([t])
  eq([s.attempts,s.distinct,s.player,s.first,s.search,s.fixed,s.rescued,s.cost],[5,3,0,0,1,0,1,400])
  assert.throws(()=>summarize([{...t,results:{}}]))
  assert.throws(()=>summarize([{...t,decision:{order:['escort','escort'],live:'base'}}]))
  const a={...t,base:y('z',true)}
  eq(summarize([a]).polished,0)
  results.together.y.losses--
  eq(summarize([a]).polished,1)
  results.together.y.rounds++
  eq(summarize([a]).polished,0)
})
test('four-way pursuit isolates formation and recruitment choices under both budgets',()=>{
  for(const strict of [true,false]){
    const qs=menu(strict)
    eq(new Set(qs.map(q=>JSON.stringify(q))).size,qs.length)
    for(let j=0;j<qs.length;j+=2)eq({...qs[j],radius:0},qs[j+1])
    assert.ok(qs.every(q=>q.until>q.start))
  }
})

test('archived public decisions include terminal starts and both execution outcomes per seat',()=>{
  const {history,cal,examples,model}=bootstrap()
  eq([history.length,cal.length,examples.length],[68,16,80])
  eq(new Set(examples.map(t=>t.i+'/'+t.seat)).size,80)
  const alerted=examples.filter(t=>t.trip)
  eq(alerted.length,12)
  eq(alerted.filter(t=>t.results.sprint.y.hash!==t.results.together.y.hash).length,10)
  eq(alerted.filter(t=>t.results.escort.y.win&&!t.base.win).map(t=>t.i),[7503])
  const x=alerted[0].trip.x
  const protect=new Proxy(x,{get(t,k){assert.ok(k in t,String(k));return t[k]}})
  assert.ok(advice(model,protect).alert)
  assert.throws(()=>features({...x,health:NaN},'raid'))
  assert.throws(()=>frame({...x,gem:NaN}))
  const points=history.flatMap(t=>t.points)
  assert.ok(points.some(t=>!t.ended&&t.win))
  const head=get(join(root,'block-1'),'heads')
  const w=frame(protect).map((_,j)=>Number(j===0))
  const player={...head.player,evidence:[1,0,0,0],weights:arms.map(()=>w)}
  eq(decide(player,protect),'base')
  player.evidence[1]=2
  eq(decide(player,protect),'escort')
  eq(decide({...player,pause:true},protect),'base')
  eq(plan(null,null,null),{live:'base',order:[]})
})
test('first block frozen before play, second fitted on the completed prefix only',()=>{
  const {history,cal,model,examples}=bootstrap(),dir=join(root,'block-1')
  const ticket=get(dir,'plan'),heads=get(dir,'heads')
  eq(digest(heads),ticket.heads)
  eq(train(history,cal,model,examples,[]),heads)
  const batch=[]
  let chain=ticket.chain
  for(const [k,m] of ticket.scheduled.entries()){
    const home=join(dir,String(m.i)),row=get(home,'rows'),choices=get(home,'choices')
    const page=get(root,'map-'+(k+1))
    eq([page.chain,page.key,page.rows,page.stats],[chain,digest(ticket),digest(row),summarize(row.examples)])
    eq(row.examples.map(t=>t.seat),[0,1])
    eq(row.examples.map(t=>plan(heads,t.trip,t.base)),choices.picks)
    eq(row.examples.map(t=>t.decision),choices.picks)
    chain=digest(page);batch.push(...row.examples);history.push(row.points)
  }
  const closed=get(root,'closed-1')
  eq([closed.chain,closed.report],[chain,summarize(batch)])
  const next=join(root,'block-2')
  eq(get(next,'plan').chain,digest(closed))
  const training=[...examples,...batch]
  eq(train(history,cal,model,training,[closed.report]),get(next,'heads'))
  const decline={base:2,player:1,search:0,fixed:1}
  const bad=train(history,cal,model,training,[decline,decline])
  eq([bad.player.pause,bad.stalled],[true,true])
  const {trip,base}=training.find(t=>t.trip)
  eq(plan(bad,trip,base),{live:'base',order:['escort','sortie']})
  const recovered=train(history,cal,model,training,[decline,{...decline,player:2,search:1}])
  eq([recovered.player.pause,recovered.stalled],[false,false])
})
