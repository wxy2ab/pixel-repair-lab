import test from 'node:test'
import assert from 'node:assert/strict'
import {distinct} from '../scripts/mistvale-evolution-inlet-ford-view.mjs'
import {action,options,normalize,inputs,pick,candidates} from '../scripts/mistvale-evolution-inlet-ford-policy.mjs'
import {pairs,layout} from '../scripts/mistvale-evolution-inlet-ford-learn.mjs'
import {attempt,tape} from '../scripts/mistvale-evolution-inlet-ford-cost.mjs'
import {diagnostics,review,summary} from '../scripts/mistvale-evolution-inlet-ford-adaptive.mjs'
import {digest,get} from '../scripts/mistvale-evolution-inlet-purse-data.mjs'
import {panel,parameters} from '../scripts/mistvale-evolution-inlet-ford-fit.mjs'
import {split,validate,root as cross} from '../scripts/mistvale-evolution-inlet-ford-validation.mjs'
import {root as cost,stats} from '../scripts/mistvale-evolution-inlet-ford-budget.mjs'
import {root as native,cases,context,verifyCase} from '../scripts/mistvale-evolution-inlet-ford-native.mjs'
const eq=assert.deepEqual

test('an attacker and a destination each have capacity one across moving attacks',()=>{
  const a=(id,x,y,score)=>({id,x,y,score})
  const rows=[a(2,3,1,6),a(1,5,2,4),a(2,5,2,10),a(1,3,1,2),a(3,4,1,0)]
  const before=structuredClone(rows)
  eq(distinct(rows),[rows[2],rows[3]])
  eq(rows,before)
})
test('no contact or alias does not create a free different action',()=>{
  eq([candidates(null),options(null,null,null),pick(null,null,null)],[[],{},'base'])
  for(const x of [{flags:'111',early:1},{flags:'011',early:0}]){
    eq(candidates(x),['focus','paired'])
    eq(pairs(x),[['focus','paired'],['paired','focus']])
  }
  eq(pairs({early:1,flags:'011'}).length,6)
  const pred={focus:{linear:[.12,.4,.01],forest:[.01,0,0]}}
  eq(action(pred,{margin:.01,mix:0,care:.1}),'focus')
  eq(action(pred,{margin:.01,mix:0,care:.5}),'base')
  eq(action(pred,{margin:.01,mix:1,care:0}),'base')
})
test('training and browser have the same observation layout and ignore labels',()=>{
  const rows=panel(1,1),{x,z}=rows.find(t=>t.x),w=parameters()
  const keys=layout(rows,'move')
  eq([keys.length,layout(rows,'old').length,layout(rows,'hold').length],[64,0,13])
  const raw=inputs(x,z,keys)
  eq(raw,inputs({...x,seed:7,win:true,i:3}, {...z,opponentCards:[0]},keys))
  eq(keys,w.models.focus.keys)
  eq(raw.length,w.models.focus.mean.length)
  assert.throws(()=>inputs(x,{...z,[keys[0]]:NaN},keys))
  assert.throws(()=>normalize([1,0],[0],[0]))
  eq(normalize([0,10,-9],[1,1,1],[0,1,1]),[1,3,-3])
})
const won=(actions,rounds,losses)=>({win:true,actions,rounds,losses,timeout:false})
test('budget stops at an exact terminal, the very next command is hidden',()=>{
  const b=won(10,17,9),order=['a','b']
  const t={offset:6,results:{base:b,a:won(13,10,10),b:won(13,9,9)}}
  const full=attempt(b,6,order,tape(t),{reuse:false})
  eq([full.spent,full.hit,full.log[1].status],[20,null,'cap'])
  const shared=attempt(b,6,order,tape(t))
  eq([shared.spent,shared.hit,shared.log[1].prefix],[20,'b',0])
  t.results.b.actions++
  const cutoff=attempt(b,6,order,tape(t))
  eq([cutoff.hit,cutoff.log.at(-1)],[null,{a:'b',paid:7,prefix:0,status:'cap'}])
  t.results.b.win=false
  eq(attempt(b,6,order,tape(t)),cutoff)
  eq(review({...t,q:{order}}).order,cutoff)
  assert.throws(()=>attempt(b,6,order,()=>({paid:1})))
  assert.throws(()=>attempt(b,6,['a','a'],tape(t)))
  eq(attempt(b,null,[],()=>assert.fail()),{spent:0,hit:null,best:[],log:[]})
})
test('repeat refinement compares to the latest accepted win and charges only one prefix',()=>{
  const b={...won(10,12,5),win:false},order=['save','slower','better','equal']
  const t={offset:7,results:{base:b,save:won(11,18,8),slower:won(9,19,7),better:won(10,16,7),equal:won(9,16,7)}}
  const first=attempt(b,7,order,tape(t))
  eq([first.spent,first.best],[11,['save']])
  const r=attempt(b,7,order,tape(t),{refine:true})
  eq([r.hit,r.spent,r.best],['save',18,['save','better']])
  eq(r.log.map(t=>t.status),['hit','miss','hit','miss'])
})
test('control waits three batches and switches the player and search separately',()=>{
  const row={i:1,results:{base:won(6,3,3),bad:{win:false,timeout:false}},
    routes:{map:'base',table:'bad',frozen:'bad',corrected:'bad',learned:'bad'},
    shadow:{guided:{hit:'focus',spent:6},table:{hit:null,spent:12},fixed:{hit:null,spent:12}}}
  const blocks=Array.from({length:3},(_,i)=>[{...row,i}])
  const early=diagnostics(blocks.slice(0,2)),later=diagnostics(blocks)
  eq([early.player,early.search,early.stalled],['frozen','table',false])
  eq([later.player,later.search,later.stalled],['map','guided',true])
  const extra={...row,original:row.results.bad,routes:{...row.routes,auto:'base'},call:{hit:'a',spent:10,best:['a','b']},extra:72}
  const result=summary([extra])
  eq([result.spent,result.budget,result.extra,result.extraImprovements],[10,12,72,1])
})
test('eleven held-out sets partition the terrain panel without splitting seats',()=>{
  const seen=[],rows=get(cross,'rows')
  const pages=Array.from({length:33},(_,j)=>rows.slice(27*j,27*(j+1)))
  validate(pages)
  for(let i=0;i<11;i++){
    const {train,cal,test}=split(i)
    eq([train.length,cal.length,test.length],[24,6,3])
    eq(new Set(train.concat(cal,test)).size,33)
    seen.push(...test)
  }
  eq(seen,Array.from({length:33},(_,j)=>j+1))
  assert.throws(()=>split(11))
  pages[0][0]={...pages[0][0],seat:1}
  assert.throws(()=>validate(pages))
})
test('paired replay charges and native executions agree, including unfinished arms',()=>{
  const rows=get(cost,'rows'),report=get(cost,'summary')
  eq(digest(rows),report.rows)
  const measured=stats(rows)
  eq(measured,report.stats)
  const {table,tableReuse,tableAgain}=measured.arms
  eq([table.hit,tableReuse.hit,tableAgain.second],[171,193,21])
  for(const [i,seat] of cases){
    const trial=get(native,i+'-'+seat),row=rows.find(t=>t.i===i&&t.seat===seat)
    verifyCase(context(i,seat),trial,row)
  }
})
