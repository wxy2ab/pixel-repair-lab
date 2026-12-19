import test from 'node:test'
import assert from 'node:assert/strict'
import {priority,schedule,visible} from '../scripts/mistvale-evolution-truce-pool.mjs'
import {signals,predict,fit,forecast,learner} from '../scripts/mistvale-evolution-truce-radar.mjs'
import {alert} from '../scripts/mistvale-evolution-truce-early.mjs'

const loss={hit:false,path:0,cost:50},win={hit:true,path:1,cost:30}
const row={scene:{town:'free'},base:55,won:false,players:3,trials:{a:loss,b:win,c:loss}}
const history=[row,row,row]
test('scheduler sees names, public scene and incumbent only',()=>{
  const x=visible(row),other=visible({...row,trials:{a:win,b:loss,c:win}})
  assert.deepEqual(x,other)
  assert.ok(!('trials' in x))
  const q=priority(x,history,[])
  assert.equal(q[0].name,'b')
  assert.ok(priority(x,history,[{name:'b'}]).every(t=>t.name!=='b'))
  assert.deepEqual(priority(x,[],[]),priority(x,[{...row,won:true}],[]))
})
test('an incomplete branch consumes its remaining budget without feedback',()=>{
  const scores=schedule([visible(row)],history,29,{},(j,name,left)=>{
    assert.deepEqual([j,name,left],[0,'b',29])
    return null
  })
  assert.equal(scores.totals.spent,29)
  assert.equal(scores.totals.complete,0)
  assert.equal(scores.totals.hits,0)
  assert.throws(()=>schedule([visible(row)],history,29,{},()=>win))
})
test('every completion is paid once, retries stop on improvement and obey depth',()=>{
  const run=(_,name)=>row.trials[name]
  const scored=schedule([visible(row)],history,150,{fixed:['a','b','c']},run)
  assert.equal(scored.totals.spent,80)
  assert.equal(scored.totals.duplicate,1)
  assert.equal(scored.totals.hits,1)
  assert.deepEqual(scored.seats[0].used.map(t=>t.name),['a','b'])
  const cap=schedule([visible(row)],history,150,{fixed:['a','b','c'],depth:1},run)
  assert.equal(cap.totals.spent,50)
  assert.equal(cap.totals.hits,0)
})
test('pooled search can retry after failures without reading untried results',()=>{
  const a=visible(row),b=visible({...row,base:5000})
  const seen=[]
  const s=schedule([a,b],[],160,{},(j,name,left)=>{
    seen.push(j)
    return left>=50?loss:null
  })
  assert.deepEqual(seen,[0,0,0,1])
  assert.equal(s.totals.complete,3)
  assert.equal(s.totals.partial,1)
})
const p={town:0,round:7,players:4,hp:1,evade:45,army:8,near:2,heal:1,cover:2,
  enemies:0,fronts:0,offensive:0,direct:0,min:25,approach:0,pressure:0,eta:10,
  urgent:false,firing:false,gold:7,potion:0,stock:2,points:2,defend:false,fog:true,
  change:{intent:0,roles:0,partners:0,redirect:false}}
test('radar trains two distinct probabilities without any seed, action or result identity',()=>{
  const r={...p,min:0,fronts:2,urgent:true,direct:3,approach:3,pressure:.85}
  const rows=Array.from({length:24},(_,j)=>j%2?{p:r,attack:true,win:false}:{p,attack:false,win:true})
  const model=learner(rows)
  const high=forecast(model,r),low=forecast(model,p)
  assert.equal(high.schedule,low.schedule)
  assert.equal(high.outlook,low.outlook)
  assert.ok(high.victory<low.victory&&high.danger>low.danger)
  assert.ok(alert(r,high)&&!alert(p,low))
  assert.ok(!alert({...r,town:2},high))
  assert.deepEqual(signals({...p,round:7,seed:1,winner:2,seat:3,attack:true}),signals(p))
  assert.throws(()=>signals({...p,army:NaN}))
  assert.throws(()=>predict([1],[1,2]))
})
test('regularization handles sparse groups and rejects missing labels',()=>{
  const xs=[{x:[1,0,0],attack:true}]
  const z=predict(fit(xs,'attack'),xs[0].x)
  assert.ok(z>.5&&z<1)
  assert.throws(()=>fit(xs,'missing'))
  assert.throws(()=>fit([],'attack'))
})
