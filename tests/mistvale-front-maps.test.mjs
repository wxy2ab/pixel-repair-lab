import test from 'node:test'
import assert from 'node:assert/strict'

for(const name of ['campaign','units','creatures','abilities','heroes','studies',
  'tactics','engine','super-duel','duel-weights','front-maps'])
  await import('../games/mistvale/'+name+'.js')
const M=globalThis.MV
const chapters=M.chapters.slice()
const original=JSON.stringify(chapters)
const roster=Array.from({length:6},(_,i)=>M.rosterFor(i))
const end={kind:'end'}
function issue(s,a){
  const events=M.act(s,a)
  assert.ok(events,'Illegal command '+JSON.stringify(a))
  return events
}

test('front previews are pure, games share one private chapter and preserve campaign rosters',()=>{
  const preview=M.frontMap(50109)
  assert.deepEqual(M.chapters,chapters)
  const first=M.makeFront(50109)
  assert.deepEqual(preview,first.map)
  assert.equal(M.mapOf(first.s),first.map)
  assert.equal(first.s.rng,50109)
  assert.equal(first.s.chapter,chapters.length)
  M.frontMap(62)
  assert.equal(M.mapOf(first.s),first.map)
  for(let i=0;i<64;i++)M.makeFront(i)
  assert.deepEqual(M.makeFront(50109),first)
  assert.equal(M.chapters.length,chapters.length+1)
  assert.equal(JSON.stringify(M.chapters.slice(0,chapters.length)),original)
  for(const [i,m] of chapters.entries())assert.equal(M.chapters[i],m)
  for(const [i,list] of roster.entries())assert.deepEqual(M.rosterFor(i),list)
  for(const bad of [-1,1.5,NaN,2**32])assert.throws(()=>M.makeFront(bad))
  assert.equal(M.makeFront(0xffffffff).s.seed,0xffffffff)
})

function reachable(map){
  const queue=[map.spawns[0]],seen=new Set()
  for(const p of queue){
    const key=M.villageKey(p)
    if(seen.has(key))continue
    seen.add(key)
    for(const q of M.neighbors(p.x,p.y))
      if('.rfhvbck'.includes(map.tiles[q.y]?.[q.x]))queue.push(q)
  }
  return seen
}

test('all factions, objectives, reinforcement routes and starting forces fit the board',()=>{
  const pairs=new Set(),landscapes=new Set(),widths=new Set(),formations=new Set()
  for(let seed=0;seed<512;seed++){
    const {map,s,meta}=M.makeFront(seed)
    const {race,enemyRace,terrain,task,formation}=meta
    pairs.add(race+','+enemyRace)
    landscapes.add(task+'/'+terrain)
    widths.add(map.w)
    formations.add(formation)
    assert.equal(meta,map.frontMeta)
    assert.equal(map.mission,task)
    assert.ok(map.frontDrill&&map.w>=11&&map.w<=17&&map.h>=8&&map.h<=12)
    assert.equal(map.layers.length,1)
    assert.equal(map.tiles.length,map.h)
    for(const row of map.tiles)assert.equal(row.length,map.w)
    assert.equal(map.tiles.join('').match(/v/g).length,5)
    assert.equal(map.tiles.join('').match(/k/g).length,2)
    assert.equal(map.loot.length,0)
    for(const name of ['config','bag','fog','eco'])assert.equal(s[name],undefined)
    assert.deepEqual(M.recruitTypes(s),[])
    assert.deepEqual(M.recruitTypes({...s,side:1}),[])
    const cells=reachable(map)
    const all=[...s.units,...map.waves.flatMap(w=>w.spawns)]
    assert.equal(new Set(all.map(M.villageKey)).size,all.length)
    for(const u of all){
      assert.ok(cells.has(M.villageKey(u))&&M.canStand(s,u,u),'Isolated unit '+seed)
      assert.equal(M.clanOf(u),u.side?enemyRace:race)
    }
    for(const side of [0,1]){
      const army=s.units.filter(u=>u.side===side)
      assert.equal(army.filter(u=>u.type==='leader').length,1)
      assert.ok(army.length>=4&&army.length<=6)
      for(const u of army){
        const rank=M.stats(u)
        assert.equal(u.hp,rank.hp)
        assert.equal(u.mp,rank.mp)
        assert.equal(M.clanOf(map.spawns[u.id-1]),M.clanOf(u))
      }
    }
    const rear=Object.keys(s.villages).filter(k=>s.villages[k]===1)
    assert.equal(rear.length,2)
    if(task==='beacons'){
      assert.equal(map.beacons.length,3)
      assert.ok(map.beacons.some(p=>rear.includes(M.villageKey(p))))
      for(const p of map.beacons)assert.equal(map.tiles[p.y][p.x],'v')
    }
    if(task==='villages')assert.equal(map.required,4)
    if(task==='hold')assert.equal(map.waves[0].spawns.length,2)
    for(const wave of map.waves)assert.ok(wave.round>1&&wave.round<map.limit)
    // Unobstructed upper bound: knocking out a village defender does not
    // permit a one-turn victory even for a mounted archer.
    if(task!=='hold')for(const u of s.units.filter(u=>!u.side)){
      const spells=M.abilities(u).map(id=>M.skills[id]).filter(a=>a.kind==='attack')
      const reach=task==='commander'?Math.max(M.stats(u).reach,...spells.map(a=>a.reach)):0
      assert.ok(u.x+u.mp+reach<map.w-2,'Unprotected opening '+seed)
    }
  }
  assert.deepEqual([pairs.size,landscapes.size,widths.size,formations.size],[30,24,7,3])
})

test('a captured village adds 3 gold and heals 8 on the next friendly turn',()=>{
  const {s}=M.makeFront(9)
  const u=s.units.find(u=>u.id===3)
  const before=M.income(s)
  u.hp-=12
  const hp=u.hp
  assert.ok(issue(s,{kind:'move',id:u.id,x:7,y:8}).some(e=>e.kind==='capture'))
  assert.equal(M.income(s),before+3)
  issue(s,end)
  issue(s,end)
  assert.equal(u.hp,hp+8)
  assert.equal(s.gold[0],before+3)
  while(s.phase==='playing')issue(s,end)
  assert.equal(s.reason,'timeout')
})

test('fort can be breached, guarded, and reinforced on the scheduled turn',()=>{
  const {s,map,meta}=M.makeFront(1)
  const wave=map.waves[0]
  const unguarded=structuredClone(s)
  issue(unguarded,{kind:'move',id:1,x:0,y:4})
  for(let n=0;unguarded.phase==='playing'&&n<128;n++)
    issue(unguarded,unguarded.side?M.ai(unguarded):end)
  assert.equal(unguarded.reason,'fort')
  const initial=s.units.length
  while(s.round<wave.round){
    assert.equal(s.units.length,initial)
    issue(s,end)
    issue(s,end)
  }
  assert.equal(s.units.length,initial+wave.spawns.length)
  for(const u of s.units.slice(initial)){
    assert.equal(M.clanOf(u),meta.enemyRace)
    assert.ok(u.side&&u.acted)
  }
  while(s.phase==='playing')issue(s,end)
  assert.equal(s.round,map.limit)
  assert.equal(s.reason,'hold')
})

test('legal orders alone can finish all four objectives against an active opponent',()=>{
  for(const [seed,task] of [[16,'commander'],[21,'hold'],[82,'villages'],[29,'beacons']]){
    const {s,map}=M.makeFront(seed)
    assert.equal(task,map.mission)
    for(let n=0;s.phase==='playing'&&n<512;n++)issue(s,M.ai(s))
    assert.equal(s.phase,'won','Unfinished drill '+seed)
    assert.equal(s.reason,task)
    assert.ok(s.round>=2&&s.round<=map.limit)
    if(task!=='commander')assert.equal(s.side,1)
    const goal=M.progress(s)
    assert.ok(goal.current>=goal.required)
  }
})
