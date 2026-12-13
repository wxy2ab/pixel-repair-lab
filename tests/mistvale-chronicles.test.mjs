import assert from 'node:assert/strict'
import test from 'node:test'

for(const name of ['campaign','grove','forge','sky','dusk','dusk-early','dusk-middle','dusk-finale','tide-early','tide-middle','tide-finale',
  'atlas-v2','legacy','units','creatures','abilities','heroes','studies','hero-ai','items',
  'scenarios','expeditions','puzzles','economy','tactics','engine','operations','chronicles',
  'tide','tide-ai','wild','missions','stories','library']){
  await import('../games/mistvale/'+name+'.js')
}
const M=globalThis.MV
const ids=['grove','forge','sky','dusk']

test('all six stories load in every difficulty and retain their objective after a save round trip',()=>{
  const terrain=new Set(),titles=new Set()
  for(const start of [M.startClassic,M.startTide,...ids.map(id=>M.startBook.bind(null,id))]){
    for(let i=0;i<12;i++){
      for(const difficulty of [0,1,2]){
        const initial=start(i,difficulty,2031)
        const s=JSON.parse(JSON.stringify(initial))
        const map=M.mapOf(s)
        assert.ok(M.valid(s),map.title.en)
        assert.equal(M.difficultyOf(s),difficulty)
        assert.deepEqual(M.progress(s),M.progress(initial))
        assert.ok(M.progress(s).current<M.progress(s).required)
        assert.ok(map.goal.zh&&map.goal.en&&map.tip.zh&&map.tip.en)
        if(difficulty===1){
          titles.add(map.title.zh)
          terrain.add(JSON.stringify((map.layers??[map]).map(l=>l.tiles)))
        }
      }
    }
  }
  assert.equal(titles.size,72)
  assert.equal(terrain.size,72)
})

test('All 48 faction chapters have distinct terrain, complete bilingual narratives and meaningful faction rosters',()=>{
  const seen=new Set(),titles=new Set()
  for(const id of ids){
    const b=M.books[id]
    assert.equal(b.chapters.length,12)
    assert.equal(new Set(b.chapters.map(m=>m.theme)).size,12)
    for(const [i,m] of b.chapters.entries()){
      const label=id+' '+(i+1)
      const land=m.tiles.join('')
      assert.ok(!seen.has(land)&&!titles.has(m.title.zh),label)
      seen.add(land)
      titles.add(m.title.zh)
      const s=M.startBook(id,i,1,2026)
      const allies=m.spawns.filter(u=>!u.side)
      const natives=allies.filter(u=>M.clanOf(u)===b.race)
      assert.ok(natives.length>=3&&2*natives.length>=allies.length,label)
      assert.ok(m.recruits.some(type=>M.clanOf(M.twilightUnit(s,{type}))===b.race))
      assert.ok(m.landmarks.length>=2)
      for(const lang of ['zh','en']){
        const T=(zh,en)=>lang==='zh'?zh:en,L=t=>t[lang]
        const labels=[m.title,m.story,m.motif,m.goal,m.tip,m.routes,m.outro,...m.landmarks.map(p=>p.name)]
        if(m.fail)labels.push(m.fail)
        for(const t of labels)assert.ok(t?.[lang]?.trim(),label+' '+lang)
        assert.ok(b.summary(s,T,L).trim())
        for(const j of m.landmarks.keys())assert.equal(typeof b.hint(s,j,T,L),'string')
      }
    }
  }
})

test('Every site, portal, muster and reward is reachable on foot, with legal starts in every realm',()=>{
  for(const id of ids)for(const [i,m] of M.books[id].chapters.entries()){
    const s=M.startBook(id,i,1,2026)
    const key=M.villageKey, visited=new Set(),queue=[m.spawns.find(u=>!u.side&&u.type==='leader')]
    for(const p of queue){
      if(visited.has(key(p))||!/[.hrkcfvb]/.test(m.layers[p.z].tiles[p.y]?.[p.x]??''))continue
      visited.add(key(p))
      queue.push(...M.neighbors(p.x,p.y,p.z))
      const gate=M.portalAt(s,p)
      if(gate)queue.push(gate.to)
    }
    const label=id+' '+(i+1)
    const starts=[...m.spawns,...m.veterans,...m.loot,m.treasure,...m.portals.flatMap(g=>[g.a,g.b])]
    assert.equal(new Set(starts.map(key)).size,starts.length,label+' shared deployment')
    assert.equal(m.loot.filter(q=>q.item==='fragment').length,3)
    assert.ok(M.items[m.treasure.item]?.rare)
    for(const p of [...starts,...m.landmarks,...m.waves.flatMap(w=>w.spawns),...m.economy.sources,
      ...m.economy.plots,...m.economy.clearings])assert.ok(visited.has(key(p)),label+' '+key(p))
    for(const l of m.layers)for(const [y,row] of l.tiles.entries()){
      for(const [x,t] of [...row].entries())if(!'mw'.includes(t))
        assert.ok(visited.has(key({x,y,z:l.z})),label+' isolated ground '+x+','+y)
    }
  }
})

test('Difficulty, lord identity, gear and victory checks remain specific to their chapter',()=>{
  for(const id of ids)for(const [i,m] of M.books[id].chapters.entries()){
    const fresh=M.startBook(id,i,1,42)
    const party=M.veterans(fresh,fresh.units.filter(u=>u.type!=='leader'&&!u.side).slice(0,2).map(u=>u.id))
    const s=M.startBook(id,i,1,42,party,{boots:1})
    assert.ok(M.valid(s))
    assert.ok(m.hardLimit<m.limit&&m.waves.every(w=>w.round<=m.hardLimit))
    for(const d of [0,1,2]){
      const replay=M.retryClassic(s,d),map=M.mapOf(replay)
      assert.ok(M.valid(JSON.parse(JSON.stringify(replay))))
      assert.equal(M.difficultyOf(replay),d)
      assert.deepEqual(replay.units,M.startBook(id,i,d,42,party,{boots:1}).units)
      assert.ok(map.goal.zh.includes(map.limit+' 回合')&&map.goal.en.includes('round '+map.limit))
      const lord=replay.units.find(u=>!u.side&&u.type==='leader')
      assert.equal(lord.bookLord,id)
      assert.equal(M.heroInfo(lord).name.zh,M.books[id].name.zh)
      for(const branch of [0,1,2]){
        const rank=M.stats({...lord,branch})
        assert.ok(rank.name.zh.startsWith(M.books[id].name.zh))
        assert.equal(rank.terrain,M.clans[M.books[id].race].terrain)
      }
      // Remove the general before any progress. No objective may be skipped.
      M.fallen(replay,replay.units.find(u=>u.side&&u.type==='leader'),[])
      M.operationAfter(replay,{kind:'attack'},[])
      assert.equal(replay.phase,'playing',id+' '+i)
      assert.ok(M.valid(replay))
    }
    const wrong=structuredClone(s)
    wrong.campaign=id==='grove'?'forge':'grove'
    assert.ok(!M.valid(wrong))
    assert.ok(!M.valid({...s,quest:null}))
    assert.ok(!M.valid({...s,quest:{}}))
    assert.ok(!M.valid({...s,phase:'won',reason:'chronicle'}))
    assert.ok(!M.valid({...s,campaign:'__proto__'}))
  }
})

// Exercise the same forecast used for positioned attacks, counterattacks and AI.
// A controlled four-hex fixture isolates the bonus from the rest of the map.
for(const [id,ground,bonus] of [['grove','f',15],['forge','h',-15],['sky','.',20]]){
  test(id+' — moving the support or changing the wind toggles the faction bonus',()=>{
    const s=M.startBook(id,0,1,2026)
    const b=M.books[id],friendly=s.units.filter(u=>u.side===0&&M.clanOf(u)===b.race)
    const lord=friendly.find(u=>u.type==='leader'),friend=friendly.find(u=>u.type!=='leader')
    const foe=s.units.find(u=>u.side&&u.type!=='leader')
    const grid=M.atLayer(s,0).tiles
    const x=5,y=4,original=grid[y]
    try{
      grid[y]=original.slice(0,x)+ground+'.'+original.slice(x+2)
      Object.assign(lord,{x,y,z:0})
      Object.assign(friend,{x,y:y+1,z:0})
      Object.assign(foe,{x:x+1,y,z:0,type:'infantry'})
      s.units=[lord,friend,foe]
      function modifier(){
        const [a,v]=id==='forge'?[foe,lord]:[lord,foe]
        const attack=M.stats(a).attacks.find(a=>a.range==='melee')
        return M.forecast(s,a,v,attack).attacker.tactics.find(t=>t.label.en===b.feature.en)?.percent
      }
      assert.equal(modifier(),bonus)
      if(id==='sky')s.round=2
      else friend.y+=2
      assert.equal(modifier(),undefined)
      if(id==='sky'){
        foe.x=x-1
        assert.equal(modifier(),bonus)
        foe.x=x;foe.y=y-1
        assert.equal(modifier(),undefined)
      }else{
        friend.y=y+1
        grid[y]=original.slice(0,x)+'..'+original.slice(x+2)
        assert.equal(modifier(),undefined)
      }
    }finally{grid[y]=original}
  })
}
