import test from 'node:test'
import assert from 'node:assert/strict'
import {tileFields} from '../scripts/mistvale-rl-observe.mjs'
import {S,A} from '../scripts/mistvale-rl-actor.mjs'
import {sets,stateFields,actionFields,network,extend,meter} from '../scripts/mistvale-rl-league-features.mjs'
import {stages,forecast} from '../scripts/mistvale-rl-league-policy.mjs'

const near=(a,b,eps=1e-9)=>assert.ok(Math.abs(a-b)<eps,`${a} is not ${b}`)
const model=(s,a,more={})=>({format:1,s,a,hidden:2,action:3,weights:{W:Array(s*2).fill(.01),R:Array(4).fill(0),
  K:Array(9).fill(.1),F:Array(a*3).fill(.01),V:Array(3).fill(0)},...more})

// A stand-in for the masked engine with the hex distance of the real one. A unit carries its own rank.
const M={
  distance(a,b){
    if((a.z??0)!==(b.z??0))return Infinity
    const q=a.x-b.x,r=a.y-(a.x>>1)-b.y+(b.x>>1)
    return Math.max(Math.abs(q),Math.abs(r),Math.abs(q+r))
  },
  neighbors(x,y,z=0){
    const row=y+(x&1)
    return [{x,y:y-1,z},{x:x+1,y:row-1,z},{x:x+1,y:row,z},{x,y:y+1,z},{x:x-1,y:row,z},{x:x-1,y:row-1,z}]
  },
  // Every cell costs one step, but for the walls, the fords and the dearer ground of a view.
  terrainInfo(v,x,y){
    const k=x+','+y
    if(v.walls?.has(k))return {cost:Infinity,defense:0}
    return v.fords?.has(k)?{cost:v.fords.get(k),defense:10,transit:true}:{cost:v.costs?.get(k)??1,defense:30}
  },
  stats:u=>u.rank,
  explored:()=>true,
  mapOf:()=>({}),
  inReach:(v,a,b,reach)=>M.distance(a,b)<=reach,
  // The defender answers when one of its weapons reaches.
  forecast:(v,a,b,weapon)=>({weapon,defender:b.rank.attacks.some(k=>k.reach>=M.distance(a,b))?{}:null}),
  exchangeOdds:(a,b,f)=>({dealt:f.weapon.damage,kill:+(f.weapon.damage>=b.hp),taken:f.defender?4:0,loss:0}),
  evasion:()=>30,
  economy:{quote:(s,a)=>a.op==='buy'?{gold:-6*a.amount,cost:{[a.type]:-a.amount}}:
    a.op==='build'?{cost:{gold:50,wood:4}}:null},
  ecoStock:()=>({wood:10,stone:2}),
  twilightUnit:(v,{type})=>({type,rank:{cost:20,hp:40,mp:5,reach:1,attacks:[{strikes:2,damage:6,reach:1}]}})
}
const sword={strikes:2,damage:5,reach:1},pike={strikes:1,damage:9,reach:1}
const rank=(attacks,reach=1,mp=4)=>({hp:40,mp,reach,attacks})
function scene({at=[1,1],previous,walls=[],dark=[],fords=[],costs=[],wild=[],mp=4,hero}={}){
  const w=8,h=6,at_=(x,y)=>y*w+x
  const tiles=Array.from({length:w*h},()=>{
    const row=new Array(tileFields.length).fill(0)
    row[tileFields.indexOf('plain')]=1
    row[tileFields.indexOf('defense')]=.5
    return row
  })
  // A village nobody holds, a hill with better cover and the keep of an enemy leader.
  tiles[at_(2,2)][tileFields.indexOf('village')]=1
  tiles[at_(2,1)][tileFields.indexOf('defense')]=.75
  tiles[at_(6,3)][tileFields.indexOf('leaderSpawn')]=-1/3
  // Columns the seat has not explored.
  for(const x of dark)for(let y=0;y<h;y++){
    tiles[at_(x,y)].fill(0)
    tiles[at_(x,y)][tileFields.indexOf('unknown')]=1
  }
  for(const [x,y] of wild)tiles[at_(x,y)][tileFields.indexOf('wild')]=1
  const units=[
    {id:1,side:0,hp:30,x:at[0],y:at[1],z:0,type:'infantry',rank:rank([sword,pike],1,mp)},
    {id:2,side:0,hp:60,x:0,y:0,z:0,type:'leader',rank:rank([sword])},
    {id:9,side:1,hp:8,x:4,y:1,z:0,type:'archer',rank:rank([sword])},
    {id:10,side:1,hp:60,x:6,y:3,z:0,type:'leader',rank:rank([sword])},
    {id:11,side:2,hp:0,x:3,y:1,z:0,type:'infantry',rank:rank([sword])}
  ]
  if(hero)units.push({id:3,side:0,hp:50,x:hero[0],y:hero[1],z:0,type:'cavalry',hero:{id:'sira'},rank:rank([sword])})
  const v={units,fog:false,gold:[100],eco:{},config:{race:1},round:3,walls:new Set(walls),fords:new Map(fords),
    costs:new Map(costs),wild:wild.length?{}:undefined}
  const turn={last:new Map(),prev:previous}
  return {M,v,o:{width:w,height:h,tiles},turn}
}
function run(options,all=options,setup={}){
  const {v,o,turn}=scene(setup)
  const input={state:new Array(S).fill(0),features:options.map(()=>new Array(A).fill(0)),bias:options.map(()=>0)}
  assert.equal(extend('plus',M,v,o,turn,all,options,input,{}),input)
  const state=Object.fromEntries(stateFields.map((k,i)=>[k,input.state[S+i]]))
  const rows=input.features.map(f=>Object.fromEntries(actionFields.map((k,i)=>[k,f[A+i]])))
  return {input,state,rows}
}
const move=(x,y)=>({kind:'move',id:1,x,y,z:0})

test('a feature set names the widths of its inputs, and a sealed file keeps the sealed loader',()=>{
  assert.deepEqual(sets.base,{S,A})
  assert.deepEqual(sets.plus,{S:S+stateFields.length,A:A+actionFields.length})
  assert.equal(new Set(stateFields).size,stateFields.length)
  assert.equal(new Set(actionFields).size,actionFields.length)
  const sealed=network(model(S,A))
  assert.deepEqual([sealed.S,sealed.A,sealed.H,sealed.D,sealed.features],[S,A,2,3,'base'])
  const wide=network(model(sets.plus.S,sets.plus.A,{features:'plus'}))
  assert.deepEqual([wide.S,wide.A,wide.features],[sets.plus.S,sets.plus.A,'plus'])
  assert.equal(wide.W.length,sets.plus.S*2)
  assert.equal(wide.F.length,sets.plus.A*3)
  // The widths must be those of the named set, and the set must be known.
  assert.throws(()=>network(model(S,A,{features:'plus'})),/RL schema/)
  assert.throws(()=>network(model(sets.plus.S,sets.plus.A)),/RL schema/)
  assert.throws(()=>network(model(S,A,{features:'other'})),/Unknown feature set/)
  const broken=model(sets.plus.S,sets.plus.A,{features:'plus'})
  broken.weights.F.pop()
  assert.throws(()=>network(broken),/RL weights F/)
})

test('the sealed inputs are returned as they are',()=>{
  const input={state:[1,2],features:[[3],[4]],bias:[0,0]}
  assert.equal(extend('base',null,null,null,null,null,null,input),input)
  assert.deepEqual(input,{state:[1,2],features:[[3],[4]],bias:[0,0]})
  assert.throws(()=>extend('other',null,null,null,null,null,null,input),/Unknown feature set/)
})

test('a destination is described among the destinations of its unit',()=>{
  const cells=[move(2,1),move(3,1),move(1,2),move(2,2)]
  const all=[{kind:'end'},...cells]
  Object.assign(meter,{ms:0,duels:0,failed:0})
  const {input,state,rows}=run(all)
  assert.equal(input.state.length,sets.plus.S)
  for(const f of input.features)assert.equal(f.length,sets.plus.A)
  assert.ok([...input.state,...input.features.flat()].every(Number.isFinite))
  const [end,hill,strike,back,village]=rows
  // The end of the turn has no unit and no exchange.
  assert.deepEqual(Object.values(end).filter(Boolean),[])
  // (3,1) is two steps away, next to the archer: the only destination that opens an exchange.
  assert.deepEqual([strike.stepShare,strike.fullStep,strike.foeBest,strike.foeRank,strike.exchange,strike.scoreBest,
    strike.scoreRank],[1,1,1,0,1,1,0])
  near(strike.foeGain,2/5)
  near(strike.reach,1/4)
  // The pike kills the archer of 8 hit points: dealt 9, a certain kill, 4 taken in return.
  near(strike.dealt,9/40);near(strike.kill,1);near(strike.taken,4/40);near(strike.loss,0)
  assert.equal(strike.free,0)
  // Graded as the base tactic grades it: 9 + 36 - 1.1 * 4 + 0.1 * 30, and no other foe near.
  near(strike.score,(9+36-4.4+3)/60)
  near(strike.scoreGain,strike.score)
  assert.equal(strike.pressure,0)
  // The other destinations open nothing. (1,2) keeps the distance of three, the farthest of the four.
  for(const row of [hill,back,village])assert.deepEqual([row.exchange,row.score,row.scoreBest],[0,0,0])
  assert.deepEqual([back.foeGain,back.foeRank,back.foeBest,back.fullStep],[0,1,0,0])
  near(hill.foeGain,1/5);near(hill.foeRank,1/3);near(hill.stepShare,1/2)
  // Cover against the ground the unit stands on, and the village that can be taken.
  near(hill.cover,.25);near(back.cover,0)
  assert.deepEqual([village.captures,village.villageBest,hill.captures,hill.villageBest],[1,1,0,0])
  // Towards the enemy keep and away from the own leader.
  assert.equal(strike.keepBest,1)
  assert.ok(strike.homeGain<0&&strike.keepGain>0&&strike.leaderGain>0)
  // On open ground the cheapest route is the straight line: two of the unit's four movement points gained
  // towards the archer and towards the leader in its keep, one towards the village.
  for(const k of ['Foe','Leader','Keep']){
    near(strike['route'+k+'Gain'],2/4)
    assert.deepEqual([strike['route'+k+'Best'],strike['route'+k+'Rank'],back['route'+k+'Gain']],[1,0,0])
  }
  assert.deepEqual([back.routeFoeRank,back.routeFoeBest,strike.routeVillageGain,strike.routeVillageBest],[1,0,0,0])
  near(village.routeVillageGain,1/4)
  assert.equal(village.routeVillageBest,1)
  // The unit: it moves, cannot strike from where it stands, can after a move, and holds the best exchange.
  for(const row of [hill,strike,back,village]){
    assert.deepEqual([row.unit,row.unitAttacks,row.unitStrikes,row.unitFirst,row.unitRank,row.unitBestRank],
      [1,0,1,1,0,1])
    near(row.unitFoe,3/10);near(row.unitCells,4/60);near(row.unitBest,strike.score)
  }
  // The state: nothing was commanded yet, one unit can move and could strike.
  assert.equal(state.first,1)
  assert.equal(Object.entries(state).filter(([k,x])=>k.startsWith('after_')&&x).length,0)
  near(state.legal_move,Math.log1p(4)/7);near(state.legal_end,Math.log1p(1)/7);assert.equal(state.legal_attack,0)
  near(state.movers,1/12);near(state.unmoved,1/12);near(state.strikers,1/6);assert.equal(state.attackers,0)
  near(state.bestExchange,strike.score)
  assert.deepEqual([state.moved,state.followAttack,state.followMove],[0,0,0])
  // Two weapons from one cell: two forecasts, none failed.
  assert.deepEqual([meter.duels,meter.failed],[2,0])
  assert.ok(meter.ms>=0)
})

test('an attack carries its own forecast and its place among the attacks of the unit',()=>{
  const hits=[{kind:'attack',id:1,target:9,attack:0},{kind:'attack',id:1,target:9,attack:1}]
  const previous={kind:'move',id:1,x:3,y:1,z:0}
  const all=[{kind:'end'},...hits,move(2,1)]
  const {state,rows}=run(all,all,{at:[3,1],previous})
  const [end,sword,pike,retreat]=rows
  // The pike kills, the sword does not: 9 + 36 against 5, both with the bonus for striking from where it stands.
  assert.deepEqual([pike.exchange,pike.scoreBest,pike.scoreRank,sword.exchange,sword.scoreBest,sword.scoreRank],
    [1,1,0,1,0,1])
  near(pike.score,(9+36-4.4+3+5)/60);near(sword.score,(5-4.4+3+5)/60)
  near(pike.kill,1);near(sword.kill,0)
  assert.equal(pike.scoreGain,0)
  // The unit acted in the previous command, and that command was a move.
  for(const row of [sword,pike,retreat])assert.deepEqual([row.sameActor,row.unitAttacks],[1,1])
  assert.deepEqual([retreat.sameKind,pike.sameKind,end.sameActor,end.sameKind],[1,0,0,0])
  assert.deepEqual([state.first,state.after_move,state.after_attack,state.followAttack,state.followMove],[0,1,0,1,1])
  near(state.attackers,1/6)
  // Stepping back gives up the exchange it already has.
  assert.equal(retreat.exchange,0)
})

test('a route goes around what the unit cannot cross and stays on explored ground',()=>{
  // Two cells next to the archer are walls: the straight line still says that (2,1) and (2,2) are equally near.
  const options=[{kind:'end'},move(2,1),move(1,2),move(2,2)]
  const blocked=run(options,options,{walls:['3,0','3,1']}).rows
  const [,hill,back,village]=blocked
  assert.deepEqual([hill.foeBest,village.foeBest],[1,1])
  // By the cheapest route the unit is four steps away, as are (2,1) and (1,2). Only (2,2) is one step nearer.
  assert.deepEqual([hill.routeFoeBest,back.routeFoeBest,village.routeFoeBest],[0,0,1])
  near(village.routeFoeGain,1/4)
  assert.deepEqual([hill.routeFoeGain,back.routeFoeGain,village.routeFoeRank],[0,0,0])
  near(hill.routeFoeRank,1/2);near(back.routeFoeRank,1/2)
  // A column the seat has not explored closes the way to the leader and its keep. The archer is still reached.
  const fogged=run(options,options,{dark:[5]}).rows
  for(const row of fogged.slice(1)){
    assert.deepEqual([row.routeLeaderGain,row.routeLeaderRank,row.routeLeaderBest,row.routeKeepGain,row.routeKeepBest],
      [0,0,0,0,0])
    assert.ok(row.leaderGain!==undefined&&row.keepRank!==undefined)
  }
  near(fogged[1].routeFoeGain,1/4)
  // The fields of a seat are kept between its decisions and follow a change of the goals.
  const {v,o,turn}=scene(),memo={}
  const input=()=>({state:new Array(S).fill(0),features:options.map(()=>new Array(A).fill(0)),bias:options.map(()=>0)})
  const first=input(),second=input(),third=input()
  extend('plus',M,v,o,turn,options,options,first,memo)
  const kept=memo.routes
  extend('plus',M,v,o,turn,options,options,second,memo)
  assert.equal(memo.routes,kept)
  assert.deepEqual(second,first)
  v.units.find(u=>u.id===9).hp=0
  extend('plus',M,v,o,turn,options,options,third,memo)
  const at=actionFields.indexOf('routeFoeGain')
  // With the archer gone the nearest foe is the leader, five steps away: (2,1) gains one of them.
  near(first.features[1][A+at],1/4);near(third.features[1][A+at],1/4)
  assert.notDeepEqual(third.features[2],first.features[2])
})

test('a crossing must fit one turn, and a kept cost is read again when it can have changed',()=>{
  const options=[{kind:'end'},move(2,1),move(1,2),move(2,2)]
  const river=cost=>[0,1,2,3,4,5].map(y=>['3,'+y,cost])
  // A river one cell wide between the unit and the archer. Wading costs two, the far bank one: three of the
  // four movement points, so the crossing fits. Both cells on the bank are one step nearer than the unit.
  const [,bank,back,village]=run(options,options,{fords:river(2)}).rows
  near(bank.routeFoeGain,1/4);near(village.routeFoeGain,1/4);assert.equal(back.routeFoeGain,0)
  assert.deepEqual([bank.routeFoeBest,village.routeFoeBest,back.routeFoeBest],[1,1,0])
  // Wading for four leaves nothing for the far bank. No destination has a route, and the columns stay empty.
  // The village on the near bank keeps its route.
  for(const row of run(options,options,{fords:river(4)}).rows.slice(1)){
    assert.deepEqual([row.routeFoeGain,row.routeFoeRank,row.routeFoeBest,row.routeLeaderBest,row.routeKeepBest],
      [0,0,0,0,0])
    assert.ok(row.foeGain!==0||row.foeRank!==0)
  }
  assert.equal(run(options,options,{fords:river(4)}).rows[3].routeVillageBest,1)
  // Two cells of water in a row: the first fits, both do not.
  const wide=[...river(2),...[0,1,2,3,4,5].map(y=>['2,'+y,2])]
  const far=[{kind:'end'},{kind:'move',id:1,x:1,y:2,z:0}]
  assert.equal(run(far,far,{fords:wide}).rows[1].routeFoeBest,0)
  // A wild unit holds the only gap of a wall. A unit cannot rest on its cell: with one movement point it never
  // gets past, with four it does.
  const wall=[0,2,3,4,5].map(y=>'3,'+y)
  assert.equal(run(options,options,{walls:wall,wild:[[3,1]],mp:1}).rows[1].routeFoeBest,0)
  assert.equal(run(options,options,{walls:wall,mp:1}).rows[1].routeFoeBest,1)
  assert.equal(run(options,options,{walls:wall,wild:[[3,1]],mp:4}).rows[1].routeFoeBest,1)
  // Woods on the straight way cost three, so the unit is four steps from the archer by the way around them, and
  // (2,1) behind the woods is two steps from it.
  const {v,o,turn}=scene({costs:[['2,1',3],['2,2',3]],hero:[0,3]}),memo={}
  const at=actionFields.indexOf('routeFoeGain')
  const gain=(view=v,now=turn)=>{
    const input={state:new Array(S).fill(0),features:options.map(()=>new Array(A).fill(0)),bias:options.map(()=>0)}
    extend('plus',M,view,o,now,options,options,input,memo)
    return input.features[1][A+at]
  }
  const field=()=>[...memo.routes.ways.values()].map(x=>x.fields.get('Foe')?.dist)
  near(gain(),2/4)
  const kept=field()
  // A new turn reads the kept costs again. Nothing changed, so the fields stay.
  near(gain(v,{last:new Map()}),2/4)
  assert.deepEqual(field().map((x,i)=>x===kept[i]),kept.map(()=>true))
  // The hero walks up and opens the woods: the unit is now three steps away, and the fields are made again.
  v.costs.clear()
  v.units.find(u=>u.id===3).x=1
  near(gain(),1/4)
  assert.ok(field().every((x,i)=>x!==kept[i]))
  // A cost that changes between two turns is found without any other sign.
  v.costs.set('2,1',3).set('2,2',3)
  near(gain(v,{last:new Map()}),2/4)
})

test('a foe that the seat cannot see is left out',()=>{
  const {v,o,turn}=scene()
  const hidden={...M,explored:(view,p)=>p.id!==9}
  v.fog=true
  const options=[{kind:'end'},move(3,1)]
  const input={state:new Array(S).fill(0),features:options.map(()=>new Array(A).fill(0)),bias:[0,0]}
  extend('plus',hidden,v,o,turn,options,options,input,{})
  const row=Object.fromEntries(actionFields.map((k,i)=>[k,input.features[1][A+i]]))
  assert.deepEqual([row.exchange,row.reach,row.unitStrikes],[0,0,0])
  // The leader at (6,3) is still seen: the cell is described by its distance to that one.
  assert.ok(row.foeGain>0)
})

test('town commands carry their price and what they leave, recruits their unit',()=>{
  const options=[{kind:'end'},{kind:'economy',op:'buy',type:'wood',amount:3},{kind:'economy',op:'build',type:'mill'},
    {kind:'economy',op:'sell',type:'gem',amount:1},{kind:'recruit',type:'archer',x:0,y:1,z:0}]
  const {rows}=run(options,options,{previous:{kind:'economy',op:'buy',type:'wood',amount:1}})
  const [,buy,build,unknown,recruit]=rows
  near(buy.goldChange,-18/200);near(buy.goldLeft,82/200);near(buy.goodsChange,3/20)
  near(buy.stock,10/40);near(buy.price,6/10);assert.equal(buy.slack,0)
  assert.deepEqual([buy.sameKind,buy.sameOp,buy.sameType,build.sameKind,build.sameOp,build.sameType],[1,1,1,1,0,0])
  near(build.goldChange,-50/200);near(build.goodsChange,-4/20);near(build.slack,6/40);assert.equal(build.stock,0)
  // A command the town does not quote keeps empty columns.
  assert.deepEqual([unknown.goldChange,unknown.stock,unknown.price],[0,0,0])
  near(recruit.recruitCost,20/100);near(recruit.recruitHp,40/80);near(recruit.recruitMp,5/10)
  near(recruit.recruitReach,1/5);near(recruit.recruitPower,12/60)
  assert.equal(recruit.unit,0)
})

test('the stages tell where a forecast leaves the command of the controller',()=>{
  const options=[{kind:'end'},{kind:'move',id:1,x:1},{kind:'move',id:1,x:2},{kind:'move',id:2,x:1},
    {kind:'attack',id:1,target:9}]
  const logp=[-3,-1,-2,-.5,-4]
  // The most likely command is a move of another unit, and another cell of the right unit is ahead.
  assert.deepEqual(stages(options,logp,2),{kind:true,unit:false,within:false,top3:true})
  assert.deepEqual(stages(options,logp,1),{kind:true,unit:false,within:true,top3:true})
  assert.deepEqual(stages(options,logp,3),{kind:true,unit:true,within:true,top3:true})
  // A command without a unit has no unit stage. Three commands are ahead of the end of the turn.
  assert.deepEqual(stages(options,logp,0),{kind:false,unit:null,within:true,top3:false})
  assert.deepEqual(stages(options,logp,4),{kind:false,unit:true,within:true,top3:false})
  // The first of two equal commands counts as the most likely, as in forecast().
  assert.deepEqual(stages(options,[0,0,0,0,0],0),{kind:true,unit:null,within:true,top3:true})
  assert.deepEqual(stages(options,[0,0,0,0,0],2),{kind:false,unit:true,within:false,top3:true})
})

test('a wide network reads the wide inputs with the arithmetic of the actor',()=>{
  const wide=network(model(sets.plus.S,sets.plus.A,{features:'plus'}))
  const options=[{kind:'end'},move(2,1),move(3,1)]
  const {input}=run(options)
  const y=forecast(wide,input,undefined)
  assert.equal(y.logp.length,3)
  near(y.logp.reduce((sum,x)=>sum+Math.exp(x),0),1)
  // The sealed widths do not fit a wide network.
  const sealed={state:input.state.slice(0,S),features:input.features.map(f=>f.slice(0,A)),bias:input.bias}
  assert.throws(()=>forecast(wide,sealed,undefined),/RL projection shape/)
})
