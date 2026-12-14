import test from 'node:test'
import assert from 'node:assert/strict'
for(const name of ['campaign','grove','atlas-v2','legacy','units','creatures','abilities','heroes',
  'studies','hero-ai','items','scenarios','expeditions','puzzles','economy','tactics','engine','operations',
  'chronicles','wild','stories','missions','library'])await import('../games/mistvale/'+name+'.js')
const M=globalThis.MV
const grove=M.books.grove
const control={style:'balanced',focus:0,heroMode:'full'}

// Choose only legal first-turn actions in both arms. A direct opening moves
// every field unit towards the lord, or first hostile on a separate plane.

const move=(id,x,y)=>({kind:'move',id,x,y})
const equip=(id,item)=>({kind:'equip',id,item})
const build=type=>({kind:'economy',op:'build',type})
const orchardDefense=[move(2,8,7),equip(2,'cloak'),move(2,9,7),move(3,9,4),equip(3,'prism'),move(6,7,12),move(4,8,11),equip(4,'bell'),move(7,8,10)]
const plans={
  1:[move(2,5,3),equip(2,'cloak'),move(3,5,7),equip(4,'bell'),move(5,7,8),move(4,6,8)],
  2:[move(2,8,4),move(3,6,5),equip(3,'prism'),move(5,5,7),equip(2,'boots'),move(4,9,11),equip(4,'cloak')],
  // Cover the east wedge from the second forest row while the pair secures the west.
  3:[move(7,7,11),equip(2,'cloak'),move(2,5,5),move(3,5,7),move(4,8,11),equip(4,'bell'),move(5,10,10),equip(6,'prism'),move(6,12,7)],
  // Send the stag to the boots on the west bank before the enemy crosses.
  4:[...orchardDefense,move(5,10,8),equip(5,'boots')],
  5:[move(11,7,5),move(12,12,6),equip(12,'prism'),move(13,6,9),equip(13,'cloak'),move(3,7,7),equip(3,'bell'),move(4,8,5),move(5,11,6)],
  6:[move(5,6,10),move(3,11,8),move(4,7,9),equip(3,'cloak'),move(6,10,5),equip(6,'prism')],
  7:[move(3,6,8),equip(7,'boots'),move(2,7,7),equip(2,'cloak'),move(4,9,6),equip(4,'prism'),move(7,7,8)],
  8:[build('market'),move(4,8,12),move(5,11,10),equip(5,'prism'),move(2,10,9),move(8,14,14),equip(8,'bell'),move(8,15,15),move(6,11,16),move(3,8,11)],
  9:[move(2,8,5),equip(2,'prism'),move(4,8,11),equip(4,'cloak'),move(5,7,10),equip(5,'bell')],
  10:[move(2,10,10),equip(2,'cloak'),move(2,11,9),move(3,12,11),equip(3,'bell'),move(12,8,8),equip(12,'prism'),move(12,6,6),move(14,17,5)],
  11:[move(3,15,12),equip(3,'prism'),move(9,17,13),equip(9,'bell'),move(10,18,12),move(2,14,9),move(4,16,9),move(8,18,9),move(7,20,9)],
  12:[move(5,9,7),equip(3,'prism'),move(9,8,13),equip(9,'bell'),move(7,9,15),equip(6,'boots'),move(10,11,11),equip(10,'cloak'),move(4,6,12)]
}
// Without campaign veterans, give the wedge pair a rear archer and
// support the fire crews from the forest edge and the central village.
const fieldPlans={
  3:[...plans[3],move(7,5,8)],
  // Cover the crossing from the east woods while a second rider loads.
  7:[...plans[7],move(6,13,10),move(7,10,11),move(2,7,8)],
  // Protect the road from the quarry to the stone exchange with a cloaked rootcaller.
  8:[...plans[8],move(7,12,14),equip(7,'cloak')],
  11:[...plans[11],move(3,15,10),move(9,17,11)]
}
function direct(i) {
 const s=M.startBook('grove',i-1,1,2026), orders=[]
 for(const u of s.units.filter(u=>!u.side&&u.type!=='leader')){
   const goal=s.units.find(v=>v.side===1&&v.type==='leader'&&u.z===v.z)??s.units.find(v=>v.side&&u.z===v.z)
   const dist=q=>M.distance(q,goal)
   const p=M.moves(s,u.id).sort((a,b)=>dist(a)-dist(b)||a.cost-b.cost)[0]
   if(!p)continue
   const a=move(u.id,p.x,p.y)
   if(!M.act(s,a))throw Error('bad move')
   orders.push(a)
 }
 return orders
}

function play(s,a){
  assert.ok(M.act(s,a),'Illegal order '+JSON.stringify(a))
  assert.ok(M.valid(s),'Bad save after '+JSON.stringify(a))
}
function resolve(s,opening,checkSaves=false){
  for(const action of opening)play(s,action)
  assert.equal(s.round,1)
  assert.equal(s.side,0)
  for(let n=0;n<800&&s.phase==='playing';n++){
    const action=M.ai(s,s.side?undefined:control)
    play(s,action)
    if(checkSaves&&action.kind==='end'&&!s.side){
      s=JSON.parse(JSON.stringify(s))
      assert.ok(M.valid(s))
    }
  }
  assert.notEqual(s.phase,'playing')
  if(s.phase==='won')assert.equal(s.reason,'chronicle')
  return s
}

for(const [i,m] of grove.chapters.entries())test(m.title.en+' — a directed opening beats attacking the court first',t=>{
  const winners=opening=>[2026,2027,2028,2029,2030].filter(seed=>{
    const s=resolve(M.startBook('grove',i,1,seed),opening)
    if(s.phase!=='won')return false
    const r=s.quest
    if(i===0)assert.equal(r.mask,3)
    if(i===1)assert.ok(s.round>=4&&r.trail===4)
    if(i===2)assert.equal(r.mask,3)
    if(i===3)assert.ok(r.honey>=30&&r.growth.filter(v=>v===3).length>=2)
    if(i===4)assert.deepEqual(r,{mask:3,drink:1})
    if(i===5)assert.ok(r.beat===11&&r.heard)
    if(i===6)assert.ok(new Set(r.served).size===3&&r.beds.every(v=>v>0&&v<=2))
    if(i===7)assert.ok(r.cases.every(v=>v>0)&&r.cases.reduce((a,b)=>a+b,0)===6)
    if(i===8||i===9)assert.equal(r.mask,7)
    if(i===10)assert.equal(r.mask,31)
    if(i===11)assert.ok(r.mask===3&&r.song&&r.chorus.toString(2).split('1').length-1===(s.units.some(u=>u.type==='leader'&&u.side)?4:6))
    return true
  }).length
  const rush=winners(direct(i+1)),plan=winners(fieldPlans[i+1]??plans[i+1])
  t.diagnostic('Five matched starts. Direct '+rush+', prepared '+plan)
  assert.ok(plan>=3&&plan>rush)
})

for(const difficulty of [1,2])test('Aelin can complete all twelve chapters with seed 2026 and real veterans, difficulty '+difficulty,t=>{
  let party=[],bag={},rounds=0
  assert.equal(grove.chapters.length,12)
  for(const [i,m] of grove.chapters.entries()){
    const start=M.startBook('grove',i,difficulty,2026,party,bag)
    assert.equal(M.clanOf(start.units[0]),2)
    assert.equal(M.heroInfo(start.units[0]).name.en,'Aelin')
    assert.deepEqual(start.bag,bag)
    const escortIds=start.units.slice(m.spawns.length).map(u=>u.id)
    if(party.length)assert.deepEqual(M.veterans(start,escortIds),party)
    // On standard the returning party keeps the stag in reserve for the
    // orchard and lets the AI assign escorts at the wells and ferry.
    const convoy={4:orchardDefense,5:[],7:[]}
    const opening=difficulty===1&&convoy[i+1]||plans[i+1]
    const s=resolve(start,opening,true)
    assert.equal(s.phase,'won',m.title.en+' '+s.reason)
    const escort=s.units.filter(u=>!u.side&&u.type!=='leader')
      .sort((a,b)=>(b.hero?.level??0)-(a.hero?.level??0)||b.branch-a.branch||b.xp-a.xp).slice(0,2)
    party=M.veterans(s,escort.map(u=>u.id))
    bag=M.carryItems(s)
    rounds+=s.round
  }
  t.diagnostic('Campaign rounds '+rounds)
  assert.ok(party[0].hero.level>1)
})

test('Repeated keys and a score over eleven are recoverable. A false track consumes one search.',()=>{
  const s=M.startBook('grove',5,1,2026)
  const p=M.mapOf(s).landmarks
  const tap=i=>{
    Object.assign(s.units[1],{x:p[i].x,y:p[i].y})
    grove.after(s,move(2,p[i].x,p[i].y),[])
    return s.quest.beat
  }
  assert.equal(tap(2),0)
  Object.assign(s.units[2],{x:p[0].x,y:p[0].y})
  assert.equal(tap(2),5)
  assert.equal(tap(2),5)
  assert.equal(tap(1),8)
  assert.equal(tap(2),0)
  assert.equal(tap(1),3)
  assert.equal(tap(2),8)
  assert.equal(tap(1),11)
  assert.equal(s.quest.heard,0)
  tap(3)
  assert.equal(s.quest.heard,1)
  const r=M.startBook('grove',1,1,2026)
  play(r,move(4,7,10))
  play(r,move(2,8,4))
  assert.equal(r.quest.trail,0)
  assert.equal(r.quest.searched,1)
})

test('Rain erases an ignored trail, while a prism lets a lone rider sound the five-beat stone',()=>{
  const lost=M.startBook('grove',1,1,2026)
  for(let i=0;i<6;i++)play(lost,{kind:'end'})
  assert.equal(lost.reason,'quest')
  const s=M.startBook('grove',5,1,2026,[],{prism:1})
  play(s,equip(3,'prism'))
  play(s,move(3,11,8))
  assert.equal(s.quest.beat,5)
})

test('Reading the first two prints lets a bow exploit the ridge against cavalry',()=>{
  const s=M.startBook('grove',1,1,2026)
  Object.assign(s.units[2],{x:8,y:4})
  Object.assign(s.units[7],{x:8,y:6})
  const shot=()=>M.preview(s,3,8).attacker
  const before=shot()
  s.quest.trail=2
  assert.ok(shot().damage>before.damage)
  assert.ok(shot().tactics.some(t=>t.label.en==='Trail advantage'&&t.percent===35))
  s.units[7].type='ironwall'
  assert.ok(!shot().tactics.some(t=>t.label.en==='Trail advantage'))
})

test('II — the mounted archer can reach the pine edge and counter the rider from cover',()=>{
  const s=M.startBook('grove',1,1,2026)
  assert.equal(s.units[5].type,'briarbow')
  play(s,move(6,9,9))
  play(s,move(2,8,4))
  play(s,{kind:'end'})
  play(s,{kind:'end'})
  assert.equal(M.atLayer(s,0).tiles[9][9],'f')
  const shot=()=>M.preview(s,6,8).attacker
  const before=shot()
  assert.ok(before.tactics.some(t=>t.label.en==='Woodline'&&t.percent===9))
  play(s,move(4,7,10))
  assert.equal(s.quest.trail,2)
  assert.ok(shot().damage>before.damage)
  assert.ok(shot().tactics.some(t=>t.label.en==='Trail advantage'&&t.percent===35))
})

test('IV — a productive orchard covers its nearby bridge, not the whole river',()=>{
  const s=M.startBook('grove',3,1,2026)
  Object.assign(s.units[2],{x:10,y:7})
  Object.assign(s.units[9],{x:12,y:8})
  const shot=()=>M.preview(s,3,10).attacker
  const before=shot()
  s.quest.growth[1]=1
  assert.deepEqual(shot(),before)
  s.quest.growth[0]=1
  assert.ok(shot().tactics.some(t=>t.label.en==='Orchard barrage'&&t.percent===25))
  assert.ok(shot().damage>before.damage)
  s.quest.growth[0]=0
  assert.deepEqual(shot(),before)
})

test('VIII and XI — early trade or a shared firebreak blocks the corresponding rear raid',()=>{
  const open=(i,actions,turns)=>{
    const s=M.startBook('grove',i-1,1,2026)
    for(const action of actions)play(s,action)
    for(let n=0;n<turns*2;n++)play(s,{kind:'end'})
    return s
  }
  const shop=[build('market'),move(2,10,9)]
  const short=open(8,shop,1)
  assert.equal(short.quest.cases[0],0)
  assert.ok(short.units.some(u=>u.side&&u.type==='boltguard'))
  const traded=open(8,[...shop,{kind:'economy',op:'buy',type:'wood'}],1)
  assert.equal(traded.quest.cases[0],1)
  assert.ok(!traded.units.some(u=>u.side&&u.type==='boltguard'))
  const clear=open(11,fieldPlans[11],2)
  assert.equal(clear.quest.mask,14)
  assert.ok(!clear.units.some(u=>u.side&&u.type==='ironwall'))
  assert.ok(open(11,[],2).units.some(u=>u.side&&u.type==='ironwall'))
})

test('VII — a dryad behind the forest picket can also bring the two-rider opening home',()=>{
  const s=M.startBook('grove',6,1,2026)
  for(const action of [...plans[7],move(6,13,10),move(5,11,11),move(7,10,11),move(2,7,8)])play(s,action)
  assert.deepEqual(grove.carriers(s).sort(),[2,7])
  assert.equal(M.atLayer(s,0).tiles[10][13],'f')
  assert.equal(resolve(s,[],true).phase,'won')
})

test('The ferry releases lost households, and forged handoffs cannot create multiple escorts',()=>{
  const s=M.startBook('grove',6,1,2026)
  play(s,move(2,7,8))
  assert.deepEqual(grove.carriers(s),[2])
  const forged=structuredClone(s)
  forged.quest.riders.push(2)
  assert.equal(M.valid(forged),false)
  M.fallen(s,s.units[1],[])
  grove.after(s,{kind:'attack'},[])
  assert.deepEqual(grove.carriers(s),[])
  assert.ok(M.valid(s))
})

test('XII — positions sing only once and losing Arved adds a verse',()=>{
  for(const mourn of [false,true]){
    const s=M.startBook('grove',11,1,2026)
    const p=M.mapOf(s).landmarks[2],ring=M.neighbors(p.x,p.y)
    if(mourn)M.fallen(s,s.units.find(u=>u.side&&u.type==='leader'),[])
    s.units=s.units.filter(u=>!ring.some(h=>M.distance(h,u)===0))
    const [,center,right,left]=s.units
    const sing=i=>{
      Object.assign(right,ring[i])
      Object.assign(left,ring[i+1])
      play(s,{kind:'end'});play(s,{kind:'end'})
    }
    Object.assign(center,{x:p.x,y:p.y})
    s.round=2
    s.quest.mask=3
    sing(0)
    assert.equal(s.quest.chorus,3)
    sing(0)
    assert.equal(s.quest.chorus,3)
    sing(4)
    if(mourn){
      assert.equal(s.phase,'playing')
      assert.ok(M.wildAt(s,ring[3]))
      Object.assign(right,ring[2])
      play(s,{kind:'end'});play(s,{kind:'end'})
      assert.equal(s.quest.chorus,63)
      assert.ok(grove.outro(s))
      const old=structuredClone(s)
      delete old.quest.chorus
      assert.ok(M.valid(old))
    }
    assert.equal(s.phase,'won')
  }
})

test('Killing Arved does not shut the wedges or stop the fire clock',()=>{
  const s=M.startBook('grove',11,1,2026)
  assert.equal(M.supplyArmor(s),0)
  M.fallen(s,s.units.find(u=>u.side&&u.type==='leader'),[])
  M.bookAfter(s,{kind:'attack'},[])
  assert.equal(s.phase,'playing')
  const fire=M.startBook('grove',10,1,2026)
  for(let i=0;i<18;i++)play(fire,{kind:'end'})
  assert.equal(fire.phase,'lost')
  assert.equal(fire.reason,'quest')
})
