import test from 'node:test'
import assert from 'node:assert/strict'
import {credit} from '../scripts/mistvale-evolution-inlet-corridor-round.mjs'
import {ward,intercept} from '../scripts/mistvale-evolution-inlet-corridor-close.mjs'
import {arms,choose} from '../scripts/mistvale-evolution-inlet-corridor-guard.mjs'
import {choose as retry} from '../scripts/mistvale-evolution-inlet-corridor-wave.mjs'
import {context,learn,pick,plan,evaluate} from '../scripts/mistvale-evolution-inlet-corridor-policy.mjs'
import {schedule,requireClosed} from '../scripts/mistvale-evolution-inlet-corridor-fresh.mjs'
import {variant} from '../scripts/mistvale-evolution-inlet-corridor-retry.mjs'
import {arrivals} from '../scripts/mistvale-evolution-inlet-corridor-refuge.mjs'
import {permission} from '../scripts/mistvale-evolution-inlet-corridor-hold.mjs'
import {targets,summarize} from '../scripts/mistvale-evolution-inlet-corridor-pairs.mjs'
import {select as fixedPair} from '../scripts/mistvale-evolution-inlet-corridor-control.mjs'
import {choose as prospective,totals} from '../scripts/mistvale-evolution-inlet-corridor-transfer.mjs'
import {diagnose,interval,train} from '../scripts/mistvale-evolution-inlet-corridor-update.mjs'
import {reserve} from '../scripts/mistvale-evolution-inlet-corridor-reserve.mjs'
import {join} from 'node:path'
import {home,get} from '../scripts/mistvale-evolution-inlet-purse-data.mjs'
import {report} from '../scripts/mistvale-evolution-inlet-corridor-pilot.mjs'
import {select} from '../scripts/mistvale-evolution-inlet-corridor-march.mjs'
import {windowOf} from '../scripts/mistvale-evolution-inlet-corridor-audit.mjs'
import {strongest,beatsFrontier} from '../scripts/mistvale-evolution-inlet-corridor-status.mjs'

const eq=assert.deepEqual
test('paired uncertainty keeps a lone net win in testing and diagnoses search separately',()=>{
  const cluster=Array.from({length:40},(_,i)=>({margin:+(i===0)}))
  eq(interval(cluster.map(()=>({margin:1}))),[50,50])
  const primary={wins:41,base:40,timeout:0,rescued:7,improved:3,calls:75}
  const reference={timeout:0,rescued:7,improved:3,calls:76}
  const d=diagnose({cluster,primary,reference})
  eq([d.live,d.search,d.range[0]],['uncertain','fewer-tries',0])
})
test('retraining on original pairs alone recovers both precommitted learners',()=>{
  const d=join(home,'corridor-pairs','0cc1995b4d8add6d478054353e4ce6db47e1e33ed34922bb5e5286d633a280b4')
  const {spec}=reserve()
  const rows=get(d,'rows'),p=get(d,'plan'),m=train(rows,p.folds)
  eq([m.player,m.search],[spec.player,spec.search])
  eq(new Set([...rows,...spec.maps].map(t=>t.i)).size,88)
})
test('freeze the two plans before the outcome, and retain both seats in the paired margin',()=>{
  const spec={search:{},player:{model:{},gates:{}}}
  const pick=prospective(spec,null)
  eq(pick,{arm:'base',raw:'base',tryLose:['ward','ring'],tryWin:['ward','ring']})
  const b=result('b',false),y=result('w',true)
  const r={i:2,seat:0,base:b,ward:y,ring:b,escort:b,roam:b,pick:{...pick,raw:'ward'}}
  const a=totals([r,{...r,seat:1,pick:{...pick,arm:'ward'}}])
  eq([a.primary.wins,a.raw.wins,a.primary.rescued,a.reference.rescued],[1,1,2,0])
  eq(a.cluster,[{i:2,margin:1}])
  assert.throws(()=>totals([r]))
})
test('verification cannot play the first unsealed job',()=>{
  assert.throws(()=>requireClosed('tests',1),/Unsealed SEARCH map/)
})
test('flanks are paired under the same timing and escorts, then start earlier',()=>{
  const history=[]
  for(let j=0;j<8;j++){
    const q=variant(8,1,history)
    if(j%2)eq(q,{...history.at(-1).q,sign:-history.at(-1).q.sign})
    history.push({q,y:{rounds:q.sign<0?14:9}})
  }
  eq(new Set(history.map(t=>JSON.stringify(t.q))).size,8)
  eq(history[2].q.sign,-1)
  eq([arrivals(2),arrivals(4),arrivals(7)],[1,26/33,0])
})
test('stop attribution at the next activation, and separate refills before and after the first shot',()=>{
  const p={id:7,offset:0,seat:1,round:8,orders:2}
  const end={kind:'end'},wind={kind:'use',item:'tailwind'},hit={kind:'attack',target:7}
  const trace=[[1,8,end],...[wind,hit,wind,hit,wind,end].map(a=>[0,9,a]),[1,9,wind],[0,10,wind]]
  eq(windowOf(trace,p),{uses:3,first:1,last:2})
  assert.throws(()=>windowOf(trace,{...p,orders:1}))
})
test('dominating an obsolete result or tying the frontier is not an improvement',()=>{
  const r={traces:[result('a',true,6,12),result('b',true,0,8)],frontier:['b']}
  eq(beatsFrontier(r,result('c',true,1,8)),false)
  eq(beatsFrontier(r,result('d',true,0,8)),false)
  eq(beatsFrontier(r,result('e',true,0,7)),true)
  const wins=[result('f',true,0,7),result('g',true,0,6),result('h',true,1,5)]
  eq(strongest(wins),wins.slice(1))
})
test('credit an enemy window once per positive event and keep skill death distinct from orders',()=>{
  const p={seat:2,id:7,strikes:0,skills:0,orders:0,damage:0,killed:0}
  const a={kind:'attack',target:7},damage={kind:'strike',target:7,damage:9}
  credit(p,2,a,[damage],false)
  credit(p,1,a,[{...damage,damage:0},{...damage,target:8},{...damage,kind:'heal'},damage],true)
  credit(p,3,{kind:'cast'},[{...damage,kind:'skill',damage:4}],false)
  eq(p,{seat:2,id:7,strikes:1,skills:1,orders:1,damage:13,killed:1})
})
test('the closing stage keeps the original attack, receives fresh views and stops at the first end',()=>{
  const M={moves(){},routes(){},explored(){}},hit={kind:'attack'},end={kind:'end'}
  const original=[hit,end],log=[]
  const start=intercept(M,{notify:t=>log.push(t.step)},()=>({next:()=>original.shift()}),null,
    (P,v,state)=>{
      if(v.after){assert.ok(state.held.has(5));return}
      state.held.add(5)
      return {action:{kind:'move',id:5},step:'cover'}
    })
  const t=start({round:7})
  eq(t.next(),hit)
  eq(t.next(),{kind:'move',id:5})
  eq(t.next({after:true}),end)
  eq(t.next(),end)
  eq(log,['cover'])
})
test('ward requires an unspent order, points and a protected leader',()=>{
  const lord={id:5},M={commandTypes:{ward:{cost:3}},recipients:()=>[lord]}
  const act=(points,used=false)=>ward(M,{side:0,commands:[{points,used}]},lord)
  eq(act(2),undefined);eq(act(3,true),undefined)
  eq(act(3),{kind:'order',order:'ward',id:5})
  M.recipients=()=>[{id:6}]
  eq(act(4),undefined)
})
test('reject a nominally better position if fire rises, and charge movement cost',()=>{
  const before={score:.6,fire:.4}
  const alt=(score,fire,cost)=>({after:{score,fire},cost})
  eq(choose(before,[alt(.1,.5,0),alt(.59,.3,.02)]),null)
  eq(choose(before,[alt(.2,.36,.2),alt(.25,.39,.01)]).cost,.01)
})
test('march selection respects spent movement, attack availability and group size',()=>{
  const P={distance:u=>u.d,stats:u=>({mp:u.mp,reach:2,attacks:[{strikes:1,damage:4}]})}
  const friends=[{id:1,d:1,mp:6,acted:true},{id:2,d:1,mp:0},{id:3,d:8,mp:2},{id:4,d:7,mp:8}]
  eq(select(P,{friends},{},{size:1}),[4])
})
test('a stalled opening gets eight distinct plans even after the urgency signal changes',()=>{
  for(const rounds of [5,7,8,9,10,20])for(const at of [0,1,2,3,6,9]){
    const history=[]
    for(let j=0;j<8;j++){
      const q=retry({rounds},history)
      assert.ok(q)
      assert.ok(!history.some(t=>JSON.stringify(t.q)===JSON.stringify(q)))
      history.push({q,foeHp:60,shots:+(j>=at)})
    }
  }
})
const config={mode:'war',size:4,sides:2,fog:'all',richness:1,townLimits:{actions:2},races:['A','B']}
const x=context(config,0,'A')
const result=(hash,win,losses=2,rounds=9,actions=32,timeout=false)=>({hash,win,losses,rounds,actions,timeout})
test('changes need independent gains and cannot discard harms in calibration',()=>{
  const sample=i=>({i,arm:'ring',base:result('b',false),y:result('r',true)})
  eq(permission([sample(1),sample(1)],'ring').allow,false)
  const hit=[sample(1),sample(2)]
  eq(permission(hit,'ring').allow,true)
  eq(permission(hit,'ward').allow,false)
  const drop={...sample(3),base:result('b',true),y:result('r',false)}
  eq(permission([...hit,drop,drop],'ring').allow,false)
})
test('offline plan may depend on prior win while live reward penalizes harmful switches',()=>{
  const loss=result('b',false),win=result('w',true)
  const a={base:loss,ward:win,ring:loss,escort:loss,roam:loss}
  const b={base:win,ward:loss,ring:win,escort:win,roam:result('f',true,1)}
  const ctrl=fixedPair([a,b])
  eq([ctrl.arm,ctrl.tryLose[0],ctrl.tryWin[0]],['base','ward','roam'])
  eq([targets(a)[0],targets(b)[0]],[1,-1])
  const r=summarize([a,b],[ctrl,ctrl])
  eq([r.wins,r.rescued,r.improved,r.calls],[1,1,1,2])
})
function row(win=false){
  const base=result('base',win)
  return {base,x,solved:win,picks:{live:'route',search:['route','scouts']},
    ...Object.fromEntries(arms.map(a=>[a,{y:base}]))}
}
test('player sees public context only and the same initial plan under enemy race and seed changes',()=>{
  const m={i:2,config,seats:[0,1]},model=learn([],[])
  const t=schedule(model,m)[0]
  eq(t,schedule(model,{...m,config:{...config,seed:98,races:['A','C']}})[0])
  eq(t.live,'base');eq(t.rescue,['scouts','route']);eq(t.polish,t.rescue)
  eq(t.x,x)
})
test('win rescue and polishing have different targets and search stops at first strict improvement',()=>{
  const a=row(),b=row(true),c=row(true)
  a.route.y=result('a',true)
  b.route.y=result('b',true,1,10)
  b.scouts.y=result('b2',true,1)
  c.route.y=result('c',false,0,7,32,true)
  const t=evaluate([a,b,c])
  eq([t.player,t.base,t.saved,t.lost,t.timeout,t.possible,t.search,t.rescued,t.improved],[2,2,1,1,1,2,2,1,1])
  eq([t.spent,t.fixedSpent],[160,160])
  const s=report([a,b,c],arms)
  eq([s.new,s.improved,s.route.gained,s.route.lost,s.route.polished],[1,1,1,1,0])
})
test('learn from both signs and revert only after two adverse blocks',()=>{
  const history=Array.from({length:4},()=>row())
  for(const t of history)t.joint.y=result('win',true)
  const adverse={player:2,base:3,search:2,fixed:3,timeout:1,originalTimeout:0}
  const one=learn(history,[adverse]),two=learn(history,[adverse,adverse])
  eq(pick(one,x),'joint');eq(plan(one,x,false)[0],'joint')
  eq(pick(two,x),'base');eq(plan(two,x,false),['scouts','route'])
  for(let j=0;j<4;j++){const t=row(true);t.joint.y=result('loss',false);history.push(t)}
  eq(pick(learn(history,[]),x),'base')
})
