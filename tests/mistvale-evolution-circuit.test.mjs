import test from 'node:test'
import assert from 'node:assert/strict'
import {M as engine} from '../scripts/mistvale-v13-auto-search.mjs'
import {vector,project} from '../scripts/mistvale-evolution-circuit-vector.mjs'
import {outcome} from '../scripts/mistvale-evolution-circuit-data.mjs'
import {examples,holdout} from '../scripts/mistvale-evolution-circuit-fit.mjs'
import {alter,gain,allows,features} from '../scripts/mistvale-evolution-circuit-policy.mjs'
import {boundary} from '../scripts/mistvale-evolution-circuit-games.mjs'
import {folds} from '../scripts/mistvale-evolution-circuit-select.mjs'
import {repeats} from '../scripts/mistvale-evolution-circuit-arena.mjs'
import {change,delta,describe} from '../scripts/mistvale-evolution-circuit-period.mjs'
import {start,checkpoint,simulate,order} from '../scripts/mistvale-evolution-circuit-scheduler.mjs'
import {fronts,rear,push} from '../scripts/mistvale-evolution-circuit-pursue.mjs'
import {density} from '../scripts/mistvale-evolution-circuit-finish-review.mjs'
import {vulnerable,plan,step as advance} from '../scripts/mistvale-evolution-circuit-detachment.mjs'
import {flank,release} from '../scripts/mistvale-evolution-circuit-wave.mjs'
import {window as retry,totals} from '../scripts/mistvale-evolution-circuit-timeouts.mjs'

function fixture(){
  const cell=(x,y)=>({x,y,z:0})
  const step=(x,y)=>({...cell(x,y),cost:1,path:[cell(x,y)]})
  const unit=(id,type,x,y,side=0)=>({...cell(x,y),id,type,hp:32,mp:4,side})
  const units=[unit(1,'leader',0,0),unit(2,'line',5,4),unit(3,'bow',4,4),unit(4,'bow',4,7,1)]
  const map={w:9,h:12,tiles:Array.from({length:12},()=>'.'.repeat(9)),spawns:[units[0]]}
  const v={side:0,gold:[0,0],round:4,units,phase:'playing',config:{},fog:false}
  const moves=new Map([[2,[step(4,5)]]])
  const M={evasion:()=>0,distance:engine.distance,sight:engine.sight,v4Visible:s=>s,formation:u=>u.type,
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

test('只学习承受反击后仍活着的单位，恢复不能变成负伤害',()=>{
  assert.deepEqual(outcome({after:20},30),[0,0,0])
  assert.deepEqual(outcome({after:20},15),[.095,0,.25])
  assert.deepEqual(outcome({after:20},0),[1,1,1])
  const data=examples([4,9].map(index=>({index,terrain:'m'+index,rows:[{after:0},{after:2}]})))
  assert.equal(data.length,2)
  assert.deepEqual(holdout(data),{train:[data[0]],test:[data[1]]})
  assert.throws(()=>holdout([...data,{...data[1],key:'m4'}]))
  assert.throws(()=>folds([8,9].map(index=>({terrain:'same',index})),[8,9]))
})

test('风险输入不读取种子、隐藏单位、编号数值，能识别真实的前排掩护',()=>{
  const {M,v,units,unit}=fixture()
  v.fog=true
  M.explored=(v,t)=>t.x!==8
  Object.defineProperty(v,'rng',{get(){throw Error('seed')}})
  const read=()=>vector(M,v,units[2],units[3],0,M.exchangeOdds())
  const x=read()
  assert.equal(x.length,58)
  assert.ok(x.every(Number.isFinite))
  units.push(unit(10,'bow',8,4,1))
  units[2].id=102
  assert.deepEqual(read(),x)
  assert.equal(x[40],0)
  units[1].x=4;units[1].y=5
  const protectedRow=read()
  assert.equal(protectedRow[40],1)
  assert.ok(protectedRow[43]<x[43])
  const model={n:58,trees:[[40,.5,[1,1,1],[0,0,0]],[0,0,0]]}
  assert.deepEqual(project(model,x),[.5,.5,.5])
  assert.deepEqual(project(model,protectedRow),[0,0,0])
  assert.throws(()=>project(model,[0]))
})

test('保持攻击者和目标，允许从原地出手改为先移动，禁止以丢掉击杀换安全',()=>{
  const {M,v,units,step,moves}=fixture()
  moves.set(3,[step(4,5)])
  M.evasion=(s,u)=>u.y===5?10:0
  const team={s:v,chief:units[0],own:units.slice(0,3),foes:[{u:units[3]}]}
  const original={attack:{kind:'attack',id:3,target:4,attack:0},role:'archer'}
  const model={n:58,trees:[[17,5,[.8,.8,.8],[.1,.1,.1]]]}
  const before=structuredClone(v)
  const choice=alter(M,team,original,model)
  assert.deepEqual(v,before)
  assert.deepEqual(choice.action,{kind:'move',id:3,x:4,y:5,z:0})
  assert.deepEqual(choice.attack,original.attack)
  assert.ok(choice.score>1.6)
  assert.equal(gain({...choice.base,kill:.9},choice.other),-Infinity)
  assert.equal(gain(choice.base,{...choice.other,loss:.1}),-Infinity)
  assert.equal(gain(choice.base,{...choice.other,dealt:7}),-Infinity)
  const x=features(v,choice)
  assert.equal(allows({cut:.5,trees:[['coverDelta',5,0,1]]},x),true)
  assert.throws(()=>allows({cut:.5,trees:[['win',0,1,0]]},x))
  M.preview=(s)=>s.units[2].y===5?null:{}
  assert.equal(alter(M,team,original,model),undefined)
})

test('同局替代必须共享之前的全部指令，分叉动作和出手方也必须一致',()=>{
  const original={kind:'attack',id:2,target:4,attack:0},action={kind:'move',id:2,x:4,y:4,z:0}
  const prefix=[1,7,{kind:'end'}]
  const base={trace:[prefix,[0,8,original]]},alt={trace:[prefix,[0,8,action]]}
  const decision={offset:1,round:8,pick:{original,action}}
  boundary(base,alt,decision,0)
  assert.throws(()=>boundary(base,alt,decision,1))
  assert.throws(()=>boundary(base,base,decision,0))
  assert.throws(()=>boundary(base,{trace:[[1,6,{kind:'end'}],alt.trace[1]]},decision,0))
})

test('复算覆盖所有翻转和对应的整图对照，未翻转分组至少复算一席',()=>{
  const tasks=[1,2].flatMap(i=>[0,1].map(seat=>({index:37,i,players:2,seat})))
  const rows=tasks.map((t,j)=>({arm:'gate',results:{shared:{win:false},staged:{win:j===3},circuit:{win:false}}}))
  assert.deepEqual(repeats(tasks,rows).map(t=>[t.i,t.seat,!!t.self]),[[1,0,false],[2,1,false],[2,0,true]])
})

function sample(i){
  const phase=(offset,hits=0,casualties=2)=>({offset,hits,casualties,enemy:10+offset,
    hp:100,alive:4,lord:18,finished:offset===10})
  const base={0:phase(2),1:phase(4,1,4),3:phase(6),6:phase(9)}
  const modified={...base,1:phase(4,2,3)}
  return {i,seat:0,oldWin:false,newWin:true,parentCost:11,cost:10,x:{exposure:.2},phases:[base,modified]}
}
test('按真实分叉计战损，只算我方击败的对手，排除任一方提前终局的窗口',()=>{
  const a=sample(1),b=sample(2)
  assert.equal(change(a.phases[0][0],a.phases[0][1]).net,-1)
  assert.equal(delta(a,1).diff.net,2)
  b.phases[0][1].finished=true
  assert.equal(delta(b,1).complete,false)
  const stat=describe([a,b],1)
  assert.deepEqual(stat.all,{n:1,casualties:[2,1],kills:[1,2],net:[-1,1],gained:1,lost:0})
  assert.equal(stat.ahead.n,1)
})

const models=Object.fromEntries([0,1,3,6].map(h=>[h,{time:false,chance:false}]))
test('只在已付费节点披露快照，未走完的对局不得提前算胜',async()=>{
  const row=sample(1),other=sample(1)
  other.cost=20;other.newWin=false;other.phases[1][6].hp=0
  assert.deepEqual(start(row),start(other))
  assert.deepEqual(checkpoint(row,1),checkpoint(other,1))
  assert.equal(start({...row,oldWin:true}),null)
  const run=n=>order(models,[start(row)],'cycle',n,simulate([row]))
  const almost=await run(9),done=await run(10)
  assert.deepEqual([almost.used,almost.complete,almost.wins],[9,0,0])
  assert.deepEqual([done.used,done.complete,done.wins],[10,1,1])
  assert.deepEqual(done.log.map(t=>t.actions),[4,2,3,1])
})
test('分支可以暂停和续走，已走前缀不重扣，拒绝重复任务与超预算执行',async()=>{
  const rows=[sample(1),sample(2)],initial=rows.map(start),play=simulate(rows)
  const r=await order(models,initial,'cycle',20,play)
  assert.equal(r.wins,2)
  assert.ok(r.resumed>0)
  assert.equal(r.used,20)
  await assert.rejects(order(models,[initial[0],initial[0]],'cycle',10,play))
  await assert.rejects(order(models,initial,'cycle',10,()=>({actions:11,finished:true})))
  await assert.rejects(order(models,initial,'cycle',10,()=>({actions:2,cut:true,win:true})))
})

function distant(){
  const {M,v,unit,step,moves}=fixture()
  const units=[unit(1,'leader',0,1),unit(2,'line',1,1),unit(3,'bow',1,2),
    unit(4,'line',7,1),unit(5,'bow',16,2,1),unit(6,'leader',16,1,1),
    unit(7,'bow',15,12,2),unit(8,'bow',5,1)]
  for(const t of units){t.reach=M.stats(t).reach;t.role=t.type}
  const frame={units,w:20,h:14,tiles:Array.from({length:14},()=>'.'.repeat(20))}
  M.mapOf=()=>frame
  moves.set(2,[step(3,2),step(4,2)])
  v.units=units
  return {M,v,frame,step,moves}
}
test('只调后军，战区按阵营和位置划分，过度集中时派往第二路',()=>{
  const {M,v,frame}=distant()
  frame.units[3].x=13
  frame.units[7].acted=true
  const teams=fronts(M,frame)
  assert.deepEqual(teams.map(t=>[t.side,t.members.length,t.present]),[[1,2,1],[2,1,0]])
  const selected=rear(M,v,frame,teams,true)
  assert.deepEqual(selected.map(t=>t.u.id).sort(),[2,3])
  assert.ok(selected.every(t=>t.eta>0))
  const jobs=fronts(M,frame)
  jobs[0].present=15
  assert.equal(rear(M,v,frame,jobs,true)[0].t.side,2)
})
test('调动只使用合法、已知且无特殊交互的格子，新敌人进入射程时停下交给接战策略',()=>{
  const {M,v,frame}=distant()
  const job=rear(M,v,frame,fronts(M,frame).slice(0,1),true).find(t=>t.u.id===2)
  const before=structuredClone(v)
  assert.equal(push(M,v,frame,job).action.x,4)
  assert.deepEqual(v,before)
  M.wildAt=(s,p)=>p.x===4
  assert.equal(push(M,v,frame,job).action.x,3)
  v.fog=true
  M.explored=(s,p)=>p.x!==3
  assert.equal(push(M,v,frame,job),undefined)
  v.fog=false
  v.units[4].x=4
  assert.equal(push(M,v,frame,job),undefined)
})
test('视野外部队既不进入战区密度，也不被当成零距离',()=>{
  const {M,v}=distant()
  v.fog=true
  M.explored=(s,p)=>p.x<15
  assert.deepEqual(density(M,v),{round:4,own:5,enemies:0,near:0,median:null})
  v.units[4].x=12
  assert.deepEqual(density(M,v),{round:4,own:5,enemies:1,near:2,median:11})
})

test('选择主力远离领主的战区，分队保留近侧主力与领主，目标不可见即停止出令',()=>{
  const {M,v,frame}=distant()
  frame.units[6].type='leader'
  frame.units.push({id:11,type:'line',x:5,y:10,z:0,hp:32,side:2})
  for(const u of frame.units)u.maxHp=32
  const target=vulnerable(M,frame).u
  assert.equal(target.side,2)
  assert.equal(vulnerable(M,frame,6).u.side,1)
  const queue=plan(M,v,frame,target,new Set(),.5)
  assert.equal(queue.length,2)
  assert.ok(queue.every(t=>!t.u.side&&t.u.type!=='leader'&&Number.isFinite(t.score)))
  const task=plan(M,v,frame,target,new Set(),1).find(t=>t.u.id===2)
  v.fog=true
  M.explored=(s,p)=>p.x<12
  assert.equal(advance(M,v,target,task),undefined)
})
test('分队抵达后先查合法攻击，实际移动前不篡改棋盘',()=>{
  const {M,v,units,moves,step}=fixture()
  moves.set(3,[step(4,5)])
  units[3].type='leader'
  const job={gap:3,u:units[2],route:{at:()=>2}}
  const before=structuredClone(v)
  const a=advance(M,v,units[3],job)
  assert.equal(a.action.kind,'attack')
  assert.equal(a.action.target,4)
  assert.deepEqual(v,before)
  M.preview=s=>s.units[2].y===5?{}:null
  const b=advance(M,v,units[3],job)
  assert.equal(b.action.kind,'move')
  assert.equal(b.pending.target,4)
})

test('选取两侧会合点，避开未探索地形，人未到齐时会等待但有上限',()=>{
  const {M,frame}=distant()
  frame.units[0].y=6
  const target=frame.units[5]
  target.y=6
  for(const t of frame.units)t.maxHp=32
  const one=flank(M,frame,target,1),two=flank(M,frame,target,-1)
  assert.ok(one.y<6&&two.y>6)
  const crew=new Set([2,3,4,8])
  for(const u of frame.units.filter(t=>crew.has(t.id)))u.y=13
  assert.equal(release(frame,crew,one,1,M.distance),false)
  assert.equal(release(frame,crew,one,5,M.distance),true)
  for(const u of frame.units.filter(t=>crew.has(t.id)).slice(0,3)){
    u.x=one.x;u.y=one.y
  }
  assert.equal(release(frame,crew,one,1,M.distance),true)
  frame.tiles=frame.tiles.map(t=>'?'.repeat(t.length))
  assert.equal(flank(M,frame,target,1),undefined)
})

test('超时重搜按原局时限选窗口，多次取胜按固定席位去重',()=>{
  assert.equal(retry(52,{back:12}).from,40)
  assert.throws(()=>retry(8,{back:8}))
  const win={i:1,terrain:'x',seat:0,arm:0,changed:true,end:{rounds:38,win:true}}
  const t=totals([win,{...win,arm:1},{...win,seat:1},{...win,i:2,terrain:'y',end:{timeout:true}}])
  assert.deepEqual([t.parents,t.played,t.unique,t.wins,t.distinctMaps,t.timeouts],[3,4,2,3,1,1])
})
