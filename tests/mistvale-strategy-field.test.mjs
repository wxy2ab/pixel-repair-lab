import test from 'node:test'
import assert from 'node:assert/strict'
for(const f of ['campaign','tide-early','tide-middle','tide-finale','grove','forge','sky','dusk',
  'dusk-early','dusk-middle','dusk-finale','atlas-v2','legacy','units','creatures','abilities','heroes',
  'studies','hero-ai','items','gear-advisor','pack-gear','scenarios','expeditions','puzzles','economy',
  'tactics','engine','operations','chronicles','tide','tide-ai','wild','missions','stories','library',
  'transport','domains','world','fog-chapters','fog','strategy-field'])await import('../games/mistvale/'+f+'.js')
const M=globalThis.MV

const point=(x,y)=>({x,y,z:0})
const spawn=(s,side,type,x,y,extra={})=>M.spawn(s,{side,type,...point(x,y),...extra})
function field(cells=[]){
  const tiles=Array.from({length:10},()=>Array(12).fill('.'))
  for(const [x,y,code] of cells)tiles[y][x]=code
  const layer={w:12,h:10,z:0,tiles:tiles.map(row=>row.join(''))}
  const map={...layer,layers:[layer],mission:'commander',gold:[0,0],limit:12,portals:[],loot:[],
    treasure:{...point(11,9),item:'phoenix'},recruits:[],veterans:[],spawns:[]}
  return M.newGame(M.chapters.push(map)-1,2026)
}
function tactical(s,side=0){
  const map=M.mapOf(s),turns=map.limit-s.round+Number(s.side<=side)
  const own=s.units.filter(u=>u.side===side),foes=s.units.filter(u=>u.side!==side)
  const values=new Map(s.units.map(u=>[u,M.strategyUnit(s,u)]))
  return M.strategyField(s,side,{map,own,foes,turns,unitValue:u=>values.get(u)})
}
const edge=s=>tactical(s)-tactical(s,1)
test('a healthy footguard sets the scale, wounds, SP, debuffs and recovery change its value',()=>{
  const s=field(),u=spawn(s,0,'infantry',4,4),v=spawn(s,1,'archer',4,5)
  const value=()=>M.strategyUnit(s,u)
  const healthy=value()
  assert.ok(healthy>=90&&healthy<=110)
  assert.equal(M.strategyUnit(s,{...u,hp:0}),0)
  assert.ok(M.strategyUnit(s,{...u,hp:10})<healthy)
  assert.ok(M.strategyUnit(s,{...u,gear:'lamellar'})>healthy)
  assert.ok(M.strategyUnit(s,{...u,gear:'keenlens'})>healthy)
  assert.ok(M.act(s,{kind:'end'}))
  assert.ok(M.act(s,{kind:'skill',id:v.id,skill:'mark',target:u.id}))
  assert.ok(value()<healthy)
  const m=spawn(s,0,'mage',3,4,{learned:['eclipse']})
  assert.ok(M.strategyUnit(s,m)>M.strategyUnit(s,{...m,sp:0}))
  const empty=field([[4,4,'v']])
  const wounded=spawn(empty,0,'infantry',4,4)
  wounded.hp=8
  assert.ok(tactical(empty)>0)
  empty.round=12
  assert.equal(tactical(empty),0)
})

test('all 38 recruitable base profiles use the same scale, including Dusk overrides',()=>{
  const s=field()
  let count=0
  for(let race=0;race<6;race++)for(const type of M.rosterFor(race)){
    const u=spawn(s,0,type,3,3)
    if(race===1)u.twilight=true
    u.hp=M.stats(u).hp
    assert.equal(M.clanOf(u),race)
    const material=M.strategyUnit(s,u)
    assert.ok(material>60&&material<170)
    assert.ok(material>M.strategyUnit(s,{...u,hp:Math.ceil(u.hp/2)}))
    s.units.pop()
    count++
  }
  assert.equal(count,38)
})

test('paid academy training, equipment and actual promotion all improve material',()=>{
  const s=M.createExpedition({seed:2026,mode:'city',sides:2})
  s.gold[0]=100
  for(const key in M.ecoStock(s))M.ecoStock(s)[key]=40
  const u=s.units.find(x=>!x.side&&x.type==='leader')
  const act=(op,type,more)=>assert.ok(M.act(s,{kind:'economy',op,type,...more}))
  const better=callback=>{
    const before=M.strategyUnit(s,u)
    callback()
    assert.ok(M.strategyUnit(s,u)>before)
    assert.ok(M.valid(s))
  }
  act('build','academy')
  better(()=>act('train','vigor',{id:u.id}))
  act('upgrade','academy',{branch:2,index:M.economy.plotIndex(s,'academy')})
  better(()=>act('train','focus',{id:u.id}))
  s.bag.prism=1
  const projected=M.strategyUnit(s,{...u,gear:'prism'})
  better(()=>assert.ok(M.act(s,{kind:'equip',id:u.id,item:'prism'})))
  assert.equal(projected,M.strategyUnit(s,u))
  u.xp=M.stats(u).xp
  better(()=>assert.ok(M.act(s,{kind:'promote',id:u.id,branch:1})))
})

test('ranged high ground improves pressure, forest and blocked sight reduce it',()=>{
  function line(cells){
    const s=field(cells)
    spawn(s,0,'archer',4,2)
    spawn(s,1,'infantry',4,5)
    return tactical(s)
  }
  const base=line([])
  assert.ok(line([[4,2,'h']])>base)
  assert.ok(line([[4,5,'f']])<base)
  assert.equal(line([[4,4,'m']]),0)
})

test('matchups, the second attacker and first strikes can change the sign of a local exchange',()=>{
  const s=field(),u=spawn(s,0,'infantry',4,4)
  spawn(s,1,'ironwall',4,5)
  assert.ok(edge(s)<0)
  s.units.shift()
  spawn(s,0,'mage',u.x,u.y-1)
  assert.ok(edge(s)>0)

  const h=field()
  spawn(h,0,'infantry',4,4)
  spawn(h,1,'infantry',4,5)
  const flank=spawn(h,0,'infantry',4,6)
  const pincer=tactical(h)
  Object.assign(flank,point(5,5))
  assert.ok(tactical(h)<pincer)

  const p=field(),line=spawn(p,1,'infantry',4,5),rider=spawn(p,0,'rider',4,6)
  line.hp=rider.hp=6
  assert.ok(M.forecast(p,rider,line,M.stats(rider).attacks[0]).first)
  const exposed=edge(p)
  rider.y=9
  assert.ok(edge(p)>exposed)
})

test('a ready lethal attack threatens a commander, a plume or a spent action removes that threat',()=>{
  const s=field(),v=spawn(s,1,'leader',4,5),u=spawn(s,0,'archer',4,2)
  v.hp=5
  const threat=tactical(s)
  assert.ok(threat>90)
  v.gear='phoenix'
  assert.ok(tactical(s)<threat*.5)
  delete v.gear
  const prior=M.strategyUnit(s,v)
  const fork=structuredClone(s)
  assert.ok(M.act(fork,{kind:'attack',id:u.id,target:v.id,attack:0}))
  assert.ok(!fork.units.find(t=>t.id===v.id)||M.strategyUnit(fork,fork.units.find(t=>t.id===v.id))<prior)
  u.acted=true
  s.round=12
  assert.equal(tactical(s),0)
})

test('hidden enemies and unknown dice do not affect public evaluations',()=>{
  const s=M.createExpedition({seed:2026,mode:'war',sides:2,fog:'all'})
  assert.ok(s.units.every(u=>!u.side||!M.explored(s,u)))
  const before=structuredClone(s)
  const score=edge(s)
  assert.ok(Number.isFinite(score))
  assert.deepEqual(s,before)
  for(const key of ['seed','rng'])Object.defineProperty(s,key,{get(){throw Error('Private stream')}})
  for(const u of s.units.filter(u=>u.side)){
    assert.equal(M.strategyUnit(s,u),0)
    u.hp=1
    u.gear='phoenix'
  }
  assert.equal(edge(s),score)
})

test('all six campaign opening rosters and all 72 chapters yield finite, read-only field values',()=>{
  for(const campaign of [undefined,'tide','grove','forge','sky','dusk']){
    for(let i=0;i<12;i++){
      const s=M.newGame(i,2026,[],{},undefined,undefined,1,3,campaign)
      const before=structuredClone(s)
      assert.ok(Number.isFinite(edge(s)))
      assert.deepEqual(s,before)
    }
  }
})
