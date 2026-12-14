import assert from 'node:assert/strict'
import test from 'node:test'

for (const file of ['campaign','tide-early','tide-middle','tide-finale','grove','forge','sky','dusk',
  'dusk-early','dusk-middle','dusk-finale','atlas-v2','legacy','units','creatures','abilities','heroes',
  'studies','hero-ai','items','gear-advisor','pack-gear','scenarios','expeditions','puzzles','economy',
  'tactics','engine','operations','chronicles','tide','tide-ai','wild','missions','stories','library',
  'transport','domains','world','fog-chapters','fog']) await import('../games/mistvale/'+file+'.js')
const M=globalThis.MV
const campaigns=['classic','dusk','grove','forge','tide','sky']
const specialists=[['outrider','lamplancer'],['wispwing','gravepike'],['briarbow','rootcaller'],
  ['boltguard','cinderseer'],['reefbow','foamrider'],['skybow','windward']]
const reload=s=>JSON.parse(JSON.stringify(s))
const play=(s,command)=>{
  assert.ok(M.act(s,command),JSON.stringify(command))
  assert.ok(M.valid(reload(s)),JSON.stringify(command))
}
function reject(s,command){
  const before=structuredClone(s)
  assert.equal(M.act(s,command),null)
  assert.deepEqual(s,before)
}
const recruit=(s,type)=>({kind:'recruit',type,...M.recruitCells(s)[0]})
const unlock=s=>({kind:'economy',op:'heritage',type:M.heritagePlan(s).type,level:1})

for(const [race,campaign] of campaigns.entries()){
  const start=(i,party=[])=>campaign==='classic'?M.startClassic(i,1,2026,party)
    :campaign==='tide'?M.startTide(i,1,2026,party):M.startBook(campaign,i,1,2026,party)
  test(campaign+' specialists unlock through the local landmark and travel with the lord',()=>{
    const types=specialists[race]
    for(let i=0;i<12;i++){
      const game=start(i)
      const eligible=race===0?[2,10,11].includes(i):i>0
      assert.deepEqual(M.specialistAccess(game),eligible?{race,types,available:false}:null)
      assert.ok(M.recruitTypes(game).every(t=>!M.specialistUnits.includes(t)))
      assert.equal(M.specialistAccess(game,1),null)
    }
    // Use actual XI starting funds. A gem sale covers the extra gold for Sky.
    const s=start(10), map=M.mapOf(s)
    for(const type of types)reject(s,recruit(s,type))
    play(s,unlock(s))
    assert.deepEqual(M.recruitTypes(s),[...map.recruits,...types])
    assert.deepEqual(M.recruitTypes(start(10)),map.recruits)
    reject(s,recruit(s,specialists[(race+1)%6][0]))
    if(campaign==='sky')play(s,{kind:'economy',op:'sell',type:'gem'})
    for(const type of types){
      const before=s.gold[0]
      play(s,recruit(s,type))
      const u=s.units.at(-1)
      assert.equal(M.clanOf(u),race)
      assert.equal(before-s.gold[0],M.stats(u).cost)
      assert.ok(u.acted&&!u.mp)
    }
    for(const type of types){
      const g=reload(s), lord=g.units[0], donor=g.units.find(v=>v.type===type)
      const option=M.heroBonds(g,lord).find(b=>b.type===type)
      assert.deepEqual(option.attacks,M.stats(donor).attacks)
      play(g,{kind:'bond',id:lord.id,type,branch:0})
      assert.deepEqual(M.stats(lord).attacks,option.attacks)
      const next=start(11,M.veterans(g,g.units.slice(-2).map(v=>v.id)))
      assert.ok(M.valid(reload(next)))
      assert.deepEqual(next.units.slice(-2).map(v=>v.type),types)
      assert.deepEqual(M.stats(next.units[0]).attacks,option.attacks)
      assert.equal(M.specialistAccess(next).available,false)
      if(campaign==='dusk')for(const v of next.units.slice(-2))assert.ok(M.duskAnchor(next,v))
    }
  })
}

test('expeditions offer each army only its native roster, without changing peaceful or earlier generators',()=>{
  for(const race of campaigns.keys()){
    for(const mode of ['war','city','mixed','puzzle']){
      const s=M.createExpedition({race,mode,seed:2374,sides:4})
      assert.ok(M.valid(reload(s)))
      const map=M.mapOf(s)
      if(mode==='puzzle'){
        assert.equal(M.specialistAccess(s),null)
        assert.ok(!map.recruits.some(t=>M.specialistUnits.includes(t)))
        continue
      }
      for(const side of map.armies.keys()){
        const tribe=M.townRace(s,side)
        assert.deepEqual(M.specialistAccess(s,side),{race:tribe,types:specialists[tribe],available:true})
        assert.deepEqual(M.recruitTypes({...s,side}),M.rosterFor(tribe))
        assert.ok(map.armies[side].every(type=>M.clanOf(M.twilightUnit(s,{type,side}))===tribe))
      }
      for(const type of specialists[race]){
        const g=reload(s)
        play(g,recruit(g,type))
        assert.equal(M.clanOf(g.units.at(-1)),race)
      }
    }
  }
  for(const generator of [1,2]){
    const s=M.createExpedition({race:2,mode:'war',seed:306},0,[],{},undefined,generator)
    assert.equal(M.specialistAccess(s),null)
    assert.ok(M.recruitTypes(s).includes('infantry'))
    play(s,recruit(s,'infantry'))
    // A unit recruited before the roster update is still legal to keep.
    const next=M.createExpedition(s.config,1,M.veterans(s,[s.units.at(-1).id]))
    assert.equal(next.units.at(-1).type,'infantry')
    assert.ok(M.valid(reload(next)))
  }
})

test('generated Duskborn armies reverse the enemy lords and preview shared and allied heroes accurately',()=>{
  const s=M.createExpedition({race:1,mode:'war',seed:2374,sides:4})
  const rivals=s.units.filter(v=>v.side&&v.type==='leader')
  assert.equal(rivals.length,3)
  for(const u of rivals){
    assert.equal(M.clanOf(u),0)
    assert.ok(M.recruitTypes({...s,side:u.side}).every(t=>!specialists[1].includes(t)))
  }
  play(s,{kind:'economy',op:'build',type:'hall'})
  for(const [id,race] of [['lyra',1],['syl',2]]){
    const g=reload(s)
    const offer=M.heroOffers(g).find(o=>o.id===id)
    assert.equal(offer.reason,null)
    play(g,{kind:'hireHero',hero:id})
    const hired=g.units.at(-1)
    assert.equal(M.clanOf(hired),race)
    assert.deepEqual(M.stats(hired).attacks,offer.rank.attacks)
  }
})

test('a Duskborn story uses the reversed army and night without Recall. Learned styles survive a change of allies',()=>{
  const book=structuredClone(M.storySamples.campaign)
  book.chapters[0].race=1
  book.chapters[0].mode='war'
  book.chapters[1].race=0
  const config=M.readStory(JSON.stringify(book))
  const s=M.createExpedition(config)
  assert.ok(M.valid(s))
  assert.equal(s.echo,undefined)
  const [lord,guard]=s.units
  assert.equal(M.clanOf(guard),1)
  assert.equal(M.heroInfo(lord).name.en,'Shade Lord')
  const hit=M.stats(guard).attacks[0]
  assert.equal(M.attackDamage({...s,round:4},guard,hit)-M.attackDamage({...s,round:2},guard,hit),
    Math.round(hit.damage*1.25)-hit.damage)
  play(s,{kind:'bond',id:lord.id,type:guard.type,branch:0})
  const carried=M.veterans(s,[])
  const next=M.createExpedition(config,1,carried)
  assert.ok(M.valid(reload(next)))
  assert.equal(M.clanOf(next.units[0]),0)
  const row=M.heroBonds(next,next.units[0]).find(b=>b.active)
  assert.equal(row.name.en,'Bone Guard')
  assert.deepEqual(row.attacks,M.stats(next.units[0]).attacks)
  const forged=reload(s)
  delete forged.units[0].hero.bond.twilight
  assert.equal(M.valid(forged),false)
})

test('recruitment AI picks a high-ground bow against flyers and close magic against armor',()=>{
  const mobilize=type=>{
    const s=M.createExpedition({mode:'war',race:3,seed:2026,sides:2})
    for(const u of s.units.filter(v=>v.side&&v.type!=='leader')){
      u.type=type
      const rank=M.stats(u)
      Object.assign(u,{hp:rank.hp,mp:rank.mp})
    }
    assert.ok(M.valid(s))
    const action=M.ordersAI(s,{style:'balanced'})
    assert.equal(action.kind,'recruit')
    play(s,action)
    return action.type
  }
  assert.equal(mobilize('falcon'),'boltguard')
  assert.equal(mobilize('ironwall'),'cinderseer')
})

test('each specialist sees both sides of the authored battlefield, without relying on recruitment',()=>{
  const sides=[new Set(),new Set()]
  for(const [race,book] of campaigns.entries()){
    const home=new Set()
    for(let i=0;i<12;i++){
      const s=book==='classic'?M.startClassic(i,1,2026)
        :book==='tide'?M.startTide(i,1,2026):M.startBook(book,i,1,2026)
      const map=M.mapOf(s)
      for(const u of [...map.spawns,...(map.waves??[]).flatMap(w=>w.spawns)]){
        if(!M.specialistUnits.includes(u.type))continue
        assert.ok(M.canStand(s,u,u),book+' '+(i+1)+' '+u.type)
        sides[u.side].add(u.type)
        if(!u.side)home.add(u.type)
      }
    }
    for(const type of specialists[race])assert.ok(home.has(type),book+' lacks '+type)
  }
  for(const types of sides)assert.deepEqual(types,new Set(M.specialistUnits))
})
