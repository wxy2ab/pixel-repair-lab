import assert from 'node:assert/strict'
import test from 'node:test'
import {strike,window,runTactic} from '../scripts/mistvale-evolution-inlet-scout-burst.mjs'
import {features,select,rank,summary} from '../scripts/mistvale-evolution-inlet-scout-adaptive.mjs'
import {team,hunt,options} from '../scripts/mistvale-evolution-inlet-scout-hunt.mjs'
import {opponents,wing,variants} from '../scripts/mistvale-evolution-inlet-scout-flank.mjs'

const eq=assert.deepEqual
const unit=(id,x,side=0,type='bow')=>({id,x,y:0,side,type,hp:10,mp:2})
function board(actions=0){
  return {side:0,round:5,phase:'playing',config:{sides:2,victory:'leaders',mode:'city',fog:'off',
    townLimits:{actions}},commands:[{used:true}],bag:{},eco:{used:0,cash:30},
    units:[unit(1,0,0,'leader'),unit(2,1),unit(3,3,1,'leader')]}
}
const allowed=s=>!s.config.townLimits.actions||s.eco.used<s.config.townLimits.actions
const distance=(a,b)=>Math.abs(a.x-b.x)
const stats=u=>{
  const reach=u.reach??2
  return {mp:2,hp:10,reach,mobility:{},attacks:[{reach,strikes:1,damage:6}]}
}
const M={
  stats,distance,v4Visible:s=>s,explored:()=>true,routes:()=>new Map(),
  v7Context:s=>{
    const foes=s.units.filter(u=>u.side)
    return {s,chief:s.units.find(u=>!u.side&&u.type==='leader'),
      line:s.units.filter(u=>!u.side&&u.type!=='leader'),foes,
      ranked:foes.map(lord=>({side:lord.side,goal:lord,lord})),
      range:new Map(s.units.map(u=>[u,stats(u)]))}
  },
  v11Orders:{
    funds:s=>s.eco.cash,lesson:()=>null,build:()=>null,
    craft:(s,type)=>type==='skyhorn'&&allowed(s)&&s.eco.cash>=12?{kind:'economy',op:'craft',type}:null,
    item:(u,item,kind='use')=>({kind,item,id:u.id}),move:(u,p)=>({kind:'move',id:u.id,x:p.x,y:p.y,z:0})
  },
  usable:(s,u,k)=>s.bag[k]>0&&(k==='skyhorn'?u.acted:u.mp===0),
  ecoAct(s,a){
    assert.ok(allowed(s),'town quota was already spent')
    eq(a.type,'skyhorn')
    s.eco.used++;s.eco.cash-=12;s.bag.skyhorn=1
    return true
  },
  itemAction(s,u,a){
    assert.ok(s.bag[a.item]>0)
    s.bag[a.item]--
    if(a.item==='skyhorn')u.acted=false
    else u.mp=stats(u).mp
    return true
  },
  inReach:(s,a,b,reach)=>distance(a,b)<=reach,preview:()=>true,moves:()=>[],
  mapOf:()=>({w:12,h:1,tiles:['k...........']}),wildAt:()=>false,defensePreview:()=>null,
  terrainInfo:()=>({defense:30}),forecast:()=>({attacker:{chance:100,damage:6,strikes:1}}),
  exchangeOdds:(a,b)=>({kill:+(b.hp<=6),loss:0,taken:0,dealt:Math.min(6,b.hp)})
}
const end={kind:'end'}
function drive(build,P=M){
  const orders=[],records=[],native=[]
  const base=s=>{native.push(s.round);return {next:()=>end}}
  const start=build(P,{notify:t=>orders.push(t)},base,t=>records.push(t))
  return {start,orders,records,native}
}
test('a limited town permits one purchase before or after firing, while spent slots leave only inventory',()=>{
  const s=board(1),before=structuredClone(s),{volley,pursuit}=window(M,s).choices
  eq(s,before)
  for(const {q} of [volley,pursuit]){
    eq([q.shots.length,q.orders,q.cost,q.repeat.kill],[2,4,12,1])
    eq(q.stalled,false)
  }
  eq([volley.q.firstCost,pursuit.q.firstCost],[0,12])
  s.eco.used=1
  const blocked=window(M,s)
  for(const {q} of Object.values(blocked.choices))eq([q.shots.length,q.cost,q.repeat],[1,0,null])
  s.bag.skyhorn=1
  eq(window(M,s).choices.volley.q.shots.length,2)
  eq([s.bag.skyhorn,s.eco.used,s.eco.cash],[1,1,30])
})
test('a refill can unlock pursuit without inventing a stationary volley or exploring past the budget',()=>{
  const s=board(1)
  s.eco.used=1
  s.units[1].mp=0
  s.units[2].x=5
  const P={...M,moves:(_s,id)=>id===2?[{x:3,y:0,cost:2,path:[{x:2,y:0},{x:3,y:0}]}]:[]}
  eq(window(P,s),undefined)
  s.bag.elixir=1
  const w=window(P,s)
  eq(Object.keys(w.choices),['pursuit'])
  const {q}=w.choices.pursuit
  eq([q.refills,q.launch,q.shots[0].distance,q.orders],[1,2,2,3])
  eq([s.units[1].x,s.units[1].mp,s.bag.elixir],[1,0,1])
  s.units[2].x=10
  eq(window(P,s),undefined)
})
test('a sortie stops after two actual shots and hands the remainder to one native driver',()=>{
  const s=board(1)
  s.eco.used=1
  s.units.push(unit(4,2),unit(5,1))
  const {start,native,orders}=drive(strike('volley',3)),turn=start(s)
  for(const id of [2,4]){
    eq(turn.next(),{kind:'attack',id,target:3,attack:0})
    s.units.find(t=>t.id===id).acted=true
  }
  assert.equal(turn.next(),end)
  assert.equal(turn.next(),end)
  eq([native,orders.map(t=>[t.why,t.shots])],[[5],[['strike',1],['strike',2]]])
})
test('only the first valid contact is consumed even if the live decision is to abstain',()=>{
  const {start,records,native}=drive(runTactic(()=> 'base'))
  const s=board()
  for(const round of [2,3,4,36,37])assert.equal(start({...s,round}).next(),end)
  eq(native,[2,3,4,36,37])
  eq(records.map(t=>[t.k,t.w.round,t.w.target]),[['base',3,3]])
  for(const patch of [{round:37},{phase:'ended'},{side:1},{units:s.units.slice(0,2)}])
    eq(window(M,{...s,...patch}),undefined)
  assert.throws(()=>drive(runTactic(()=> 'other')).start(s),/Unavailable/)
})
test('live gain and cost-sensitive search use separate heads on the same public contact',()=>{
  const s=board(1),c=s.config,w=window(M,s)
  const p=features(c,w,'pursuit'),v=features(c,w,'volley')
  eq([p[8],p[14],p[16],p[29],v[29]],[.25,1,.4,1,0])
  const weight=(index,x)=>p.map((_,j)=>j===index?x:0)
  const model={live:weight(29,1),search:[[weight(29,1),weight(29,0)],[weight(29,1),weight(29,9)]]}
  eq(select(model,c,w),'pursuit')
  eq(rank(model,c,w,false),['pursuit','volley'])
  eq(rank(model,c,w,true),['volley','pursuit'])
  eq(rank(model,c,null,true),[])
  s.eco.used=1
  eq(select({},c,window(M,s)),'base')
})
test('adaptive accounting distinguishes abandoned wins, rescues, cheaper wins and no opportunity',()=>{
  const lose={win:false,rounds:10,losses:4,hash:'a',actions:50}
  const win={...lose,win:true,hash:'b',actions:40},better={...win,rounds:9,hash:'c',actions:38}
  const rows=[
    {i:1,b:lose,chosen:'pursuit',tests:[{k:'pursuit',y:win},{k:'volley',y:lose}]},
    {i:1,b:win,chosen:'volley',tests:[{k:'pursuit',y:better},{k:'volley',y:lose}]},
    {i:2,b:lose,chosen:'base',tests:[]}
  ]
  eq(summary(rows),{maps:2,seats:3,opportunities:2,attempts:4,base:1,live:1,won:1,lost:1,
    changes:2,saved:1,improved:1,first:2,fixed:0,actions:178})
})
test('column ranking changes with role and excludes exhausted, embarked and guarding units',()=>{
  const s=board()
  s.units[1].reach=3
  s.units.push({...unit(4,2),reach:1},...['guard','acted','transport','z'].map((k,i)=>({...unit(i+5,2),[k]:1})))
  const c=M.v7Context(s),ids=role=>team(M,c,s.units[2],role).map(t=>t.id)
  eq(ids('bow'),[2,4])
  eq(ids('fast'),[4,2])
})
const hunter=options.find(t=>t.lead===null&&t.rank===0&&!t.horn)
test('a confirmed commander removal redirects the remaining force during the same turn',()=>{
  const s=board()
  s.eco.cash=0
  s.units.push(unit(4,2),unit(5,4,2,'leader'))
  const {start,orders}=drive(hunt(hunter)),turn=start(s)
  eq(turn.next(),{kind:'attack',id:2,target:3,attack:0})
  s.units[1].acted=true
  s.units=s.units.filter(u=>u.id!==3)
  eq(turn.next(),{kind:'attack',id:4,target:5,attack:0})
  eq(orders.map(t=>[t.focus,t.team]),[[1,[2,4]],[2,[4]]])
})
test('a hunter rebuilds its column on a fresh turn and skips limited towns and late turns',()=>{
  const s=board(),{start,orders,native}=drive(hunt(hunter))
  s.eco.cash=0
  eq(start(s).next().id,2)
  s.round++;s.units[1]=unit(6,1)
  eq(start(s).next().id,6)
  eq(orders.map(t=>t.team),[[2],[6]])
  assert.equal(start({...s,round:14}).next(),end)
  assert.equal(start(board(1)).next(),end)
  eq(native,[14,5])
})
test('flanking ranks visible commanders first and locks the selected army despite reordering',()=>{
  const s=board()
  s.eco.cash=0
  s.units.push(unit(7,2,2,'leader'))
  const [a,b]=M.v7Context(s).ranked,castle={side:3,goal:{x:10,y:0}}
  eq(opponents({ranked:[castle,a,{side:4},b]}),[a,b,castle])
  const spec=variants.find(t=>t.arm==='v3'&&t.rank===1&&!t.guard)
  const {start,orders}=drive(wing(spec))
  eq(start(s).next().target,7)
  s.round++;s.units.reverse()
  eq(start(s).next().target,7)
  eq(orders.map(t=>[t.opponent,t.variant]),[[2,spec.name],[2,spec.name]])
  eq(M.v7Context(s).ranked.map(t=>t.side),[2,1])
  assert.equal(drive(wing(spec)).start(board()).next(),end)
  assert.throws(()=>wing({...spec,rank:3}),/rank/)
})
