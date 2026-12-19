import test from 'node:test'
import assert from 'node:assert/strict'
import {M as engine} from '../scripts/mistvale-v13-auto-search.mjs'
import {consult,situation,screenAfter} from '../scripts/mistvale-evolution-council-policy.mjs'
import {heads,metrics,split,treeRule,select} from '../scripts/mistvale-evolution-council-fit.mjs'
import {opening,estimate,schedule,replay,tally,learn,priority} from '../scripts/mistvale-evolution-council-schedule.mjs'
import {decision,train} from '../scripts/mistvale-evolution-council-cycle.mjs'
import {bounded} from '../scripts/mistvale-evolution-council-pilot.mjs'
import {repeats} from '../scripts/mistvale-evolution-council-arena.mjs'
import {group,plans} from '../scripts/mistvale-evolution-maneuver-policy.mjs'
import {reinforce,protect,converge,rays} from '../scripts/mistvale-evolution-council-escort.mjs'
import {suppress} from '../scripts/mistvale-evolution-council-omit.mjs'

const end=(win,actions)=>({actions,win,rounds:2,losses:1,timeout:false,hash:win?'w':'l'})
function game(i,staged=false,response=true,actions=6){
  return {i,seat:0,index:Math.floor(i/30),terrain:'map'+i,players:2,decisions:[
    {kind:'adopt',fields:{weight:i%2}},{kind:'alert',fields:{weight:1-i%2}}],
    results:{shared:end(false,10),staged:end(staged,actions),response:end(response,5)}}
}
test('规则支持负分、零分、缺样本及非有限数值拦截',()=>{
  assert.equal(consult(false,{}),false)
  const rule={trees:[0,['p',2,-1,1]],cut:0}
  assert.equal(consult(rule,{p:2}),false)
  assert.equal(estimate(rule,{p:2}),0)
  assert.equal(estimate(rule,{p:3}),.5)
  assert.throws(()=>consult(rule,{p:Infinity}))
  assert.throws(()=>consult({trees:[NaN],cut:0},{}))
  assert.equal(treeRule([]),false)
  const items=Array.from({length:80},(_,i)=>({x:{q:i%2},key:i,y:i%2?1:-1}))
  const model=treeRule(items)
  assert.deepEqual(model,treeRule(items))
  assert.equal(consult(model,{q:0}),false)
  assert.equal(consult(model,{q:1}),true)
  assert.throws(()=>treeRule([...items,{key:1,x:{bad:1},y:1}]))
})
test('同地形全部座位一起留出，没干预时三份轨迹必须相同',()=>{
  const a=game(1),b=game(31)
  assert.equal(split([a,b],1).hold[0],b)
  assert.throws(()=>split([a,{...b,terrain:a.terrain}],1))
  assert.throws(()=>heads([{...a,decisions:[]}]))
  assert.throws(()=>heads([{...a,decisions:a.decisions.slice(0,1)}]))
  assert.equal(select({adopt:false,alert:true},a.decisions),'shared')
  assert.equal(select({adopt:true,alert:false},a.decisions),'staged')
  const m={adopt:true,alert:true}
  assert.equal(select(m,a.decisions),'response')
  assert.equal(select(m,[]),'shared')
  assert.deepEqual(metrics(decision({m},[a,b]),'m'),{wins:2,gained:2,lost:0,adopt:2,respond:2})
})
test('前推训练同时更新搜索和策略模型，平局可退回无干预',()=>{
  const rows=Array.from({length:60},(_,i)=>game(i,false,false))
  const next=train(rows,[0,1],[])
  assert.equal(next.chosen,'shared')
  assert.equal(next.scheduler.n,120)
  assert.equal(next.scheduler.success,0)
  for(const r of rows)r.results.response.win=true
  const better=train(rows,[0,1],[])
  assert.equal(better.scheduler.success,60)
  assert.equal(select(better.policy,rows[2].decisions),'response')
})
test('未完成新局也能排第一次请求，只有第一次败局才能生成第二次请求',async()=>{
  const a=game(1),b=game(2,true)
  const start=opening(a)
  assert.deepEqual(start,opening({...a,decisions:[a.decisions[0]],results:{shared:a.results.shared}}))
  assert.equal(opening({...a,results:{shared:end(true,4)}}),null)
  assert.equal(opening({...a,decisions:[]}),null)
  const model=learn([a,b])
  assert.equal(model.n,3)
  assert.equal(priority(model,start,'short'),.1)
  assert.ok(priority(model,start,'learned')>0)
  const record=await schedule(model,[start,opening(b)],'queue',18,replay([a,b]))
  assert.deepEqual(record.attempts.map(t=>[t.i,t.j]),[[1,0],[2,0],[1,1]])
  assert.deepEqual(tally(record),{used:17,n:3,retries:1,wins:2})
  await assert.rejects(schedule(model,[start,start],'queue',1,replay([a])))
})
test('截断的最后一次计费但不能获得胜局或衍生第二次尝试',async()=>{
  const a=game(1),start=opening(a)
  const result=await schedule({},[start],'queue',10,replay([a]))
  assert.deepEqual(tally(result),{used:10,n:1,retries:0,wins:0})
  assert.equal(result.attempts[1].finished,false)
  for(const reply of [{actions:11},{actions:10,win:true},{actions:1},{actions:10,child:{}}])
    await assert.rejects(schedule({},[start],'queue',10,()=>reply))
})
test('真实模拟在第 N 个指令后停下，恰好第 N 个结束时仍记胜',()=>{
  for(const n of [1,2,4]){
    const v={units:[{type:'leader',side:0}]},s={phase:'playing',units:v.units},trace=[]
    let count=0,requested=0
    const g={s,view:()=>v,side:0,act(){if(++count===2)s.phase='done'},result:()=>({winner:0})}
    const act=g.act
    const result=bounded(g,[()=>({next(){requested++;return {kind:'move'}}})],n,trace)
    assert.equal(result?.winner,n===1?undefined:0)
    assert.equal(count,Math.min(n,2))
    assert.equal(count,requested)
    assert.equal(count,trace.length)
    assert.equal(g.act,act)
  }
})
test('保证复查翻转、接管和对应原始自战对照',()=>{
  const tasks=[0,1,2].map(seat=>({seat,i:1,index:35,players:3,arm:seat===2?'response':'staged'}))
  const rows=tasks.map(({seat})=>({results:{shared:end(false),staged:end(seat===1),council:end(false)}}))
  assert.deepEqual(repeats(tasks,rows).map(t=>t.self?'control':t.seat),[0,1,2,'control'])
})

// Real hex geometry and line of sight, tiny synthetic roster and menus.
function fixture(){
  const cell=(x,y)=>({x,y,z:0})
  const step=(x,y)=>({...cell(x,y),cost:1,path:[cell(x,y)]})
  const unit=(id,type,x,y,side=0)=>({...cell(x,y),id,type,hp:32,mp:4,side})
  const units=[unit(1,'leader',0,0),unit(2,'line',5,4),unit(3,'bow',4,4),unit(4,'bow',4,7,1)]
  const map={w:9,h:12,tiles:Array.from({length:12},()=>'.'.repeat(9)),spawns:[units[0]]}
  const v={side:0,round:4,units,phase:'playing',config:{},fog:false}
  const moves=new Map([[2,[step(4,5)]]])
  const M={distance:engine.distance,sight:engine.sight,v4Visible:s=>s,formation:u=>u.type,
    mapOf:()=>map,groundPower:()=>0,skillTurn:()=>{},moves:(s,id)=>moves.get(id)??[],
    stats:u=>{
      const reach=u.type==='bow'?3:1
      return {mp:4,hp:32,reach,cost:12,attacks:[{damage:10,strikes:1,reach,magic:u.magic}]}
    },
    canScreen:(u,t,w)=>w.type==='line'&&w.side===t.side&&engine.distance(u,t)>=2&&
      engine.distance(w,t)===1&&engine.distance(u,w)===engine.distance(u,t)-1,
    preview:()=>({}),exchangeOdds:()=>({dealt:10,taken:0,loss:0,kill:0})}
  return {v,M,moves,step,units,unit}
}
test('原有移动与攻击之间不抢令，行动后再选择可行命令',()=>{
  const {v,M}=fixture()
  const moved={kind:'move',id:3}
  assert.deepEqual(situation(M,v,[],moved,false),{defer:true})
  const t=situation(M,v,[],{kind:'end'},true)
  assert.equal(t.event.action.target,4)
  v.units[2].acted=true
  assert.equal(situation(M,v,[],moved,true),undefined)
})
test('提前规划射手、盾位和真实射线，攻击后重查，已经行动的射手不后退',()=>{
  const {v,M,units}=fixture()
  const team=group(M,v,plans.volley)
  const pick={role:'archer',attack:{kind:'attack',id:3,target:4,attack:0},move:null}
  const before=structuredClone(v)
  const hit=protect(M,team,pick,[])
  assert.equal(hit.support.raw,10)
  assert.equal(hit.support.saved,2.5)
  assert.deepEqual(v,before)
  units[2].acted=true
  assert.deepEqual(screenAfter(M,v,3,[]).action,hit.support.cover)
  assert.equal(screenAfter(M,v,3,[{round:4,id:2}]),undefined)
  units[3].magic=true
  assert.equal(screenAfter(M,v,3,[]),undefined)
  assert.deepEqual(rays(M,group(M,v,plans.volley),units[2],4,0),[])
  units[3].magic=false
  units[3].hp=0
  assert.equal(screenAfter(M,v,3,[]),undefined)
})
test('可提前靠近远离队伍的输出单位，保留主将保护和移动预留',()=>{
  const {v,M,moves,step,units}=fixture()
  units[1].y=0
  moves.set(2,[{...step(4,5),cost:4}])
  const team=group(M,v,plans.volley)
  assert.equal(converge(M,team,[]).action.id,2)
  assert.equal(converge(M,team,[{id:2}]),undefined)
  units[1].acted=true
  assert.equal(converge(M,team,[]),undefined)
})
test('招募考虑射程占比、盾缺口、招募位置与保留金',()=>{
  const {v,M,unit}=fixture()
  v.units.push(...[5,6,7].map(i=>unit(i,'bow',i,1)))
  v.gold=[22]
  Object.assign(M,{recruitCells:()=>[{x:0,y:1}],recruitTypes:()=>['bow','line'],twilightUnit:(s,t)=>t})
  assert.equal(reinforce(M,v).action.type,'line')
  v.gold[0]--
  assert.equal(reinforce(M,v),undefined)
  v.gold[0]++
  M.atCapacity=()=>true
  assert.equal(reinforce(M,v),undefined)
})

test('原地留盾不产生虚假的急行受益者，按真实回合的移动力复查',()=>{
  const guard={kind:'move',id:1,x:2,y:2,z:0},march={kind:'order',id:2,order:'march'}
  for(const mp of [2,4]){
    const v={units:[{id:1,mp}]},log=[]
    const M={recipients:s=>s.units.filter(t=>t.mp<4)}
    const ctx={fallback:s=>{assert.equal(s,v);return {next:()=>({kind:'end'})}}}
    const start=c=>()=>{let done=false;return {next(){
      if(done)return march
      done=true
      c.notify({round:1,action:guard,stage:'guard'})
      return guard
    }}}
    const driver=suppress(M,ctx,start,1,log)(v)
    assert.equal(driver.next(v).kind,mp===2?'order':'end')
    assert.equal(log.length,1)
    assert.equal(v.units[0].mp,mp)
  }
})
