import assert from 'node:assert/strict'
import test from 'node:test'

for(const name of ['campaign','tide-early','tide-middle','tide-finale','grove','forge','sky','dusk',
  'dusk-early','dusk-middle','dusk-finale','atlas-v2','legacy','units','creatures','abilities','heroes',
  'studies','hero-ai','items','gear-advisor','pack-gear','scenarios','expeditions','puzzles','economy',
  'tactics','engine','operations','chronicles','tide','tide-ai','wild','missions','stories','library',
  'transport','domains','world','fog-chapters','fog','super-invest','super-economy'])
  await import('../games/mistvale/'+name+'.js')
const M=globalThis.MV
const orders={style:'balanced',heroMode:'full',focus:0,super:true}
const game=(options={})=>M.createExpedition({seed:2026,race:0,mode:'war',sides:2,...options})
const recruit=s=>({kind:'recruit',type:M.recruitTypes(s)[0],...M.recruitCells(s)[0]})
const end={kind:'end'}
function play(s,a){
  assert.ok(M.act(s,a),JSON.stringify(a))
  assert.ok(M.valid(JSON.parse(JSON.stringify(s))),JSON.stringify(a))
}
function decide(s,ordinary=end){
  const before=structuredClone(s)
  const a=M.superEconomy(s,orders,ordinary)
  assert.deepEqual(s,before)
  return a
}
function setOpposition(s,type){
  for(const v of s.units.filter(u=>u.side&&u.type!=='leader')){
    delete v.twilight
    Object.assign(v,M.twilightUnit(s,{type,side:v.side}))
    const rank=M.stats(v)
    Object.assign(v,{hp:rank.hp,mp:rank.mp})
  }
  assert.ok(M.valid(s))
}

test('the same treasury pays for different counters when the scouted front changes',()=>{
  for(const [race,enemy,answer] of [[0,'falcon','archer'],[0,'ironwall','mage'],[1,'ironwall','wispwing'],
    [2,'ironwall','rootcaller'],[3,'falcon','boltguard'],[4,'falcon','reefbow'],[5,'ironwall','tempest']]){
    const s=game({race})
    setOpposition(s,enemy)
    const a=decide(s,recruit(s)),gold=s.gold[0]
    assert.equal(a.type,answer)
    play(s,a)
    const u=s.units.at(-1)
    assert.equal(u.type,answer)
    assert.ok(u.acted&&u.mp===0)
    assert.equal(s.gold[0],gold-M.stats(u).cost)
  }
})

test('the economic advisor ignores an unscouted army and never takes over an opponent',()=>{
  const s=game({fog:'all'})
  assert.ok(s.units.every(u=>!u.side||!M.explored(s,u)))
  const suggestion=decide(s,recruit(s))
  setOpposition(s,'falcon')
  assert.deepEqual(decide(s,recruit(s)),suggestion)
  setOpposition(s,'ironwall')
  assert.deepEqual(decide(s,recruit(s)),suggestion)
  assert.equal(M.superEconomy(s,{...orders,super:false},recruit(s)),null)
  play(s,end)
  assert.equal(s.side,1)
  assert.equal(decide(s),null)
})

test('an unfunded trade road sends a collector to timber and gains recurring income',()=>{
  const s=game({mode:'city',seed:2027,project:'trade'})
  s.eco.stocks[0].wood=0
  const first=decide(s),p=M.ecoInspect(s,first)
  assert.equal(p.type,'wood')
  assert.equal(p.kind,'node')
  const before=M.economy.production(s).wood
  play(s,first)
  assert.equal(M.economy.production(s).wood,before+p.amount)
  assert.equal(M.ecoInspect(s,p).side,0)
  assert.notDeepEqual(decide(s),first)
})

test('the route planner can reserve gold before asking which recruit fits the front',()=>{
  const s=game()
  setOpposition(s,'falcon')
  assert.equal(M.superRecruit(s,orders,null,{budget:11}),null)
  const a=M.superRecruit(s,orders,null,{budget:12})
  assert.equal(a.type,'infantry')
  play(s,a)
  assert.equal(M.superRecruit(s,orders,null,{budget:500})?.type,'archer')
})

test('one emergency sale finances a real defender without a buy/sell cycle',()=>{
  const s=game()
  s.gold[0]=11
  Object.assign(s.units.find(v=>v.side&&v.type==='rider'),{x:6,y:2})
  const offer=decide(s)
  assert.equal(offer.op,'sell')
  const before=M.ecoStock(s)[offer.type]
  play(s,offer)
  assert.equal(M.ecoStock(s)[offer.type],before-offer.amount)
  const levy=decide(s,recruit(s))
  assert.equal(levy.type,'infantry')
  play(s,levy)
  assert.equal(s.gold[0],0)
  assert.notEqual(decide(s)?.op,'sell')
})

test('funding a palisade on an exposed timber camp prevents the approaching rider from taking it',()=>{
  const s=game()
  const node={x:0,y:4,z:0}
  play(s,{kind:'move',id:3,...node})
  play(s,{kind:'move',id:3,x:1,y:4})
  const rider=s.units.find(v=>v.side&&v.type==='rider')
  Object.assign(rider,{x:0,y:3,hp:7})
  const a=decide(s)
  assert.equal(a.op,'fortify')
  play(s,a)
  assert.equal(M.defensePreview(s,rider,node).failed,true)
  play(s,end)
  play(s,{kind:'move',id:rider.id,...node})
  assert.equal(M.ecoInspect(s,node).side,0)
  assert.ok(!s.units.includes(rider))
})

test('stockpiling reduces marginal gains and never forces collection from a surplus site',()=>{
  const s=game({mode:'city',seed:2027,project:'trade'})
  const u=s.units[1],wood=M.mapOf(s).economy.sources.find(p=>p.type==='wood')
  const normal=M.superSiteValue(s,u,wood)
  s.eco.stocks[0].wood=0
  const short=M.superSiteValue(s,u,wood)
  assert.ok(short>normal)
  assert.ok(short>M.superSiteValues(s,{})(u,wood))
  for(const type in s.eco.stocks[0])s.eco.stocks[0][type]=99999
  s.gold[0]=99999
  assert.ok(M.superSiteValue(s,u,wood)<.1)
  assert.equal(decide(s),null)
})

test('only remaining payments count, but a cache is still collected on the last turn',()=>{
  const s=game(),u=s.units[2],map=M.mapOf(s)
  const village=map.economy.villages[0],cache=s.eco.caches[0]
  const full=M.superSiteValue(s,u,village),immediate=M.superSiteValue(s,u,cache)
  s.round=map.limit-1
  const once=M.superSiteValue(s,u,village)
  assert.ok(once>0&&once<full)
  s.round++
  assert.equal(M.superSiteValue(s,u,village),0)
  assert.equal(M.superSiteValue(s,u,cache),immediate)
  s.villages[M.villageKey(village)]=1
  assert.ok(M.superSiteValue(s,u,village)>0)
  s.villages[M.villageKey(village)]=0
  assert.equal(M.superSiteValue(s,u,village),0)
})

test('a raid denies the current workshop tier and yields only the captured first tier',()=>{
  const s=game(),u=s.units[2],map=M.mapOf(s)
  const i=map.economy.plots.findIndex(p=>p.type==='market'&&p.home===1)
  const p=map.economy.plots[i]
  assert.equal(M.superSiteValue(s,u,p),0)
  s.eco.sites[i]={side:1,type:'market',level:1,branch:0}
  const low=M.superSiteValue(s,u,p)
  s.eco.sites[i]={side:1,type:'market',level:4,branch:1}
  const before=structuredClone(s)
  const high=M.superSiteValue(s,u,p)
  assert.ok(high>low&&high<=26)
  assert.deepEqual(s,before)
  s.eco.sites[i].side=0
  assert.equal(M.superSiteValue(s,u,p),0)
})

test('site scoring is local to the explored area and handles old mine villages',()=>{
  const s=game({fog:'all'}),u=s.units[2]
  const secret=M.mapOf(s).economy.sources.find(p=>!M.explored(s,p))
  assert.ok(secret)
  assert.equal(M.superSiteValue(s,u,secret),0)
  const p={x:0,y:4,z:0}
  assert.ok(M.superSiteValue(s,u,p)>0)
  play(s,{kind:'move',id:u.id,...p})
  assert.equal(M.superSiteValue(s,u,p),0)
  const classic=M.startClassic(5,1,2026)
  const [neutral,,enemy]=M.mapOf(classic).landmarks
  const value=M.superSiteValues(classic)
  const v=classic.units[0]
  assert.ok(value(v,enemy)>value(v,neutral)&&value(v,neutral)>0)
  assert.equal(value(v,v),0)
})

test('capturing a harvest domain increases the marginal income of its downstream villages',()=>{
  const s=game({mode:'city',frontier:'all'})
  const map=M.mapOf(s),tree=map.sanctums[0],u=s.units[1]
  const village=map.economy.villages.find(v=>M.distance(v,tree)<=4)
  const standalone=M.superSiteValue(s,u,village)
  play(s,{...tree,kind:'move',id:4})
  assert.ok(M.superSiteValue(s,u,village)>standalone)
  const before=M.income(s)
  play(s,{...village,kind:'move',id:u.id})
  assert.equal(M.income(s)-before,4)
  assert.equal(M.superSiteValue(s,u,village),0)
})

test('every campaign opening can price its visible holdings and preview an affordable recruit',()=>{
  for(const id of ['classic','tide',...Object.keys(M.books)])for(let chapter=0;chapter<12;chapter++){
    const s=id==='classic'?M.startClassic(chapter,1,2026):id==='tide'?M.startTide(chapter,1,2026):
      M.startBook(id,chapter,1,2026)
    const before=structuredClone(s),map=M.mapOf(s)
    const price=M.superSiteValues(s),u=s.units.find(v=>!v.side)
    for(const p of [...M.townSites(s),...map.sanctums??[],...map.landmarks??[]]){
      const value=price(u,p)
      assert.ok(Number.isFinite(value)&&value>=0&&value<=26)
      if(!M.explored(s,p)||p.side===0)assert.equal(value,0)
    }
    const a=M.superRecruit(s,orders)
    assert.deepEqual(s,before)
    if(a)play(s,a)
  }
})

test('a three-round handoff with full fog pays for a beacon without exceeding map limits',()=>{
  const s=game({mode:'city',project:'beacon',fog:'all',townLimits:{actions:3,trade:1,build:1}})
  const normal={...orders,super:false}
  for(let i=0;s.phase==='playing'&&s.round<=3;i++){
    assert.ok(i<360,'handoff stalled')
    const ordinary=M.ai(s,s.side?undefined:normal)
    const choice=decide(s,ordinary)
    play(s,choice??ordinary)
    const counts=M.townCounts(s)
    assert.ok(counts.actions<=3&&counts.trade<=1&&counts.build<=1)
  }
  assert.equal(s.round,4)
  assert.ok(M.projectLevel(s)>0)
  assert.equal(s.eco.projects[0].type,'beacon')
})
