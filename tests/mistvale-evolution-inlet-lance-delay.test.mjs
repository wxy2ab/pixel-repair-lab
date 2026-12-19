import test from 'node:test'
import assert from 'node:assert/strict'
import {choose,eligible,decide,observe,vector,menu} from '../scripts/mistvale-evolution-inlet-lance-delay-policy.mjs'
import {scale,init,select,credit,predict,train,exportPolicy} from '../scripts/mistvale-evolution-inlet-lance-delay-learn.mjs'
import {init as setup,lockViews,adapt,order,teachSearch} from '../scripts/mistvale-evolution-inlet-lance-delay-optimizer.mjs'
import {playMap,trialPolicy} from '../scripts/mistvale-evolution-inlet-lance-delay-arena.mjs'
import {merge,summary} from '../scripts/mistvale-evolution-inlet-lance-delay-study.mjs'
const eq=assert.deepEqual
const view=(i=1,incumbent='line')=>{
  const c={n:3,goal:'leaders',slots:2,first:1,city:1,rich:1,trade:1,train:1,build:1,size:3,race:2}
  const field=j=>new Proxy({contactCover:j*.15,terrain_nearCover:20+j,army_bonus:14+j,enemy_n:12+j,
    shop_income:4+j,shop_heroLack:4-j,army_hp:100-j,army_n:4,shop_gold:j,knownSides:2},
    {get:(t,k)=>t[k]??0})
  return {incumbent,c,x:field(1),now:field(i)}
}
const labels={line:{win:false,timeout:true,rounds:50,losses:3,actions:9},
  guild:{win:true,timeout:false,rounds:36,losses:2,actions:8},
  base:{win:true,timeout:false,rounds:42,losses:4,actions:13}}
const policy={keys:[],mean:[],scale:[],margin:0,w:{base:[0],guild:[1],line:[0]}}
test('R5 reads measured changes without exposure to the end state or unseen views',()=>{
  const v=view(3),o=observe(v)
  eq(o['change/army_hp'],-2)
  eq(o['late/contactCover'],3*.15)
  eq(o,observe({...v,rounds:99,results:labels,trace:['unknown'],seed:20}))
  eq(decide(policy,v),'guild')
  for(const q of [{...v,x:null},{...v,now:null},{...v,c:{...v.c,slots:0}},view(2,'caravan'),view(1,'foundry')]){
    eq(eligible(q),false);eq(decide(null,q),q.incumbent)
  }
  eq(choose({base:1,line:1,guild:1},'line',0),'line')
  eq(choose({base:.02,line:0,guild:.01},'line',.025),'line')
})
test('train-only centering keeps distinct cover, buffs and visible forces, removing constants',()=>{
  const rows=[1,2,3].map(i=>observe(view(i))),s=scale(rows,'late')
  for(const k of ['contactCover','terrain_nearCover','army_bonus','enemy_n']){
    const j=s.keys.indexOf('late/'+k)
    assert.ok(j>=0)
    const z=rows.map(v=>vector(s,v)[j+1])
    assert.ok(z[0]<z[1]&&z[1]<z[2]&&z[2]>1)
  }
  assert.ok(!s.keys.includes('late/army_n'))
  assert.throws(()=>vector(s,{}),/feature/)
  assert.throws(()=>decide({...policy,w:{...policy.w,line:[1,2]}},view()),/dimension/)
})
test('choice and calibration occur before learning and favor retention after regressions',()=>{
  const vs=[1,2,3].map(i=>view(i)),m=init(vs)
  const frozen=exportPolicy(m.heads.joint)
  const choices=predict(m,vs[2])
  eq(choices.joint,'line')
  for(let i=0;i<20;i++)train(m,vs[2],labels,choices)
  eq(decide(frozen,vs[2]),'line')
  assert.ok(predict(m,vs[2]).joint!=='line')
  eq(select(m.credit),'keep')
  credit(m.credit.joint,labels.line,labels.guild)
  eq(select(m.credit),'joint')
  credit(m.credit.joint,labels.guild,labels.line)
  eq(select(m.credit),'keep')
})
test('one blind probe, unique trials per seat and no invented negatives on partial panels',()=>{
  const vs=[view(1),view(2),view(3,'caravan')],s=setup(init(vs).heads.joint)
  const locked=lockViews(s,policy,vs,96)
  const j=locked.probe
  assert.ok(j===0||j===1)
  const ids=new Set()
  const parent=vs.map(()=>({b:labels.line}))
  const run=()=>playMap(vs,locked,parent,s,(k,a)=>{
    assert.ok(!ids.has(k+'/'+a));ids.add(k+'/'+a)
    const picked=trialPolicy(a,locked.routes[k],policy,locked.rolling)
    eq(decide(picked,vs[k]),a)
    return {arm:a,y:labels[a]}
  })
  const q=run()
  eq(s.feedback,0)
  eq([q.summary.probes,q.summary.trials,q.summary.keep,q.summary.flips,q.summary.eligible],[1,3,0,2,2])
  eq(Object.keys(q.rows[2].results),['caravan'])
  assert.throws(()=>adapt(s,vs[1-j],q.rows[1-j]),/Missing/)
  assert.throws(()=>teachSearch(s,vs[1-j],q.rows[1-j].results,1),/full/)
  adapt(s,vs[j],q.rows[j]);eq([s.feedback,s.experience],[1,1])
  eq(lockViews(s,policy,vs,96).routes.map(t=>t.frozen),locked.routes.map(t=>t.frozen))
  eq(lockViews(s,policy,[vs[2]],4).probe,null)
})
test('stagnation raises uncertainty weight, successful search resets it and wins stay protected',()=>{
  const vs=[view(1),view(2),view(3)],s=setup(init(vs).heads.joint)
  const results=Object.fromEntries(menu.map(k=>[k,labels.line]))
  for(let i=0;i<4;i++)adapt(s,vs[0],{results,order:{trained:'base'}})
  eq([s.dry,s.explorations],[4,1])
  const details=order(s,vs[0],labels.line).details
  for(const t of details)assert.ok(Math.abs(t.rank-t.value-.75*t.live-.6*t.radius)<1e-10)
  adapt(s,vs[0],{results:labels,order:{trained:'guild'}})
  eq(s.dry,0)
  const v=view(2,'base')
  adapt(s,v,{results:labels,order:{trained:'line'}})
  eq(s.dry,1)
})
test('joins reject seat shifts and summaries count reversals as well as gains',()=>{
  const pairs=[0,1].map(seat=>({i:6,seat,view:view()}))
  const windows=pairs.map(t=>({i:t.i,seat:t.seat,x:null}))
  assert.throws(()=>merge(pairs,windows.slice().reverse()))
  eq(merge(pairs,windows)[0].view.now,null)
  const rows=[['guild','line'],['line','base']].map(([keep,joint])=>({routes:{keep,joint},eligible:true,best:false,outcomes:labels}))
  eq(summary(rows).live.joint,{wins:1,changed:2,flips:1,lost:1,timeouts:1})
})
