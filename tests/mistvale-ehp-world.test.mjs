import test from 'node:test'
import assert from 'node:assert/strict'

for(const f of ['campaign','tide-early','tide-middle','tide-finale','grove','forge','sky','dusk',
  'dusk-early','dusk-middle','dusk-finale','atlas-v2','legacy','units','creatures','abilities','heroes',
  'studies','hero-ai','items','gear-advisor','pack-gear','scenarios','expeditions','puzzles','economy',
  'tactics','engine','operations','chronicles','tide','tide-ai','wild','missions','stories','library',
  'transport','domains','world','fog-chapters','fog','strategy-field','strategy-economy','strategy-supply',
  'strategy-value','strategy-calibration','ehp-armor','ehp-threat','ehp-value','ehp-investment','ehp-potential','ehp-actions','ehp-six'])
  await import('../games/mistvale/'+f+'.js')
const M=globalThis.MV

function check(s,label){
  const before=structuredClone(s)
  const snapshot=M.ehpSnapshot(s)
  const board=M.ehpBoard(s)
  assert.equal(board.teams.length,s.gold.length)
  for(const [i,t] of board.teams.entries()){
    assert.equal(t.hp,snapshot.teams[i].hp)
    assert.equal(t.actual,snapshot.teams[i].threat)
    assert.ok(Number.isFinite(t.potential)&&t.potential>=0)
  }
  assert.deepEqual(s,before,label+' modified game')
  assert.equal(snapshot.teams.length,s.gold.length,label)
  assert.ok(snapshot.parts.every(Number.isFinite),label+' invalid components')
  const score=M.ehpScore(snapshot)
  assert.ok(Number.isFinite(score)&&Math.abs(score)<=1,label+' invalid final value')
  for(const [side,team] of snapshot.teams.entries()){
    for(const key of ['hp','threat','retaliation','healing','forecast','reserve']){
      assert.ok(Number.isFinite(team[key]),label+' side '+side+' '+key)
    }
    assert.equal(team.forecast,Math.max(0,team.hp+team.healing-team.retaliation-team.incoming))
    assert.ok(team.commandRisk>=0&&team.commandRisk<=1,label+' invalid commander risk')
    for(const key of ['hp','threat','retaliation','healing','reserve','incoming']){
      assert.ok(team[key]>=0,label+' side '+side+' '+key)
    }
  }
  return snapshot
}

test('all 72 campaign starts have repeatable read-only army estimates including ambushes and unusual terrain',()=>{
  let n=0
  for(const campaign of [undefined,'tide','grove','forge','sky','dusk'])for(let i=0;i<12;i++){
    const s=M.newGame(i,2026,[],{},undefined,undefined,1,3,campaign)
    const label=(campaign??'classic')+' '+(i+1)
    const snapshot=check(s,label)
    assert.ok(snapshot.teams[0].hp>0,label)
    assert.deepEqual(M.ehpSnapshot(structuredClone(s)),snapshot,label+' changed after save round trip')
    n++
  }
  assert.equal(n,72)
})

test('each race across all four expedition modes, 2–4 sides, fog, neutral sites and town limits',()=>{
  for(let race=0;race<6;race++)for(const [i,mode] of ['war','city','puzzle','mixed'].entries()){
    const seed=71100+4*race+i
    const s=M.createExpedition({seed,race,mode,sides:2+(race+i)%3,size:(race+i)%3,
      victory:race%2?'eliminate':'leaders',project:mode==='city'?'beacon':'off',
      fog:['off','partial','all'][(2*race+i)%3],townLimits:{actions:2,train:1},
      frontier:'all',neutral:'random',guarding:'varied'})
    check(s,mode+' '+seed)
  }
})

test('unexplored formations, HP, ranks, gear and hidden RNG cannot change forecasts',()=>{
  for(const fog of ['partial','all']){
    const s=M.createExpedition({seed:707,mode:'war',race:2,sides:4,size:2,frontier:'all',fog})
    const baseline=check(s,fog),compact=M.ehpBoard(s)
    const hidden=s.units.filter(u=>u.side&&!M.explored(s,u))
    assert.ok(hidden.length>0)
    for(const u of hidden)Object.assign(u,{hp:1,gear:'phoenix',branch:2,sp:0})
    assert.deepEqual(M.ehpSnapshot(s),baseline)
    for(const [obj,key] of [[s,'seed'],[s,'rng'],[s.eco,'rng']])
      Object.defineProperty(obj,key,{get(){throw Error('Read random stream '+key)}})
    for(const u of hidden)Object.defineProperty(u,'hp',{get(){throw Error('Read hidden health')}})
    assert.deepEqual(M.ehpSnapshot(s),baseline)
    assert.deepEqual(M.ehpBoard(s),compact)
    s.units=s.units.filter(u=>!hidden.includes(u))
    assert.deepEqual(M.ehpSnapshot(s),baseline)
  }
})

test('real equipment actions and very large reserves stay finite without healing on equip',()=>{
  const s=M.createExpedition({seed:74,mode:'city',race:0,sides:2})
  const base=check(s,'bare').teams[0].hp
  const gear=Object.keys(M.items).filter(id=>M.items[id].kind==='equip')
  const supplies=Object.keys(M.items).filter(id=>M.items[id].kind==='use')
  s.bag=Object.fromEntries([...gear,...supplies].map(id=>[id,99999]))
  s.gold[0]+=99999
  for(const k of Object.keys(M.ecoStock(s)))M.ecoStock(s)[k]+=99999
  assert.equal(check(s,'full pack').teams[0].hp,base)
  for(const item of gear){
    const t=structuredClone(s),lord=t.units.find(u=>!u.side&&u.type==='leader')
    const hp=lord.hp
    assert.ok(M.act(t,{kind:'equip',id:lord.id,item}),item)
    assert.equal(lord.hp,hp,item)
    assert.ok(M.valid(t),item)
    const value=check(t,item).teams[0].hp
    if(['phoenix','lamellar','moonaegis'].includes(item))assert.ok(value>base,item)
    if(['drakeplate','deepheart'].includes(item))assert.equal(value,base,item)
  }
})

test('estimates remain pure across long live matches with spending, attrition, reinforcements and side changes',()=>{
  const seen=new Set()
  for(const opts of [
    {seed:6312,mode:'city',size:1,sides:3,project:'trade',victory:'eliminate'},
    {seed:707,mode:'mixed',size:2,sides:3,fog:'partial',frontier:'all'},
  ]){
    const s=M.createExpedition(opts)
    let count=0
    while(s.phase==='playing'&&s.round<=12){
      assert.ok(++count<=1500)
      const a=M.ai(s)
      if(count%11===1||!seen.has(a.kind)||a.kind==='end'){
        const label=opts.seed+' order '+count
        check(s,label)
        assert.deepEqual(M.ai(s),a,label+' changed the next move')
      }
      seen.add(a.kind)
      assert.ok(M.act(s,a))
    }
    assert.ok(s.round>=8)
  }
  for(const action of ['economy','move','attack','promote','recruit','end','domain','transport'])
    assert.ok(seen.has(action),action)
})

test('two rival armies exchange pressure with one another without charging either loss to blue',()=>{
  const s=M.createExpedition({seed:1020,mode:'war',size:2,sides:4})
  for(let step=0;s.round<3;step++){
    assert.ok(step<300&&s.phase==='playing')
    assert.ok(M.act(s,M.ai(s)))
  }
  const [blue,a,b,eliminated]=check(s,'1020 round 3').teams
  assert.equal(blue.incoming,0)
  assert.equal(blue.threat,0)
  assert.equal(eliminated.hp,0)
  assert.equal(eliminated.reserve,0)
  assert.equal(eliminated.threat,0)
  assert.ok(a.threat>0&&b.threat>0)
  assert.equal(a.incoming,b.threat)
  assert.equal(b.incoming,a.threat)
})
