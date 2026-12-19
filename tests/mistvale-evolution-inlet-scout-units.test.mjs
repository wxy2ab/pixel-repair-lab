import assert from 'node:assert/strict'
import test from 'node:test'
import {detached,apply,simulate,survey} from '../scripts/mistvale-evolution-inlet-scout-quote.mjs'
import {controller,force,features,choose,names} from '../scripts/mistvale-evolution-inlet-scout-live.mjs'
import {compile,queue,learn,decisions,promote,planFor,summary} from '../scripts/mistvale-evolution-inlet-scout-learn.mjs'

const eq=assert.deepEqual
const shot={kind:'attack',id:1,target:2,attack:0}
const move={kind:'move',id:1,x:1,y:0,z:0}
const script=(...steps)=>()=>()=>({next:()=>steps.shift()})
const unit=(id,x,side=0,type='bow')=>({id,x,y:0,side,type,hp:10,mp:3})
function board(round=4,sides=2){
  return {config:{sides,size:2,richness:3,mode:'city',victory:'leaders'},eco:{funds:50},round,
    phase:'playing',side:0,units:[unit(1,0),unit(2,3,1,'leader')],gold:[10],commands:[{points:3}]}
}
const M={
  mapOf:()=>({w:4,h:1,tiles:['k...']}),distance:(a,b)=>Math.abs(a.x-b.x),
  stats:()=>({hp:10,mp:3,reach:2,attacks:[{damage:6,strikes:1,reach:2}]}),
  terrainInfo:()=>({defense:12}),preview:()=>true,forecast:()=>({attacker:{chance:100,damage:6,strikes:1}}),
  exchangeOdds:(a,b)=>({kill:+(b.hp<=6),loss:0,dealt:Math.min(6,b.hp),taken:0}),
  moves:()=>[{...move,cost:2,path:[move]}],wildAt:()=>false,defensePreview:()=>null,
  v11Orders:{funds:s=>s.eco.funds},routes:()=>new Map(),explored:()=>true,
  ecoAct:(s,a)=>{s.eco.funds-=a.type==='elixir'?5:12;return true},
  itemAction:(s,u,a)=>{if(a.item==='skyhorn')u.acted=false;else u.mp=3;return true}
}
test('detachment excludes protected random fields without invoking their accessors',()=>{
  const live=board()
  for(const obj of [live,live.config,live.eco])for(const key of ['rng','seed'])
    Object.defineProperty(obj,key,{enumerable:true,get:()=>assert.fail('private read')})
  const s=detached(live)
  for(const obj of [s,s.config,s.eco])for(const k of ['rng','seed'])eq(k in obj,false)
  s.units[0].hp=0;s.config.sides=4;s.eco.funds=0
  eq([live.units[0].hp,live.config.sides,live.eco.funds],[10,2,50])
})
test('a hidden intermediate tile blocks movement before any loot or fort query',()=>{
  const live=board(),before=structuredClone(live)
  const guarded={...M,moves:()=>[{...move,cost:1,path:[{x:2,y:0},move]}],
    wildAt:()=>assert.fail('hidden loot'),defensePreview:()=>assert.fail('hidden fort')}
  eq(apply(guarded,live,move,{safe:p=>p.x!==2}),false)
  eq(apply(M,live,{kind:'economy',op:'build'}),false)
  eq(apply({...M,defensePreview:()=>({failed:true})},live,move,{safe:()=>true}),false)
  eq(live,before)
  eq(apply(M,live,move,{safe:()=>true}),true)
  eq([live.units[0].x,live.units[0].mp,live.eco.funds],[1,1,50])
})
test('a quote prices each refill, stops at two shots and caps repeat damage at remaining HP',()=>{
  const live=board(),prior=structuredClone(live)
  const craft=type=>({kind:'economy',op:'craft',type}),use=item=>({kind:'use',item,id:1})
  const q=simulate(M,live,script(move,craft('elixir'),use('elixir'),shot,craft('skyhorn'),use('skyhorn'),shot,craft('extra')))
  eq([q.stalled,q.orders,q.launch,q.cash,q.firstCost,q.cost,q.refills],[false,7,1,50,5,17,1])
  eq(q.shots.map(s=>[s.id,s.distance,s.fraction,s.defense]),[[1,2,.6,12],[1,2,.6,12]])
  eq(q.repeat,{kill:1,loss:0,fraction:1})
  eq(live,prior)
})
test('an exhausted shooter cannot fire twice without activation and illegal orders keep sunk costs',()=>{
  const s=board()
  const once=simulate(M,s,script(move,shot,shot))
  eq([once.stalled,once.orders,once.shots.length,once.repeat],[true,2,1,null])
  const blocked=simulate(M,s,script({kind:'economy',op:'craft',type:'elixir'},{...move,x:3},shot))
  eq([blocked.stalled,blocked.orders,blocked.firstCost,blocked.cost,force(blocked)],[true,1,null,5,0])
})
test('two distinct shooters contribute conditional damage, while a change of target earns no focus bonus',()=>{
  const a={id:1,target:2,fraction:.4,loss:.25,counter:0,kill:0}
  const b={...a,id:3,fraction:.8,loss:0}
  const q={cash:100,cost:25,shots:[a,b]}
  assert.ok(Math.abs(force(q)-(.4+.75*.8-.7*.25-.12*.25))<1e-9)
  assert.ok(Math.abs(force({...q,shots:[a,{...b,target:4}]})-(.4-.7*.25-.12*.25))<1e-9)
  eq(force({...q,shots:[]}),-.4)
})
// No ready attackers. The quote engine may inspect only the public context.
function view(round=4,n=2,shown=false){
  const s=board(round,n)
  s.fog=!shown
  s.units=[unit(10,0,0,'leader'),{...unit(11,1,0,'armor'),acted:true}]
  if(shown)s.units.push(unit(20,3,1,'leader'))
  return s
}
const watch={...M,v4Visible:s=>s,formation:u=>u.type,economy:{has:()=>false},
  v7Context:s=>{
    const [chief,guard,foe]=s.units
    return {chief,line:[chief,guard],foes:foe?[foe]:[],threats:[],range:new Map(),
      ranked:[{side:1,lord:foe,goal:foe??{x:3,y:0}}]}
  }}
test('a fogged objective gives no target quotes and a new observation uses only the appropriate candidates',()=>{
  const hidden=survey({...watch,moves:()=>assert.fail('no scouting moves')},view())
  eq([hidden.allFog,hidden.visible,hidden.quotes,hidden.cover,hidden.fort],[true,false,{},1,true])
  for(const round of [4,5]){
    const s=view(round,3,true),before=structuredClone(s),t=survey(watch,s)
    eq([t.visible,t.foes,t.exposure,t.gap],[true,1,1,.33333])
    eq(Object.keys(t.quotes),round===4?['v0','v1','v2']:['v3','v4','v5'])
    eq(s,before)
  }
  assert.throws(()=>survey(watch,view(6)),/round/)
})
const opening=survey(watch,view()),late=survey(watch,view(5)),context={opening,late,v:null}
const weight=x=>features(2,null,opening).map((_,j)=>j===0?x:0)
test('the controller waits on a duel, observes fresh funds, then commits only once',()=>{
  const log=[],base=s=>({next:()=>s.round})
  const start=controller({expert:'seeded'})(watch,{notify(){}},base,t=>log.push(t))
  eq(start(view(3)).next(),3)
  eq(start(view(4)).next(),4)
  const next=view(5)
  next.eco.funds=77
  start(next);start(view(6))
  eq(log.map(t=>[t.round,t.k,t.s.funds]),[[4,'wait',50],[5,'v3',77]])
  eq(log[0].v,log[1].v)
})
test('an early deployment forecloses a late switch, and restricted towns skip the policy',()=>{
  const log=[],base=s=>({next:()=>s.round}),start=controller({expert:'seeded'})(watch,{},base,t=>log.push(t))
  start(view(4,3));start(view(5,3))
  eq(log.map(t=>t.k),['marksman'])
  const limited=view()
  limited.config.townLimits={actions:1}
  eq(controller({expert:'seeded'})({}, {},base,()=>assert.fail('unexpected selection'))(limited).next(),4)
})
test('a better late forecast cannot revise the early choice or bypass missing observations',()=>{
  const w={pair:weight(1),v5:weight(2)}
  eq(decisions(w,2,context),{first:'pair',deferred:'v5',selected:'pair'})
  eq(decisions(w,2,{...context,late:null}),{first:'pair',deferred:'base',selected:'pair'})
  eq(decisions(w,2,{...context,opening:null}),{first:'wait',deferred:'v5',selected:'v5'})
  assert.throws(()=>choose({},2,null,late,4),/round/)
})
const terminal=(win,actions=10)=>({win,actions,rounds:6,losses:4})
function row(i,good,n=3){
  const arms=Object.fromEntries(names.map(k=>[k,{y:terminal(good.includes(k))}]))
  return {...context,n,i,arms,b:terminal(false),deferred:'v3',seeded:'pair',fixed:'pair',
    learned:'v0',selected:'v0',first:'v0',live:'v0',rank:names,order:names,adaptive:names}
}
test('early learning uses the frozen deferred result, not a hindsight winner among late arms',()=>{
  const r=row(0,['v0','v5'])
  const a=learn([r]),b=learn([{...r,deferred:'v5'}])
  assert.ok(a.v0[0]>0)
  eq(b.v0[0],0)
  eq(a.v5,b.v5)
  eq(Object.keys(learn([{...r,opening:null,late:null}])),[])
})
test('conditional ordering discounts cases already solved and isolates outcomes by parent win',()=>{
  const data=Array.from({length:6},(_,i)=>row(i,i<4?['marksman','pair']:['v4']))
  const index=compile(data)
  const order=queue(index,3,{...context,get arms(){assert.fail('future result')}} ,false)
  eq(order.slice(0,2),['marksman','v4'])
  eq(new Set(order),new Set(names))
  eq(queue(index,3,context,true),queue([],3,context,true))
  eq(queue(index,3,context,false),order)
})
test('search prices clipped branch length and charges only through the first improvement',()=>{
  const r=row(1,['v0'])
  r.arms.marksman.y.actions=500
  const index=compile([r])
  eq(index[0].cost[names.indexOf('marksman')],3)
  r.rank=['v0',...names.filter(k=>k!=='v0')]
  const data=summary([r])
  eq([data.rank.first,data.rank.actions,data.rank.actions4],[1,10,10])
  eq([data.reference.two,data.reference.four,data.reference.actions,data.reference.actions4],[0,1,510,530])
})
test('switching policy and search needs improvement across distinct maps of the same size',()=>{
  const success=i=>({...row(i,['v0']),rank:['v0','v1']})
  const a=success(1),b=success(2)
  eq(promote([a,a],3),{expert:'seeded',rankFirst:false,delta:2})
  eq(promote([a,{...b,n:2}],3),{expert:'seeded',rankFirst:false,delta:1})
  eq(promote([a,b],3),{expert:'learned',rankFirst:true,delta:2})
  const policy={expert:'learned',weights:{v0:weight(2)}},index=compile([a,b])
  const plan=rankFirst=>planFor({policy,index,rankFirst},3,context,false)
  eq(plan(false).adaptive.slice(0,2),['marksman','pair'])
  eq(plan(true).adaptive,plan(true).rank)
  eq([plan(true).rank[0],plan(true).selected,plan(false).selected],['v0','v0','v0'])
})
