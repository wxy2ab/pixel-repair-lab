import assert from 'node:assert/strict'
import test from 'node:test'
import {M as engine} from '../scripts/mistvale-v13-auto-search.mjs'
import {sighting} from '../scripts/mistvale-evolution-rendezvous-sight.mjs'
import {directions,intentions,readIntent} from '../scripts/mistvale-evolution-maneuver-intent.mjs'
import {label,predictFrames,report,target} from '../scripts/mistvale-evolution-maneuver-intent-fit.mjs'
import {choose,exposure,group,maneuver,plans,safeMove} from '../scripts/mistvale-evolution-maneuver-policy.mjs'
import {approach,local,post,routes,staged} from '../scripts/mistvale-evolution-maneuver-stage.mjs'

import {interrupt} from '../scripts/mistvale-evolution-maneuver-interrupt.mjs'
import {retain} from '../scripts/mistvale-evolution-maneuver-search.mjs'
import {label as labelContact,threats} from '../scripts/mistvale-evolution-maneuver-contact.mjs'

// Deterministic unit cards and movement menus. Real hex distance, occlusion,
// public projection, intent trees, landing filters and controllers.
const cell=(x,y)=>({x,y,z:0})
const stride=(x,y,cost=1)=>({...cell(x,y),cost,path:[cell(x,y)]})
const end={kind:'end'}
const ally=(id,type,x,y,extra={})=>({id,type,side:0,hp:30,mp:4,...cell(x,y),...extra})
const foe=(x,y,extra={})=>ally(10,'foe',x,y,{side:1,mp:0,speed:1,...extra})
function board(){
  const tiles=Array.from({length:14},()=>Array(9).fill('.'))
  const map={w:9,h:14,tiles,rules:{},spawns:[
    {...cell(4,1),side:0,type:'leader'},{...cell(4,12),side:1,type:'leader'}]}
  const units=[ally(1,'leader',4,1),ally(2,'line',4,2),ally(3,'bow',1,2,{reach:3}),
    ally(4,'healer',3,1),ally(5,'blade',6,1),ally(6,'horse',2,1,{mp:7,speed:7})]
  const v={phase:'playing',round:4,side:0,gold:[0,0],units,config:{},fog:false}
  const moves=new Map(),hidden=new Set()
  const M={
    distance:engine.distance,sight:engine.sight,mapOf:()=>map,
    v4Visible:s=>({...s,units:s.units.filter(t=>!t.invisible)}),
    explored:(_,p)=>!hidden.has(p.x+'/'+p.y),
    stats:u=>({hp:30,mp:u.speed??4,reach:u.reach??1,heal:u.type==='healer',
      attacks:[{damage:u.power??8,strikes:1}]}),
    formation:u=>u.type,abilities:()=>[],townLimits:()=>({}),skillTurn:()=>{},
    moves:(_,id)=>moves.get(id)??[],groundPower:()=>0,evasion:()=>0,
    preview:(s,id,target)=>{
      const u=s.units.find(t=>t.id===id),victim=s.units.find(t=>t.id===target)
      return u&&!u.acted&&victim&&victim.hp>0&&M.distance(u,victim)<=M.stats(u).reach&&
        M.sight(s,u,victim,tiles)?{}:null
    },
    exchangeOdds:()=>({dealt:15,taken:0,loss:0,kill:0})
  }
  return {v,M,units,moves,hidden,map,tiles}
}
function forest(n,press,other=0,probe=0){
  // Fit rotates the three non-quiet classes once per forest.
  const a=[press,other,probe]
  return a.map((_,i)=>({n,mean:[0,0,0],trees:[[...a.slice(i),...a.slice(0,i)]]}))
}
const model=p=>forest(43,p)
const fixed={clock:forest(16,.1),position:forest(31,.2),x:model(.6)}
function context(next=()=>end){
  const events=[],views=[]
  return {events,views,notify:e=>events.push(e),fallback(v){
    views.push(v)
    return {next:(s=v)=>next(s)}
  }}
}
function distant(){
  const b=board()
  Object.assign(b.units[1],{mp:5,speed:5})
  b.moves.set(2,[{...stride(4,6,4),path:[3,4,5,6].map(y=>cell(4,y))}])
  return b
}
function contact(){
  const b=board()
  for(const t of b.units)t.acted=t.id!==2
  b.units.push(foe(4,5))
  b.moves.set(2,[{...stride(4,4,2),path:[cell(4,3),cell(4,4)]}])
  return b
}
function frame(round,y){
  const {M,v}=board()
  v.round=round
  if(y)v.units.push(foe(4,y))
  return sighting(M,v)
}
const shot=(offset,round,actor,defender,id)=>({offset,round,actor,defender,from:{id}})

test('公开视野遮住未知敌军和地形，移动历史只比较同一单位',()=>{
  const {M,v,hidden}=board()
  v.fog=true
  hidden.add('4/9')
  v.units.push(foe(4,9),foe(4,7,{id:11,invisible:true}))
  Object.defineProperty(v,'rng',{get(){assert.fail('private stream')}})
  const s=sighting(M,v)
  assert.equal(s.units.length,6)
  assert.equal(s.tiles[9][4],'?')
  const t=directions([s])[0]
  assert.equal(t.seen,0)
  assert.equal(t.near,false)
  assert.deepEqual(t.axis,{x:4,y:12})
  const before=frame(2,10),now=frame(4,6)
  const [a]=directions([before,frame(3),now])
  assert.deepEqual([a.clock.length,a.position.length,a.x.length],[16,31,43])
  assert.equal(a.seen,1)
  assert.ok(a.axis.y<12)
  assert.equal(a.x[31],1)
  assert.equal(a.x[38],2) // four hexes over two turns
  now.units.at(-1).id=77
  assert.equal(directions([before,frame(3),now])[0].x[31],0)
  assert.equal(directions([frame(5,4)])[0].near,true)
})
test('三组类别轮换还原压上、转攻、试探和静默，按概率选择至多两个方向',()=>{
  const result=readIntent(forest(43,.5,.25,.125),Array(43).fill(0))
  assert.deepEqual(result,{press:.5,elsewhere:.25,probe:.125,quiet:.125})
  assert.throws(()=>readIntent(model(.2),[1]))
  const s=frame(4,8)
  s.players=3
  s.homes.push({side:2,x:8,y:13})
  const m=model(.6)
  for(const net of m)net.trees[0]=[16,.5,net.trees[0],[0,0,0]]
  assert.deepEqual(intentions(m,[s]).map(t=>t.side),[2,1])
  const pick=values=>approach(values.map((press,i)=>({side:i+1,press}))).map(t=>t.side)
  assert.deepEqual(pick([]),[])
  assert.deepEqual(pick([.18,.17]),[])
  assert.deepEqual(pick([.18,.18]),[1,2])
  assert.deepEqual(pick([.19]),[1])
  assert.deepEqual(pick([.8,.41,.4]),[1])
  assert.deepEqual(pick([.5,.3,.29]),[1,2])
})
test('预测不受后续回合和更早的第四帧影响，公开输出不含标签',()=>{
  const frames=[11,10,9,8].map((y,i)=>({offset:20*i,observation:frame(i+2,y)}))
  const first=predictFrames([{frames:frames.slice(0,3)}],fixed)[0]
  const all=predictFrames([{frames}],fixed)[0]
  assert.deepEqual(first,all.slice(0,3))
  assert.deepEqual(Object.keys(first[0].teams[0]).sort(),['axis','gap','near','scores','seen','side'])
  const unscored=a=>predictFrames([{frames:a}])[0].at(-1)
  assert.deepEqual(unscored(frames),unscored(frames.slice(-3)))
  const one=unscored(frames.slice(-1))
  assert.notDeepEqual(one.teams[0].x,unscored(frames).teams[0].x)
})
test('四次敌方行动窗按物理席位回转，重复出手只算一个单位',()=>{
  const past=shot(9,4,0,2,9),a=shot(11,5,0,2,1),again=shot(12,6,0,2,1)
  const answer=shots=>target([past,a,again,...shots],2,0,10,4)
  assert.equal(answer([]),'probe')
  assert.equal(answer([shot(21,8,0,2,2)]),'press')
  assert.equal(answer([shot(21,9,0,2,2)]),'probe')
  const elsewhere=[shot(13,7,0,1,5),shot(14,7,0,1,6)]
  assert.equal(answer(elsewhere),'elsewhere')
  assert.equal(answer([...elsewhere,shot(15,8,0,2,3)]),'press')
  const later=round=>target([shot(10,4,2,0,1),shot(20,round,2,0,2)],0,2,10,4)
  assert.equal(later(7),'press')
  assert.equal(later(8),'probe')
  assert.equal(target([past],2,0,10,4),'quiet')
})
test('第三轮起计至首接战，回转到物理敌方席位并对并列预测平分',()=>{
  const rows=[{seat:2,id:'seat2',terrain:'a'}]
  const scores=Object.fromEntries(['clock','position','x'].map(k=>[k,{press:.5,quiet:.5,elsewhere:0,probe:0}]))
  const obs=[[2,3,4].map(round=>({offset:round*10,round,players:3,
    teams:[{scores,side:1,gap:2},{scores,side:2,gap:3}]}))]
  const events=[[shot(30,3,2,1,8),shot(31,4,0,2,3),shot(32,5,0,2,5)]]
  const samples=label(rows,obs,events)
  assert.deepEqual(samples.map(t=>[t.round,t.side,t.truth]),[[3,1,'press'],[3,2,'quiet']])
  const {x}=report(samples).all
  assert.deepEqual([x.n,x.windows,x.correct,x.nearest,x.brier],[2,1,.5,1,.25])
})

test('职责按真实阵型和治疗能力分配，诱饵优先健康的高机动单位',()=>{
  const {v,M,units}=board()
  units.push(foe(4,4),foe(4,12,{id:11,side:2,power:12}))
  const team=group(M,v,plans.bait)
  assert.deepEqual(team.roles.map(t=>t.role),['lord','screen','archer','medic','striker','decoy'])
  assert.equal(team.main,1)
  assert.ok(exposure(M,team,cell(4,5))>exposure(M,team,cell(1,1)))
  assert.equal(safeMove(M,team,plans.bait,units[0],cell(4,6)),false)
  assert.equal(safeMove(M,team,plans.bait,units[1],cell(4,6)),true)
  assert.equal(safeMove(M,team,plans.bait,units[3],cell(1,6)),false)
  assert.equal(safeMove(M,team,plans.bait,units[5],cell(2,6)),true)
  units[5].hp=20
  units[1].type='armor'
  units[4].speed=6
  const next=group(M,v,plans.bait)
  assert.equal(next.roles[1].role,'screen')
  assert.equal(next.roles[4].role,'decoy')
  assert.equal(next.roles[5].role,'striker')
  assert.equal(group(M,{...v,units:units.slice(1)},plans.bait),undefined)
})
test('临近不等于接战，山体和未知格遮挡射线，己方行动后不再触发',()=>{
  const {M,v,tiles,hidden}=board()
  const bow=ally(3,'bow',4,2,{reach:3,mp:0})
  v.units=[bow,foe(4,5)]
  const open={side:1,ours:true,from:3,to:10,mobile:false}
  assert.deepEqual(local(M,v),open)
  tiles[3][4]='m'
  assert.equal(local(M,v),null)
  tiles[3][4]='.'
  v.fog=true
  hidden.add('4/3')
  assert.equal(local(M,v),null)
  hidden.clear()
  assert.deepEqual(local(M,v),open)
  bow.acted=true
  assert.equal(local(M,v),null)
})
test('接战排除特殊落点、穿雾路线和非地面单位，敌方用下一次刷新后的可达位置',()=>{
  const {M,v,moves,hidden,tiles}=contact()
  const hit={side:1,ours:true,from:2,to:10,mobile:true}
  assert.deepEqual(local(M,v),hit)
  tiles[4][4]='v'
  assert.equal(local(M,v),null)
  tiles[4][4]='.'
  v.fog=true
  hidden.add('4/3')
  assert.equal(local(M,v),null)
  hidden.clear()
  for(const key of ['transport','guard','z','invisible']){
    v.units.at(-1)[key]=1
    assert.equal(local(M,v),null)
    delete v.units.at(-1)[key]
  }
  moves.clear()
  const enemy=v.units.at(-1)
  Object.assign(enemy,{speed:2,acted:true})
  M.moves=(state,id)=>{
    if(id!==10)return []
    assert.notEqual(state.config,v.config)
    assert.equal(state.side,1)
    assert.equal(state.units.at(-1).mp,2)
    assert.equal(state.units.at(-1).acted,false)
    return [stride(4,3,2)]
  }
  assert.deepEqual(local(M,v),{side:1,ours:false,from:10,to:2,mobile:true})
  assert.equal(enemy.mp,0)
  assert.equal(enemy.acted,true)
})
test('领主拒绝冒险主动出击，已出手或已列入本轮行动的单位不会再入选',()=>{
  const {M,v,units}=board()
  for(const u of units)u.acted=u.id!==1
  units.push(foe(4,0))
  const team=group(M,v,plans.volley)
  const select=(used=[])=>choose(M,v,team,plans.volley,null,new Set(used))
  assert.equal(select().role,'lord')
  assert.equal(select([1]),undefined)
  M.exchangeOdds=()=>({dealt:20,taken:0,loss:.02,kill:1})
  assert.equal(select(),undefined)
  M.exchangeOdds=()=>({dealt:20,taken:7,loss:0,kill:1})
  assert.equal(select(),undefined)
})
test('进攻计划在移动后重新检查攻击，目标消失时交回原控制器',()=>{
  for(const valid of [true,false]){
    const {M,v}=contact(),ctx=context()
    const controller=maneuver(M,v,ctx,'volley')
    assert.deepEqual(controller.next(),{kind:'move',id:2,...cell(4,4)})
    Object.assign(v.units[1],cell(4,4),{mp:2})
    if(!valid)v.units.pop()
    const a=controller.next(v)
    if(valid){
      assert.deepEqual(a,{kind:'attack',id:2,target:10,attack:0})
      assert.equal(controller.next(v),end)
    }else assert.equal(a,end)
    assert.deepEqual(ctx.events.map(t=>t.stage),valid?['volley-screen','volley-hit']:['volley-screen'])
  }
})
test('限制越线仅作用于当前规划菜单，原控制器抛错也恢复移动查询',()=>{
  for(const fail of [true,false]){
    const {M,v,moves}=board()
    const far=stride(4,6),near=stride(4,0)
    moves.set(1,[far,near])
    let second=false
    const original=M.moves
    const ctx=context(s=>{
      if(second){
        assert.deepEqual(M.moves({...s,config:{}},1),[far,near])
        assert.deepEqual(M.moves({...s,side:1},1),[far,near])
        if(fail)throw Error('fallback interrupted')
      }
      second=true
      return {kind:'move',id:1,...M.moves(s,1)[0]}
    })
    const control=maneuver(M,v,ctx,'bait')
    if(fail)assert.throws(()=>control.next(),/interrupted/)
    else{
      assert.equal(control.next().y,0)
      assert.equal(ctx.events[0].stage,'bait-line')
    }
    assert.equal(M.moves,original)
    assert.deepEqual(M.moves(v,1),[far,near])
  }
})

test('沿压上方向部署前排，跳过已领取任务或抵达收益不足的位置',()=>{
  const {M,v}=distant()
  const history=[sighting(M,v)],lanes=routes(history[0],approach(intentions(model(.8),history)))
  const team=group(M,v,plans.bait)
  const find=held=>post(M,v,team,history,lanes,held)
  const order=find([])
  assert.equal(order.role,'screen')
  assert.deepEqual(order.action,{kind:'move',id:2,...cell(4,6)})
  assert.equal(find([{id:2}]),undefined)
  history[0].tiles[6]='?????????'
  assert.equal(find([]),undefined)
})
test('部署需要六名成员与明确意图，接战可独立触发，两种消融各自生效',()=>{
  for(const mode of ['both','deploy','local']){
    const {v,M}=distant(),ctx=context()
    const cmd=staged(M,ctx,model(.7),mode)(v).next()
    assert.equal(cmd.kind,mode==='local'?'end':'move')
    const close=contact(),fight=context()
    const a=staged(close.M,fight,model(0),mode)(close.v).next()
    assert.equal(a.kind,mode==='deploy'?'end':'move')
    assert.deepEqual(fight.events.map(t=>t.stage),mode==='deploy'?[]:['exchange'])
  }
  for(const change of [v=>v.round=3,v=>v.round=31,v=>v.side=1,v=>v.units.pop()]){
    const {M,v}=distant()
    change(v)
    assert.equal(staged(M,context(),model(.7),'both')(v).next(),end)
  }
  const {M,v}=distant()
  assert.equal(staged(M,context(),model(.1),'both')(v).next(),end)
})
test('部署后只在规划视图封住移动，原盘行动力保留，合法攻击和技能仍可执行',()=>{
  for(const kind of ['attack','skill','move','use']){
    const {M,v}=distant()
    const original=v.units[1]
    const selected={kind,id:2,target:10,attack:0,skill:'strike',item:'elixir'}
    const ctx=context(s=>s.units[1].mp===0?selected:end)
    const driver=staged(M,ctx,model(.8),'both')(v)
    assert.equal(driver.next().id,2)
    Object.assign(original,cell(4,6),{mp:1})
    v.units.push(foe(4,7))
    M.skillTargets=s=>{assert.equal(s,v);return [10]}
    M.usable=s=>{assert.equal(s,v);return false}
    const legal=kind==='attack'||kind==='skill'
    assert.equal(driver.next(v),legal?selected:end)
    assert.equal(ctx.views[0].units[1].mp,0)
    assert.equal(ctx.views[0].units[2].mp,v.units[2].mp)
    assert.equal(ctx.views.length,legal?1:2)
    if(!legal)assert.equal(ctx.views[1],v)
    assert.equal(original.mp,1)
    assert.deepEqual(ctx.events.map(t=>t.stage),['deploy'])
  }
})
test('首次接战后四回合到期，战线消失可重新部署，最多准备五轮',()=>{
  const {v,M,moves}=contact(),ctx=context(),logs=[]
  const play=staged(M,ctx,model(.7),'both',logs)
  const driver=play(v)
  assert.equal(driver.next().kind,'move')
  Object.assign(v.units[1],cell(4,4),{mp:2})
  assert.equal(driver.next(v).kind,'attack')
  assert.deepEqual(ctx.events.map(t=>t.stage),['exchange','finish'])
  const far=distant()
  moves.set(2,far.moves.get(2))
  assert.equal(play({...far.v,round:7}).next().kind,'move')
  assert.equal(play({...far.v,round:8}).next(),end)
  assert.deepEqual(logs.map(t=>[t.round,!!t.contact]),[[4,true],[7,false]])
  const prepare=staged(far.M,context(),model(.7),'deploy')
  for(let round=4;round<9;round++)assert.equal(prepare({...far.v,round}).next().kind,'move')
  assert.equal(prepare({...far.v,round:9}).next(),end)
})
test('每轮部署三人后保留其余单位的规划行动力，下一轮恢复完整视图',()=>{
  const {M,v,moves}=distant()
  // Four frontliners can each take a different useful firing lane.
  for(const [id,x] of [[3,3],[4,5],[5,6]]){
    Object.assign(v.units[id-1],cell(x,2),{type:'armor',reach:1,mp:5,speed:5})
    moves.set(id,[{...stride(x,6,4),path:[3,4,5,6].map(y=>cell(x,y))}])
  }
  const ctx=context(),play=staged(M,ctx,model(.8),'both'),driver=play(v)
  const ordered=new Set()
  for(let n=0;n<3;n++){
    const a=driver.next(v)
    assert.equal(a.kind,'move')
    ordered.add(a.id)
    Object.assign(v.units.find(u=>u.id===a.id),cell(a.x,a.y),{mp:1})
  }
  assert.equal(ordered.size,3)
  assert.equal(driver.next(v),end)
  assert.equal(ctx.events.length,3)
  const reserved=ctx.views.at(-1)
  for(const u of v.units){
    const expected=ordered.has(u.id)?0:u.mp
    assert.equal(reserved.units.find(t=>t.id===u.id).mp,expected)
    assert.ok(u.mp>0)
  }
  moves.clear()
  const next={...v,round:5}
  assert.equal(play(next).next(),end)
  assert.equal(ctx.views.at(-1),next)
})
test('同一回合最多安排六名不同攻击者，后续指令交接原控制器',()=>{
  const {M,v}=board()
  v.units=[ally(1,'leader',4,1,{acted:true}),
    ...Array.from({length:7},(_,i)=>ally(i+2,'bow',i+1,3,{reach:5})),foe(4,5,{hp:200})]
  const ctx=context(),driver=staged(M,ctx,model(0),'local')(v)
  const fired=new Set()
  for(let i=0;i<6;i++){
    const a=driver.next(v)
    assert.equal(a.kind,'attack')
    assert.equal(a.target,10)
    fired.add(a.id)
  }
  assert.equal(fired.size,6)
  assert.equal(ctx.events.every(t=>t.stage==='exchange'&&t.role==='archer'),true)
  assert.equal(driver.next(v),end)
  assert.equal(ctx.views.length,1)
})
test('移动后射线被新障碍挡住时，阶段控制器撤销待发攻击',()=>{
  const {M,v,tiles,moves}=contact()
  Object.assign(v.units[1],{reach:3,type:'bow'})
  Object.assign(v.units.at(-1),cell(4,7))
  const ctx=context(),driver=staged(M,ctx,model(.9),'local')(v)
  const a=driver.next(v)
  assert.equal(a.kind,'move')
  Object.assign(v.units[1],cell(a.x,a.y),{mp:2})
  moves.clear()
  tiles[5][4]='m'
  assert.equal(driver.next(v),end)
  assert.deepEqual(ctx.events.map(t=>t.stage),['exchange'])
})

test('轮初不可见，先行侦察后有合法攻击才交给接战策略',()=>{
  for(const visible of [true,false]){
    const {M,v,units,moves}=contact()
    units.at(-1).invisible=true
    let first=true
    const scout={kind:'move',id:6,...cell(2,2)}
    const ctx=context(()=>{
      if(!first)return end
      first=false
      return scout
    }),log=[]
    const d=interrupt(M,ctx,model(0),log)(v)
    assert.equal(d.next(),scout)
    Object.assign(units[5],cell(2,2))
    units.at(-1).invisible=!visible
    const a=d.next(v)
    if(!visible){
      assert.equal(a,end)
      assert.equal(log.length,0)
      assert.equal(ctx.views.length,1)
      continue
    }
    assert.equal(log[0].trigger.after,scout)
    assert.equal(a.id,2)
    assert.equal(a.kind,'move')
    Object.assign(units[1],cell(a.x,a.y),{mp:2})
    moves.clear()
    const hit=d.next(v)
    assert.equal(hit.kind,'attack')
    assert.equal(hit.target,10)
    assert.deepEqual(ctx.events.map(t=>t.stage),['exchange','finish'])
  }
})
test('两条保留路线按实际轨迹去重，优先保留胜局与兵力，再给模型独立选择',()=>{
  const leaf=(hash,power,score,out=false,win=false)=>({hash,power,score,out,win})
  const a=leaf('a',10,-5),b=leaf('b',9,0),c=leaf('c',2,6),d=leaf('d',null,null,true)
  const win=leaf('w',null,null,true,true)
  assert.deepEqual(retain([a,b,c,d,{...a}]),[a,c])
  assert.deepEqual(retain([d,a,a]),[a,d])
  assert.deepEqual(retain([a,c,d,win]),[win,a])
  assert.deepEqual(retain([win,win]),[win])
})
test('敌方反应窗口跨回合，记录可达集合与具体选中目标的差距',()=>{
  const f={id:'1',seat:2,round:8,offset:10,contact:{side:1},end:12,
    after:[{k:0,id:9,targets:[2,3]}]}
  const shot=(offset,round,actor,defender,id)=>({offset,round,actor,defender,kind:'attack',from:{id:9},to:{id}})
  const [r]=labelContact([f],[shot(14,8,3,1,1),shot(15,9,0,2,3),shot(17,9,2,0,1),shot(22,10,0,2,7)])
  assert.equal(r.first,true)
  assert.equal(r.exchange,true)
  assert.equal(r.response.pairs,1)
  assert.deepEqual(r.response.shots,[{side:true,attacker:true,pair:true,nearest:false,size:2}])
  const {M,v}=contact()
  v.seat=1
  Object.assign(v.units.at(-1),cell(4,3))
  assert.ok(threats(M,v).some(t=>t.k===0&&t.targets.includes(2)))
  v.units.at(-1).invisible=true
  assert.deepEqual(threats(M,v),[])
})
