import test from 'node:test'
import assert from 'node:assert/strict'

for(const name of ['campaign','sky','atlas-v2','legacy','units','creatures','abilities','heroes','studies','hero-ai','items','scenarios','expeditions','puzzles','economy','tactics','engine','operations','chronicles','wild','missions','stories','library'])await import('../games/mistvale/'+name+'.js')
const M=globalThis.MV;

const orders={style:'balanced',focus:0,heroMode:'full'}
const open=(i,d=1,seed=2026,party=[],bag={})=>M.startBook('sky',i-1,d,seed,party,bag)
const chapters=M.books.sky.chapters

// Every field company advances as close as possible to the enemy commander.
// In the upper realm the first airborne foe is its target instead.
function advance(s){
 for(const u of s.units.filter(u=>!u.side&&u.type!=='leader')){
  const target=s.units.find(v=>v.side&&v.type==='leader'&&v.z===u.z)??s.units.find(v=>v.side&&v.z===u.z)
  if(!target)continue
  const b=M.moves(s,u.id).sort((a,b)=>M.distance(a,target)-M.distance(b,target)||a.cost-b.cost)[0]
  if(b)play(s,{kind:'move',id:u.id,x:b.x,y:b.y})
 }
}

const m=(id,x,y)=>({kind:'move',id,x,y}),e=(id,item)=>({kind:'equip',id,item})
const plans={
1:[m(2,12,8),e(4,'prism'),m(3,4,8),e(3,'cloak'),m(2,12,6),m(3,4,6)],
2:[m(3,7,8),e(3,'cloak'),m(5,6,10),e(5,'bell'),m(6,8,7),e(4,'prism')],
3:[m(4,6,9),m(3,13,10),e(3,'prism'),m(2,11,10),e(2,'cloak'),m(5,9,10),m(3,13,8)],
4:[m(2,22,6),e(5,'cloak'),m(2,20,5),m(3,22,12),e(3,'boots'),m(4,21,8),e(4,'bell'),m(8,19,11),e(8,'prism'),m(3,20,13),m(6,17,10),{kind:'attack',id:6,target:12,attack:0}],
// Take the west basket first. The eastern Sunwing skips Wind dew to engage the guard beside its basket.
5:[m(4,12,10),e(4,'prism'),m(3,7,10),e(3,'bell'),m(2,11,8),m(12,6,10),e(12,'cloak'),m(12,6,6),m(13,15,5)],
6:[m(2,5,9),e(2,'boots'),m(2,6,10),m(4,7,6),e(4,'prism'),m(5,7,11),e(3,'cloak'),m(6,9,6),{kind:'attack',id:6,target:15,attack:0}],
7:[m(6,9,5),m(8,9,15),m(5,15,15),m(4,11,6),e(4,'bell'),m(2,13,5),m(3,12,12),e(3,'prism'),m(9,13,14)],
// Distract the western hunter with a cloaked Sunwing. Escort the east flier with a Wind Guard.
8:[m(3,7,10),e(6,'cloak'),m(6,7,6),m(4,4,5),m(5,13,9),e(5,'prism'),m(5,14,8),m(7,14,9)],
9:[m(2,10,9),m(3,15,10)],
10:[m(4,8,7),e(15,'cloak'),m(5,6,11),e(14,'boots'),m(6,10,9),e(6,'prism'),m(2,13,8)],
// The western courier needs concealment. Protect the eastern post by
// closing on the mage with the grove blade under the Stormcaller's cover.
11:[m(7,9,7),m(4,25,10),m(9,23,8),m(2,12,7),e(2,'cloak'),m(2,8,10),m(5,14,6),m(3,21,8),e(3,'prism'),m(3,22,10),m(9,24,11)],
12:[m(2,12,13),e(19,'cloak'),m(3,11,12),e(3,'prism'),m(4,9,13),e(4,'bell'),m(20,15,13),e(19,'boots')]
}

function play(s,a){
  assert.ok(M.act(s,a),'Rejected '+JSON.stringify(a))
  assert.ok(M.valid(s),'Bad save after '+JSON.stringify(a))
}

function resolve(s,restore=false){
  for(let n=0;n<800&&s.phase==='playing';n++){
    const a=M.ai(s,s.side?undefined:orders)
    play(s,a)
    if(restore&&a.kind==='end'&&!s.side){
      s=JSON.parse(JSON.stringify(s))
      assert.ok(M.valid(s))
    }
  }
  assert.notEqual(s.phase,'playing')
  if(s.phase==='won')assert.equal(s.reason,'chronicle')
  return s
}

for(const [i,map] of chapters.entries())test(map.title.en+' — compare first deployments under identical policies',t=>{
  const wins=planned=>[2026,2027,2028,2029,2030].filter(seed=>{
    const s=open(i+1,1,seed)
    if(planned)for(const action of plans[i+1])play(s,action)
    else advance(s)
    assert.equal(s.side,0)
    assert.equal(s.round,1)
    resolve(s)
    if(s.phase!=='won')return false
    const q=s.quest
    if([0,4,7,11].includes(i))assert.equal(q.mask,3)
    if(i===1)assert.equal(q.step,4)
    if(i===2)assert.equal(q.step,5)
    if(i===3)assert.ok(q.miles[0]>=24)
    if(i===5)assert.ok(q.flame===3&&q.carrier)
    if(i===6)assert.ok(q.charge.filter(v=>v===5).length>=2)
    if(i===8)assert.ok(q.angle===0&&q.legs===3&&q.stalls<3)
    if(i===9)assert.ok(q.beacon&&[3,5,6,7].includes(q.landed)&&M.landmarkDone(s,0))
    if(i===10)assert.deepEqual(q.sent,[4,4])
    if(i===11)assert.deepEqual(q.beats,[4,4])
    return true
  }).length
  const direct=wins(false),prepared=wins(true)
  t.diagnostic('Five matched starts. Direct '+direct+', prepared '+prepared)
  assert.ok(prepared>=3&&prepared>direct)
})

const enemyReply=s=>{
  play(s,{kind:'end'})
  play(s,{kind:'end'})
}
const tactic=(s,a,b,name)=>{
  const u=s.units.find(v=>v.id===a),v=s.units.find(v=>v.id===b)
  return M.forecast(s,u,v,M.stats(u).attacks[0]).attacker.tactics.filter(t=>t.label.en===name).map(t=>t.percent)
}

test('A Sailbow can combine crosswind with tailwind while avoiding the coal shed or supporting the east post',()=>{
  for(const [chapter,id,x,y,target] of [[6,6,9,6,15],[11,8,22,11,13]]){
    const s=open(chapter)
    play(s,m(id,x,y))
    assert.deepEqual(tactic(s,id,target,'Crosswind'),[15])
    assert.deepEqual(tactic(s,id,target,'Tailwind'),[20])
    if(chapter===6){
      const guard=s.units.find(u=>u.type==='boltguard')
      assert.equal(M.inReach(s,guard,s.units.find(u=>u.id===id)),false)
    }
    play(s,{kind:'attack',id,target,attack:0})
  }
})

test('The southern wood denies Woodline and an adjacent Wind Guard can shield the exposed falcon',()=>{
  const bare=open(7)
  play(bare,m(5,15,15))
  assert.deepEqual(tactic(bare,13,5,'Woodline'),[9])
  const s=open(7)
  play(s,m(5,14,14))
  assert.deepEqual(tactic(s,13,5,'Woodline'),[])
  assert.deepEqual(tactic(s,13,5,'Wind wall'),[])
  play(s,m(7,14,13))
  assert.deepEqual(tactic(s,13,5,'Wind wall'),[-12])
  assert.deepEqual(tactic(s,13,5,'Canopy cover'),[-15])
})

test('The final Arbalist offsets a downwind attack on the line from two hexes away',()=>{
  const s=open(12)
  play(s,m(6,13,11))
  assert.deepEqual(tactic(s,6,9,'Sky cover'),[-20])
  assert.deepEqual(tactic(s,6,9,'Tailwind'),[20])
  play(s,{kind:'attack',id:6,target:9,attack:0})
})

test('A charged well deters the first raid. A rear guard blocks its own road only',()=>{
  for(const route of ['empty','occupied','lit']){
    const s=open(7)
    play(s,m(2,13,5))
    if(route==='lit')play(s,{kind:'economy',op:'fortify',type:'village',x:13,y:5})
    if(route==='occupied')play(s,m(4,7,8))
    const raiders=()=>s.units.filter(u=>u.side&&u.x<=7).map(u=>u.type)
    enemyReply(s)
    assert.equal(s.quest.charge[0],Number(route==='lit'))
    const expected=route==='lit'?[]:route==='occupied'?['rider','mage','falcon']:['rider','thornbow','mage','falcon']
    assert.deepEqual(raiders(),expected)
    enemyReply(s)
    assert.deepEqual(raiders(),expected)
  }
})

test('A windbreak needs a hill or village on the correct side. Lyren and the cloak can read solo',()=>{
  for(const method of ['none','wrong','cover','lord','cloak']){
    const s=open(1,1,2026,[],{cloak:1})
    const id=method==='lord'?1:2
    play(s,m(id,12,6))
    if(method==='cover')play(s,m(4,11,6))
    if(method==='wrong')play(s,m(4,13,6))
    if(method==='cloak')play(s,e(2,'cloak'))
    assert.deepEqual(tactic(s,10,id,'Windbreak'),method==='cover'?[-25]:[])
    enemyReply(s)
    const missed=['wrong','none'].includes(method)
    assert.equal(s.quest.mask,missed?0:1)
    if(missed){
      enemyReply(s)
      assert.equal(s.reason,'quest')
    }
  }
})

test('The net can be lifted by a hill and decoy pair or by defeating its original hunter',()=>{
  for(const method of ['uncovered','hill','decoy','both','hunt']){
    const s=open(8)
    play(s,m(4,4,5))
    if(['hill','both'].includes(method))play(s,m(3,9,7))
    if(['decoy','both'].includes(method))play(s,m(2,6,9))
    assert.deepEqual(tactic(s,9,4,'Ice decoy'),method==='both'?[-40]:[])
    if(method==='hunt'){
      M.fallen(s,s.units.find(u=>u.id===9),[])
      M.bookAfter(s,{kind:'attack'},[])
    }
    enemyReply(s)
    assert.equal(s.quest.mask,['both','hunt'].includes(method)?1:0)
    assert.equal(s.units.some(u=>u.side&&u.x===6&&u.y===11),!s.quest.mask)
  }
})

test('A downwind counter-match plays two beats, an unattended vane adds nothing and the lead caps at two',()=>{
  const s=open(12)
  play(s,m(3,15,10))
  assert.deepEqual(tactic(s,3,9,'Jet stream'),[])
  play(s,m(18,22,6))
  assert.deepEqual(tactic(s,3,9,'Jet stream'),[15])
  assert.equal(M.supplyArmor(s),0)
  play(s,{kind:'attack',id:3,attack:0,target:9})
  assert.deepEqual(s.quest.beats,[2,0])
  enemyReply(s)
  assert.deepEqual(s.quest.beats,[2,0])
  const bad=structuredClone(s)
  bad.quest.beats=[3,0]
  assert.equal(M.valid(bad),false)
  enemyReply(s)
  assert.deepEqual(s.quest.beats,[2,0])
})

test('Both vanes can end the time loop with the magistrate alive, including an old save on its last objective',()=>{
  let s=open(12)
  play(s,m(3,15,10))
  play(s,m(18,22,6))
  play(s,m(19,10,9))
  for(let r=1;r<=8;r++){
    if(r===2)play(s,m(19,10,6))
    if(r===8){
      const old=structuredClone(s)
      old.quest={mask:3}
      assert.ok(M.valid(old))
      enemyReply(old)
      assert.equal(old.phase,'won')
    }
    enemyReply(s)
    s=JSON.parse(JSON.stringify(s))
    assert.ok(M.valid(s))
    assert.deepEqual(s.quest.beats,[Math.ceil(r/2),Math.floor(r/2)])
  }
  assert.equal(s.phase,'won')
  assert.ok(s.units.some(u=>u.side&&u.type==='leader'))
})

test('The beacon and first landing are both required by the end of round two',()=>{
  for(const signal of [true,false]){
    const s=open(10)
    const end=()=>{play(s,{kind:'end'});play(s,{kind:'end'})}
    if(signal)play(s,m(2,13,8))
    else play(s,m(13,10,5))
    end()
    assert.equal(s.phase,'playing')
    if(!signal){
      play(s,m(13,8,4))
      play(s,{kind:'travel',id:13})
    }
    assert.equal(s.quest.beacon,signal)
    assert.equal(s.quest.landed,signal?0:1)
    end()
    assert.equal(s.reason,'quest')
    assert.equal(s.round,2)
  }
})

test('Sky pilots have stable identities and a recruit cannot stand in for a lost pilot',()=>{
  const s=open(10)
  const [first,second,last]=M.books.sky.carriers(s)
  assert.equal(s.units.find(u=>u.id===last).z,2)
  for(const id of [first,second]){
    M.fallen(s,s.units.find(u=>u.id===id),[])
    M.bookAfter(s,{kind:'attack'},[])
    assert.ok(M.valid(s))
  }
  assert.deepEqual(M.books.sky.carriers(s),[last])
  assert.equal(s.reason,'quest')
})

test('Ignoring the balloon or crowding the compass loses before timeout',()=>{
  for(const i of [2,9]){
    const s=open(i)
    if(i===9)for(const a of [m(6,10,9),m(4,5,10),m(3,15,10)])play(s,a)
    for(let j=0;j<6;j++)play(s,{kind:'end'})
    assert.equal(s.reason,'quest')
    assert.equal(s.round,3)
  }
})

test('The forge crates fresh gear and an uncovered post loses its parcel',()=>{
  const s=open(11)
  play(s,{kind:'economy',op:'build',type:'forge'})
  play(s,{kind:'economy',op:'craft',type:'cloak'})
  assert.equal(s.bag.cloak,undefined)
  assert.deepEqual(s.quest.made,[0,1])
  play(s,{kind:'end'})
  const gold=s.gold[1]
  play(s,{kind:'end'})
  assert.equal(s.gold[1],gold+6)
  assert.deepEqual(s.quest.made,[0,0])
})

test('Sacrificing the opposing commander never completes a Skywing chapter',()=>{
  for(const i of chapters.keys()){
    const s=open(i+1)
    M.fallen(s,s.units.find(u=>u.type==='leader'&&u.side),[])
    M.bookAfter(s,{kind:'attack'},[])
    assert.equal(s.phase,'playing')
    assert.ok(M.valid(s))
    s.quest.invalid=1
    assert.equal(M.valid(s),false)
  }
})

for(const [difficulty,seed] of [[1,2027],[2,2027]])test('Lyren can finish all twelve legs with inherited heroes on difficulty '+difficulty,t=>{
  let party=[],bag={},rounds=0
  assert.equal(chapters.length,12)
  for(const [i,map] of chapters.entries()){
    const start=open(i+1,difficulty,seed,party,bag)
    assert.equal(M.clanOf(start.units[0]),5)
    assert.equal(M.heroInfo(start.units[0]).name.en,'Lyren')
    assert.deepEqual(start.bag,bag)
    const ids=start.units.slice(map.spawns.length).map(u=>u.id)
    if(party.length)assert.deepEqual(M.veterans(start,ids),party)
    // Read both flags, split the pulley crew, lure the hunters and take the eastern sail.
    // The other chapters trust the party’s inherited gear and full command AI.
    if([0,4,7,8].includes(i))for(const action of plans[i+1])play(start,action)
    const s=resolve(start,true)
    assert.equal(s.phase,'won',map.title.en+' '+s.reason)
    const escort=s.units.filter(u=>!u.side&&u.type!=='leader')
      .sort((a,b)=>(b.hero?.level??0)-(a.hero?.level??0)||b.branch-a.branch||b.xp-a.xp).slice(0,2)
    party=M.veterans(s,escort.map(u=>u.id))
    bag=M.carryItems(s)
    rounds+=s.round
  }
  t.diagnostic('Total rounds '+rounds+', seed '+seed)
})
