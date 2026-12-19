import test from 'node:test'
import assert from 'node:assert/strict'
import {M as engine} from '../scripts/mistvale-v13-auto-search.mjs'
import {deployment,compass,decide,score} from '../scripts/mistvale-evolution-compass-policy.mjs'
import {prefix,totals} from '../scripts/mistvale-evolution-compass-games.mjs'
import {fit,threshold} from '../scripts/mistvale-evolution-compass-balance.mjs'
import {observe,opening,search,replay,folds,learn,endOf} from '../scripts/mistvale-evolution-compass-learn.mjs'
import {disjoint} from '../scripts/mistvale-evolution-compass-cycle.mjs'
import {ceiling,select,sample} from '../scripts/mistvale-evolution-compass-arena.mjs'
import {compose,distinguish} from '../scripts/mistvale-evolution-compass-separate.mjs'

function fixture(){
  const unit=(id,type,x,y,side=0)=>({id,type,x,y,side,z:0,mp:4,hp:32})
  const units=[unit(1,'leader',1,7),unit(2,'line',2,5),unit(3,'bow',3,6),
    unit(4,'line',2,7),unit(5,'bow',1,8),unit(6,'leader',20,7,1)]
  const map={w:26,h:15,tiles:Array.from({length:15},()=>'.'.repeat(26)),spawns:[units[0],units[5]],limit:50,rules:{}}
  const v={units,side:0,gold:[120,0],round:41,phase:'playing',config:{},fog:true}
  const M={mapOf:()=>map,v4Visible:v=>v,distance:engine.distance,formation:u=>u.type,abilities:()=>[],
    townLimits:()=>({}),explored:(v,t)=>t.x<=20,stats:u=>({mp:4,hp:32,reach:u.type==='bow'?3:1})}
  return {M,v,map,unit}
}
test('只参考可见敌群和公开时限，未知单位和种子不参与决策',()=>{
  const {M,v,unit}=fixture()
  Object.defineProperty(v.config,'seed',{get(){throw Error('private')}})
  Object.defineProperty(v,'rng',{get(){throw Error('private')}})
  assert.equal(deployment(M,{...v,round:28}),undefined)
  const pick=deployment(M,v)
  assert.equal(pick.x.left,9)
  assert.equal(pick.x.movers,4)
  v.units.push(unit(10,'bow',24,4,1))
  v.units[5].id=900
  assert.deepEqual(deployment(M,v),pick)
  v.units[0].hp=8
  v.units.push(unit(11,'bow',3,5,1))
  assert.equal(deployment(M,v),undefined)
})
test('不改令也是一项决定，后续信息不会重新打开这个窗口',()=>{
  const {M,v}=fixture(),sample=[]
  const ctx={fallback:()=>({next:()=>({kind:'end'})})}
  const driver=compass(M,ctx,{rule:'keep'},t=>sample.push(t))
  for(let r=41;r<=45;r++)assert.equal(driver({...v,round:r}).next().kind,'end')
  assert.equal(sample.length,1)
  assert.equal(sample[0].round,41)
  assert.equal(sample[0].arm,'keep')
})
test('同局分支必须共享此前指令、地形、开局随机状态和当前行动席位',()=>{
  const decision={offset:1,offer:{round:42}}
  const original={trace:[[1,41,{kind:'end'}],[0,42,{kind:'end'}]],terrain:'a',combat:75}
  const other=structuredClone(original)
  other.trace[1][2]={kind:'move',x:4,y:5,id:4}
  prefix(original,other,0,decision)
  assert.throws(()=>prefix(original,other,1,decision))
  assert.throws(()=>prefix(original,{...other,combat:4},0,decision))
  other.trace[0][2].id=11
  assert.throws(()=>prefix(original,other,0,decision))
})
const end=(win,hash,actions=10)=>({win,hash,actions,losses:win?1:7,rounds:40,timeout:false})
function row(i,wins=[false,false,true],index=4){
  const [keep,march,group]=wins
  return {i,index,seat:0,terrain:'board'+i,decision:{offer:{round:33,x:{balance:1,near:4}}},
    results:{keep:end(keep,'k'),march:end(march,'m'),group:end(group,'g')}}
}
test('固定分支和两个学习分支都使用同一公开菜单，阈值相同时保留旧方案',()=>{
  assert.equal(decide(threshold(.8),{balance:.8}),'keep')
  assert.equal(decide(threshold(.8),{balance:.9}),'march')
  assert.equal(decide({march:.02,group:.04,threshold:.03},{}),'group')
  assert.throws(()=>decide('unknown',{}))
  assert.throws(()=>score({trees:[['winner',.5,0,1]]},{}))
  const r=row(1)
  assert.equal(observe(r,'group').gain,true)
  assert.equal(observe(r,'march').gain,false)
  assert.throws(()=>fit([{...r,index:8}]))
})
test('胜局合并按原席位去重，原胜局和没有公开机会的对局不下发补搜',()=>{
  const w=row(1,[true,true,false]),a=row(2,[false,true,true])
  assert.equal(totals([a,w]).rescued,1)
  assert.equal(opening(w),null)
  assert.equal(opening({...a,decision:null}),null)
  const b=structuredClone(a)
  b.results.group=end(false,'new',1000)
  assert.deepEqual(opening(b),opening(a))
})
test('首次失败后才知道上一条路线的代价，兄弟分支可以补搜且胜局即停',async()=>{
  const r=row(1),tasks=[opening(r)],seen=[]
  const play=replay([r])
  const s=await search({},tasks,'queue',20,(t,l)=>{seen.push(t);return play(t,l)})
  assert.equal(seen[0].x.priorCost,0)
  assert.equal(seen[1].x.priorCost,10)
  assert.equal(seen[1].x.previousChanged,1)
  assert.deepEqual([s.used,s.retries,s.wins],[20,1,1])
  const win=row(1,[false,true,true])
  const once=await search({},tasks,'queue',20,replay([win]))
  assert.deepEqual([once.used,once.retries,once.wins],[10,0,1])
  assert.equal(endOf(r,'march').win,false)
})
test('预算耗尽不读未来，拒绝重复任务和虚报胜局',async()=>{
  const r=row(1),tasks=[opening(r)]
  const partial=await search({},tasks,'short',19,replay([r]))
  assert.deepEqual([partial.used,partial.completed,partial.wins],[19,1,0])
  await assert.rejects(search({},tasks,'queue',3,()=>({actions:3,win:true,finished:false})))
  await assert.rejects(search({},tasks,'queue',3,()=>({actions:4,win:true,finished:true})))
  await assert.rejects(search({},[...tasks,...tasks],'queue',30,replay([r])))
})
test('跨批地形互斥，学习确定性，历史数据不足时仍能分配任务',async()=>{
  const rows=[row(0),row(1,[false,true,false],5)]
  assert.deepEqual(learn(rows),learn(rows))
  const s=await search(learn(rows),rows.map(opening),'joint',40,replay(rows))
  assert.equal(s.wins,2)
  assert.throws(()=>folds([rows[0],{...rows[1],terrain:'board0'}]))
  assert.throws(()=>disjoint(['a'],['b','a']))
  assert.deepEqual(disjoint(['a'],['b']),['a','b'])
})
test('独立报告以真实选取的分支计分，不用事后最优分支代替，并给出覆盖上限',()=>{
  const records=[row(0),row(1,[true,true,false]),row(2,[false,false,false])].map((r,j)=>{
    const {keep:staged,march,group}=r.results,decision=j===2?null:r.decision
    return {...r,players:2,decision,...select({decision,results:{staged,march,group}},'march',threshold(1.1))}
  })
  assert.equal(records[0].results.compass.win,false)
  assert.equal(records[1].results.balance.win,true)
  assert.equal(records[2].arm,'none')
  const s=ceiling(records)
  assert.deepEqual([s.base,s.available,s.withHindsight,s.maximum],[1,1,2,2])
  const jobs=sample(records,records)
  assert.equal(jobs.filter(t=>t.self).length,3)
})
test('拟合、附加程序和组合提交相互隔离，旧程序保留，补丁排除程序叠加',()=>{
  const champion={stage:3,program:{mode:'prior'},heads:{a:1}}
  const fit={...champion,stage:4,heads:{a:2}},strategy={accept:true,program:{mode:'new'}}
  const r=compose(champion,fit,strategy)
  assert.equal(distinguish(r,{model:r.combined}),'includes-program')
  assert.equal(distinguish(r,{model:fit}),'intact')
  assert.throws(()=>distinguish(r,{model:{stage:0}}))
  r.submitted.program.mode='other'
  assert.equal(r.fit.program.mode,'prior')
  assert.equal(r.combined.program.mode,'new')
  assert.equal(fit.program.mode,'prior')
  assert.equal(r.programOnly.heads.a,1)
  const patched=compose(champion,fit,strategy,{opening:1})
  assert.equal(patched.submitted.program.mode,'prior')
  assert.equal(patched.accepted,false)
  const clean=compose({stage:0},{stage:1},strategy)
  assert.ok(!Object.hasOwn(clean.fit,'program'))
})
