import test from 'node:test'
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {boardFields,seatFields} from '../scripts/mistvale-rl-league-ledger.mjs'
import {inputs,inputNames,nobodyNames,reader} from '../scripts/mistvale-rl-league-chances.mjs'
import {choose} from '../scripts/mistvale-rl-league-choice.mjs'
import {guess} from '../scripts/mistvale-rl-league-guess.mjs'

// The engine of the archive is on the training machine only.
const archive=new URL('../training/mistvale/evolution/inlet-selfplay-bank/page-0.json',import.meta.url)
const skip=existsSync(archive)?false:'the handoff archive is not here'

test('the seat plays every opening first and gives its best ones more dice',()=>{
  const worth={a:.3,b:.5,c:.4,twin:.5,x:.6,y:.1},games={twin:'b'},calls=[]
  const play=(o,d)=>{
    calls.push(o+d)
    return {chance:worth[o]-(o==='b'&&d===2?.3:0),hash:(games[o]??o)+d}
  }
  const {options,finalists,picks}=choose({archived:['a','b','c','twin'],extra:['x','y'],usual:'c',dice:[2,1],keep:2,
    bonus:.05},play)
  assert.deepEqual(options,['a','b','c','twin','x','y'])
  // `twin` has led to the games of `b`, so the usual opening gets its place.
  assert.deepEqual(finalists,{archived:['b','c'],wide:['x','b']})
  // The last dice spoke against `b`.
  assert.deepEqual(picks,{archived:'c',wide:'x'})
  assert.deepEqual(calls,['a0','b0','c0','twin0','a1','b1','c1','twin1','b2','c2','x0','y0','x1','y1','x2'])
  assert.throws(()=>choose({archived:['a'],extra:[],usual:'b',dice:[1,0],keep:1,bonus:0},play),/Invalid menu/)
})

// A board with two living seats out of three.
function record(power=[50,100,0]){
  const board=Object.fromEntries(boardFields.map(k=>[k,0]))
  Object.assign(board,{round:4,left:36,limit:40,players:3,living:2,size:3,richness:1})
  return [...boardFields.map(k=>board[k]),...power.flatMap((p,i)=>
    seatFields.map(k=>k==='alive'?+(p>0):k==='power'?p:k==='race'?i:0))]
}
test('the network gives every living seat a chance, and the rest to nobody',()=>{
  const zero=n=>Array(n).fill(0),one=n=>Array(n).fill(1)
  const u=zero(inputNames.length)
  u[inputNames.indexOf('share/power')]=1
  const n=nobodyNames.length,file={board:boardFields,seat:seatFields,names:inputNames,nobody:nobodyNames,
    mean:zero(u.length),sd:one(u.length),cm:zero(n),cs:one(n),members:[{u,c:zero(n),d:0}]}
  const total=Math.exp(1/3)+Math.exp(2/3)+1
  const near=(a,b)=>a.forEach((x,i)=>assert.ok(Math.abs(x-b[i])<1e-12,a+' '+b))
  near(reader(file)(record()),[Math.exp(1/3)/total,Math.exp(2/3)/total,0,1/total])
  // An input that never changed in the training rows says nothing.
  near(reader({...file,sd:zero(u.length)})(record()),[1/3,1/3,0,1/3])
  assert.equal(inputs(record()).seats[2],null)
  assert.throws(()=>reader({...file,names:inputNames.slice(1)}),/other inputs/)
  assert.throws(()=>reader({...file,seat:seatFields.slice(1)}),/another board record/)
  assert.throws(()=>reader(file)(record().slice(1)),/Invalid board record/)
})

// A stand-in for the engine on a line of 20 cells. `fog` lists the cells that the seat has seen.
const M={
  mapOf:s=>s.map,
  explored:(s,p)=>s.fog.includes(p.x),
  distance:(a,b)=>Math.abs(a.x-b.x),
  canStand:(s,p)=>p.x>=0&&p.x<20&&p.y===0,
  stats:u=>({hp:u.hero?30:20,mp:4}),
  villageKey:p=>p.x+','+p.y,
  wildUnits:s=>s.wild.flatMap((g,wild)=>g.hp>0?[{x:s.map.guards[wild],y:0,wild}]:[]),
  heroOffers:()=>[{id:'ada',type:'mage'},{id:'bo',type:'rider'}],
  twilightType:()=>false,
  revealFog:s=>{s.fog=[...new Set([...s.fog,...s.units.filter(u=>u.side===0).map(u=>u.x)])].sort((a,b)=>a-b)}
}
const spots=(...xs)=>xs.map(x=>({x,y:0}))
const map={layers:[{w:20,h:1}],guards:[3,16],loot:spots(4,17),treasure:{x:12,y:0},
  spawns:[{side:0,type:'leader',x:0,y:0},{side:1,type:'leader',x:18,y:0}],
  economy:{plots:spots(6,13),villages:spots(5,15),sources:spots(7,14)}}
const soldier=(id,side,x,type='spear',o={})=>({id,side,x,y:0,type,hp:20,mp:4,...o})
// A turn of seat 1. Side 1 is the rival on seat 0, who holds everything at the far end.
const point=(units,{gold=20,goods=5,owner=1,fallen=false,out=null}={})=>({
  s:{seat:1,ffaId:7,round:6,map,units,nextId:99,fog:[0,1,2,3,4,5,6,7,8],gold:[50,gold],
    commands:[{points:1},{points:gold}],
    wild:[{phase:'asleep',hp:9,aggressors:[1,8]},fallen?{phase:'fallen',hp:0}:{phase:'asleep',hp:9}],
    villages:{'5,0':0,...owner>0?{'15,0':owner}:{}},taken:[0,...fallen?[1]:[]],opened:fallen,
    eco:{owners:[0,owner],sites:[{side:0},owner>0?{side:owner,kind:'mill'}:null],
      forts:{'2,0':{side:0},'0:19,0':{side:1}},caches:[{x:2,y:0,n:1},{x:11,y:0,n:gold}],
      stocks:[{wood:1},{wood:goods}],capitals:[1,goods]}},
  outAt:[out,null],configs:[{race:0},{race:3}],vaults:[{fog:[18],hired:[]},{fog:[]}]})
const own=[soldier(1,0,1,'leader'),soldier(2,0,2)]
const start=point([])
const rehearsed=point([soldier(1,0,1,'leader'),soldier(11,1,18,'leader'),soldier(12,1,6),soldier(13,1,14,'archer'),
  soldier(14,1,8,'pike',{effects:['slow']})],{gold:33,goods:8,fallen:true})
const see=truth=>guess(M,{truth,last:[rehearsed,rehearsed],now:rehearsed,start,seat:1})
const army=(s,side)=>s.units.filter(u=>u.side===side).map(u=>[u.type,u.x]).sort((a,b)=>a[1]-b[1])

test('a guessed board keeps what the seat sees and takes the rest from the rehearsal',()=>{
  const truth=point([...own,soldier(8,1,7),soldier(9,1,15,'tank')],{gold:99,goods:77}),before=structuredClone(truth)
  const {s,vaults}=see(truth)
  assert.deepEqual(truth,before)
  assert.deepEqual(army(s,0),army(truth.s,0))
  // The spear in view stands for the rehearsed one. The pike would be in view at 8, so it waits behind the edge.
  assert.deepEqual(army(s,1),[['spear',7],['pike',9],['archer',14],['leader',18]])
  assert.equal(new Set(s.units.map(u=>u.id)).size,s.units.length)
  assert.deepEqual(s.units.find(u=>u.type==='pike').effects,undefined)
  assert.deepEqual([s.gold,s.eco.stocks,s.eco.capitals],[[50,33],[{wood:1},{wood:8}],[1,8]])
  assert.deepEqual([s.wild[0].phase,s.wild[1].phase,s.opened,s.taken],['asleep','fallen',true,[0,1]])
  assert.deepEqual(s.wild[0].aggressors,[1,8])
  assert.deepEqual(s.eco.caches,[{x:2,y:0,n:1},{x:11,y:0,n:33}])
  assert.deepEqual(vaults[0].fog,[7,9,14,18])
})

test('a guessed board does not depend on what is hidden',()=>{
  const shown=[...own,soldier(8,1,7)]
  const one=see(point(shown,{gold:99,goods:77}))
  const hidden=[soldier(9,1,15,'tank'),soldier(10,1,17,'leader')]
  const two=see(point([...shown,...hidden],{gold:1,goods:2,owner:-1,fallen:true}))
  assert.deepEqual(one,two)
  // What is in view does make a difference, and so does a rival that has left the game.
  assert.notDeepEqual(see(point([...own,soldier(8,1,6)])).s.units,one.s.units)
  const gone=see(point(own,{out:4}))
  assert.deepEqual([army(gone.s,1),gone.s.villages,gone.s.eco.owners],[[],{'5,0':0},[0,-1]])
})

test('what belongs to the seat stays its own, also where it has never been',()=>{
  const truth=point([...own,soldier(8,1,7)])
  truth.s.eco.owners=[0,0]
  truth.s.eco.sites=[{side:0},{side:0,kind:'mill'}]
  const {eco}=see(truth).s
  assert.deepEqual([eco.owners,eco.sites],[[0,0],[{side:0},{side:0,kind:'mill'}]])
  // The rival took both of them in the rehearsal. The seat only knows that they are no longer its own.
  truth.s.eco.owners=[0,-1]
  truth.s.eco.sites=[{side:0},null]
  const lost=see(truth).s.eco
  assert.deepEqual([lost.owners,lost.sites],[[0,1],[{side:0},{side:1,kind:'mill'}]])
})

test('a hero in service that nobody has seen is one of the hidden units',()=>{
  const ada=o=>soldier(9,1,15,'mage',{hero:{id:'ada',level:3},...o})
  const {s,vaults}=see(point([...own,soldier(8,1,7),ada()])),found=s.units.filter(u=>u.hero)
  assert.deepEqual(found.map(u=>[u.hero.id,u.hero.level,u.type,u.side,u.hp,s.fog.includes(u.x)]),
    [['ada',1,'mage',1,30,false]])
  assert.deepEqual([army(s,1).length,vaults[0].hired],[4,['ada']])
  // In view it stays as it is, and no second one appears.
  const seen=see(point([...own,ada({x:7})])).s.units.filter(u=>u.hero)
  assert.deepEqual(seen,[ada({x:7})])
})

test('a leader that the seat would have to see has fallen',()=>{
  // Without fog. The rival fights on with two soldiers, while its leader is still alive in the rehearsal.
  const open=victory=>{
    const p=point([...own,soldier(8,1,7),soldier(9,1,15,'tank')])
    p.s.map={...map,rules:{victory}}
    p.s.fog=null
    for(const v of p.vaults)v.fog=null
    return p
  }
  const truth=open('eliminate')
  assert.deepEqual(army(see(truth).s,1),army(truth.s,1))
  // Where a side is out as soon as its leader falls, there is no such board.
  assert.throws(()=>see(open('leaders')),/No place for a leader out of sight/)
})

test('thinking leaves the real game as it was',{skip},async()=>{
  const {runtime}=await import('../scripts/mistvale-evolution-inlet-ladder-arena-game.mjs')
  const {mapAt}=await import('../scripts/mistvale-rl-arena.mjs')
  const {session}=await import('../scripts/mistvale-rl-league-player-worker.mjs')
  const rt=runtime(),t=session(rt,mapAt(37),0)
  try{
    const game=()=>t.real(t.shoal,3,{whole:true}).hash,before=game()
    const one=t.think('plan/levy',5,{look:3,marks:[1,3]}),two=t.think('plan/levy',5,{look:3,marks:[1,3]})
    assert.deepEqual([one.hash,one.at,one.boards.map(b=>b[0])],[two.hash,4,[1,3]])
    // Nothing is left to chance before the first fights. Then other dice lead to another game.
    assert.notEqual(t.think('base',6,{look:12}).hash,t.think('base',5,{look:12}).hash)
    t.descend(5)?.imagined([7,8,9])
    assert.equal(game(),before)
  }finally{
    t.close()
    rt.close()
  }
})
