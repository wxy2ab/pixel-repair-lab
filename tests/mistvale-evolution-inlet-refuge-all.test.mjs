import test from 'node:test'
import assert from 'node:assert/strict'
import {context,risk,next,player as defend} from '../scripts/mistvale-evolution-inlet-refuge-policy.mjs'
import {choose,player as push} from '../scripts/mistvale-evolution-inlet-refuge-counter.mjs'
import {styles,offense,defense,vector,score,select,controller} from '../scripts/mistvale-evolution-inlet-refuge-all-live.mjs'
import {fit,queue,summary} from '../scripts/mistvale-evolution-inlet-refuge-all-learn.mjs'

const eq=assert.deepEqual
const unit=(id,type,x,side=0,mp=1)=>({id,type,x,y:0,side,mp,hp:20})
const chief=unit(1,'leader',0,0,3),bow=unit(2,'bow',2),goal=unit(9,'leader',12,1)
const config={victory:'leaders',sides:2,mode:'city',size:3,richness:2}
const view=(round,units=[chief,bow])=>({config,phase:'playing',round,side:0,units,
  commands:[{points:3}],gold:[30,0],bag:{}})
const distance=(a,b)=>Math.abs(a.x-b.x)
const stats=u=>{
  const ranged=u.type==='bow',reach=ranged?2:1
  return {hp:30,mp:4,reach,heal:u.type==='mend'?5:0,cost:u.type==='armor'?19:10,
    attacks:[{reach,damage:ranged?8:15,strikes:ranged?2:1}]}
}
function frame(s){
  const line=s.units.filter(u=>!u.side&&u.type!=='leader')
  return {s,chief:s.units.find(u=>!u.side&&u.type==='leader'),line,
    ranked:[{side:1,goal,lord:s.units.find(t=>t.id===goal.id)}],
    foes:s.units.filter(u=>u.side),threats:[],range:new Map(s.units.map(u=>[u,stats(u)]))}
}
const path=x=>({x,y:0,cost:1,path:[{x,y:0}]})
const M={v4Visible:s=>Object.defineProperties({},{
    ...Object.getOwnPropertyDescriptors(s),units:{value:s.units.filter(t=>!t.hidden),enumerable:true}
  }),v7Context:frame,
  mapOf:()=>({spawns:[chief,goal],tiles:['k............'],w:13,h:1}),distance,stats,
  formation:u=>u.type,canScreen:(q,t,u)=>distance(q,u)+1===distance(q,t),
  sight:()=>true,explored:()=>true,routes:()=>new Map(),moves:()=>[],
  evasion:(_s,u)=>u.x===3?60:0,recruitCells:()=>[],recruitTypes:()=>[],
  economy:{has:()=>false},v11Orders:{funds:s=>s.gold[0]}}
const end={kind:'end'},base=()=>({next:()=>end})
const ignore={notify:()=>{}}

test('shelter operates only on open leader boards on turns 5 through 10 and ignores hidden units',()=>{
  const v=view(5,[chief,bow,goal,unit(3,'bow',6,1),{...unit(4,'bow',5,1),hidden:true}])
  const b=context(M,v)
  eq(b.threats.map(t=>t.u.id),[3])
  eq(b.allies,[bow])
  eq(context(M,{...v,round:10}).lord,chief)
  for(const change of [{round:4},{round:11},{phase:'done'},{side:1},{units:[goal]},
    {config:{...config,victory:'eliminate'}},{config:{...config,townLimits:{actions:1}}}]){
    eq(context(M,{...v,...change}),undefined)
  }
  assert.throws(()=>defend('unknown'))
})

test('fort defense, screening, adjacent recovery and evasive terrain affect danger and cover',()=>{
  const b=context(M,view(6,[chief,unit(4,'bow',6,1)])),bare=risk(M,b,chief)
  const open=risk(M,{...b,f:{...b.f,tiles:['.............']}},chief)
  assert.ok(bare.fort&&bare.danger<open.danger&&bare.cover>open.cover)
  const shield=risk(M,b,chief,[unit(2,'armor',1)])
  assert.ok(shield.guards===1&&shield.cover>bare.cover&&shield.cone<bare.cone)
  const heal=risk(M,b,chief,[unit(3,'mend',1)])
  eq([heal.heal,heal.guards],[true,0])
  eq(risk(M,b,{x:3,y:0}).evade,45)
  const fog={...M,explored:(_s,p)=>p.x!==1,sight:(_s,_a,_b,tiles)=>{eq(tiles[0][1],'.');return true}}
  const unseen=context(fog,{...b.s,fog:true})
  eq(unseen.f.tiles[0][1],'m')
  eq(risk(fog,unseen,chief).cone,bare.cone)
})

test('a relocation spends one opportunity and rejects uncharted steps, even with a known destination',()=>{
  const origin=view(5,[chief])
  const engine={...M,moves:()=>[{...path(3),cost:3,path:[1,2,3].map(x=>({x,y:0}))}]}
  const state={escorts:0,sales:0}
  eq(next(engine,origin,'travel',state).action,{kind:'move',id:1,x:3,y:0,z:0})
  eq(next(engine,origin,'travel',state),undefined)
  const fog={...engine,explored:(_s,p)=>p.x!==2}
  eq(next(fog,{...origin,fog:true},'travel',{escorts:0,sales:0}),undefined)
  eq(next(engine,origin,'keep',{escorts:0,sales:0}),undefined)
})

test('the keep pays for the cheapest wall before the base turn, reprices after a sale and stops buying',()=>{
  const events=[],payments=[],v=view(5,[chief])
  const engine={...M,recruitCells:()=>[{x:1,y:0}],recruitTypes:()=>['armor','line','bow'],
    twilightUnit:(_s,u)=>u,v11Orders:{pay(s,a,cost,reserve){
      payments.push([s.gold[0],a.type,cost.gold,reserve])
      return s.gold[0]<55?{kind:'economy',op:'sell'}:a
    }}}
  const start=defend('keep')(engine,{notify:e=>events.push(e.stage)},()=>{events.push('base');return base()})
  const turn=start(v),rich={...v,gold:[55,0]}
  eq(turn.next(),{kind:'economy',op:'sell'})
  eq(turn.next(rich),{kind:'recruit',type:'line',x:1,y:0,z:0})
  eq(turn.next(rich),end)
  eq(events,['refuge','refuge','base'])
  eq(payments,[[30,'line',10,45],[55,'line',10,45]])
  const bounded=start(v)
  for(let j=0;j<6;j++)eq(bounded.next().kind,'economy')
  eq(bounded.next(),end)
})

test('formation choice prices resupply, excludes unavailable units and changes with assault style',()=>{
  const u=unit(3,'line',11),spare=unit(4,'line',1)
  const line=[chief,bow,u,spare,...[{acted:true},{guard:true},{transport:1},{z:1},{hp:0}]
    .map((patch,j)=>({...unit(10+j,'bow',11),...patch}))]
  const c={line,range:new Map([bow,u,spare].map(q=>[q,stats(q)]))}
  eq(choose(M,c,goal,'marksman').map(t=>[t.id,t.loads]),[[2,2],[3,0]])
  eq(choose(M,c,goal,'pair').map(t=>t.id),[3,2,4])
  eq(choose(M,c,goal,'repeat').map(t=>t.id),[3,2])
  assert.throws(()=>push('unknown'))
})

test('round four stages the column, then buys and uses a refill as separate public orders',()=>{
  const events=[],engine={...M,moves:()=>[path(3)],usable:(s,_u,k)=>!!s.bag[k],
    v11Orders:{...M.v11Orders,craft:(_s,item)=>({kind:'craft',item}),
      item:(u,item,kind)=>({kind,item,id:u.id})}}
  const start=push('marksman')(engine,{notify:e=>events.push(e)},base)
  eq(start(view(3)).next(),end)
  const opening=start(view(4))
  eq(opening.next(),{kind:'move',id:2,x:3,y:0,z:0})
  eq(opening.next(),end)
  const s=view(5,[chief,{...bow,mp:0}]),turn=start(s)
  eq(turn.next(),{kind:'craft',item:'elixir'})
  eq(turn.next({...s,bag:{elixir:1}}),{kind:'use',item:'elixir',id:2})
  eq(events.map(t=>[t.why,t.loads]),[['deploy',0],['refill',0],['refill',1]])
  eq(start(view(7)).next(),end)
  eq(start({...s,config:{...config,townLimits:{actions:2}}}).next(),end)
})

test('the public strategy vector ignores secret data and uses no parent result or search head',()=>{
  const s=view(4),v=vector(M,s)
  eq(v.length,31)
  assert.ok(v.every(t=>Number.isFinite(t)&&Math.abs(t)<=2))
  eq(vector(M,{...s,units:[...s.units,{...goal,hidden:true}],gold:[30,900],
    config:{...config,seed:124},get result(){throw Error('future')}}),v)
  assert.notDeepEqual(vector(M,view(4,[chief,bow,goal])),v)
  for(const t of [view(5),view(4,[bow]),{...s,config:{...config,townLimits:{actions:1}}},
    {...s,config:{...config,victory:'eliminate'}}])eq(vector(M,t),null)
  eq(select({pair:{live:[.03]}},[1]),'base')
  eq(select({pair:{live:[.2],get hunt(){throw Error('search label')}}},[1]),'pair')
  eq(select({pair:{live:[.2]}},null),'base')
  assert.throws(()=>score([1],v))
  assert.throws(()=>score([NaN],[1]))
})

test('the round-four defensive choice persists and only acts on a later board',()=>{
  const engine={...M,moves:()=>[path(3)]},events=[]
  const live=vector(M,view(4)).map((_,j)=>j?0:1)
  const start=controller({travel:{live}})(engine,{notify:t=>events.push(t)},base)
  eq(start(view(4)).next(),end)
  eq(start(view(5,[chief])).next(),{kind:'move',id:1,x:3,y:0,z:0})
  eq(events.map(t=>[t.why,t.round]),[['travel',5]])
})

const win={win:true,hash:'won',actions:90,rounds:10,losses:5}
const loss={...win,win:false,hash:'lost'},better={...win,hash:'better',losses:4}
const row=(i,b,changes,live='base',order=styles)=>({i,n:3,v:[1],b,live,order,
  arms:Object.fromEntries(styles.map(k=>[k,{y:changes[k]??b}]))})
test('the six fitted heads keep distinct arm labels and normalize training by number of seats',()=>{
  eq(styles,[...offense,...defense])
  eq(fit([]),{})
  for(const style of styles){
    const r=row(1,loss,{[style]:win})
    const model=fit([r])
    eq(select(model,[1]),style)
    eq(queue(model,[1],loss)[0],style)
    eq(model[style].hunt[1],null)
    eq(fit([r,{...r,v:null}]),model)
    eq(fit([{...r,n:2},{...r,n:2}]),fit(Array(4).fill({...r,n:4})))
  }
})

test('search changes ordering by parent outcome and predicted cost without altering live selection',()=>{
  const model={
    pair:{live:[.1],hunt:[[[1],[3]],[[1],[.1]]]},
    keep:{live:[.2],hunt:[[[.8],[1]],[[.8],[3]]]}
  }
  eq(queue(model,[1],loss).slice(0,2),['keep','pair'])
  eq(queue(model,[1],win).slice(0,2),['pair','keep'])
  eq(queue(model,null,loss),styles)
  eq(select(model,[1]),'keep')
})

test('a seat saved by both assault and defense counts once; live losses remain in the denominator',()=>{
  const rows=[row(1,loss,{pair:win,keep:win},'keep'),row(1,win,{pair:loss},'pair'),
    row(2,win,{escort:better},'base',['keep','escort',...offense,'travel'])]
  const t=summary(rows)
  eq([t.maps,t.seats,t.base.wins],[2,3,2])
  eq(t.live,{wins:2,saved:1,lost:1,improved:0,changed:2})
  eq(t.search,{primary:1,fixedFirst:1,two:2,offense:1,defense:1,rescue:1,refine:1})
  eq(t.escort.improved,1)
})
