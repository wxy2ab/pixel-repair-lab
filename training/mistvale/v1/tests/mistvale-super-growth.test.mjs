import test from 'node:test'
import assert from 'node:assert/strict'

for (const file of ['campaign','legacy','units','creatures','abilities','heroes','studies','hero-ai','items',
  'scenarios','expeditions','puzzles','economy','tactics','engine','operations','wild','missions','stories','library','fog','super-growth']) {
  await import('../games/mistvale/' + file + '.js')
}
const M=globalThis.MV
const full={super:true,heroMode:'full',style:'balanced'}
const game=()=>M.newGame(0,2026)
const lord=s=>s.units.find(u=>!u.side&&u.type==='leader')
function decide(s,candidate,orders=full){
  const before=structuredClone(s),choice=M.superGrowth(s,orders,candidate)
  assert.deepEqual(s,before)
  if(choice)assert.ok(choice.reason.zh&&choice.reason.en)
  return choice
}
function play(s,candidate){
  assert.ok(M.act(s,candidate))
  assert.ok(M.valid(structuredClone(s)))
}

test('a borrowed bow and an extra hex of range allow the lord to hit a target on the hill',()=>{
  const s=game(),u=lord(s),enemy=s.units.find(v=>v.side&&v.type==='infantry')
  u.hero={id:'regent',level:18,xp:0,talents:{footwork:1,stride:1,insight:1},bond:{type:'archer',branch:0}}
  u.hp=M.stats(u).hp
  const candidate=M.heroAI(s,full)
  assert.equal(candidate.kind,'talent')
  const distant=decide(s,candidate)
  assert.notEqual(distant.action.talent,'farshot')
  Object.assign(enemy,{x:6,y:6})
  const {w,h}=M.mapOf(s),mask=Array(w*h).fill('0')
  mask[enemy.y*w+enemy.x]='1'
  assert.deepEqual(decide({...s,fog:[mask.join('')]},candidate),distant)
  assert.equal(M.preview(s,u.id,enemy.id,0),null)
  assert.equal(decide(s,candidate,{...full,super:false}),null)
  assert.equal(decide(s,candidate,{...full,heroMode:'manual'}),null)
  const {action}=decide(s,candidate,{...full,heroMode:'assist'})
  assert.equal(action.talent,'farshot')
  assert.deepEqual(M.heroAI(s,full),candidate)
  play(s,action)
  assert.ok(M.preview(s,u.id,enemy.id,0))
})

test('promotion compares weapon hit count against defense and fills a healing gap',()=>{
  const s=game(),u=lord(s),guard=s.units[1]
  guard.xp=M.stats(guard).xp
  const promote={kind:'promote',id:guard.id,branch:1}
  assert.equal(decide(s,promote).action.branch,1)
  s.bag.emberseal=1
  play(s,{kind:'equip',item:'emberseal',id:guard.id})
  const rapid=decide(s,promote).action
  assert.equal(rapid.branch,2)
  play(s,rapid)
  assert.equal(M.stats(guard).attacks[0].strikes,5)
  u.xp=M.stats(u).xp
  const leader={...promote,id:u.id}
  assert.equal(decide(s,leader).action.branch,1)
  s.units=s.units.filter(v=>v.type!=='priest')
  guard.hp-=12
  const heal=decide(s,leader).action
  assert.equal(heal.branch,2)
  assert.equal(decide(s,leader,{...full,heroMode:'manual'}),null)
  play(s,heal)
  assert.ok(M.stats(u).heal)
})

test('a strategic reserve covers hall, recruitment, training and gear but never blocks a free level',t=>{
  const s=game(),u=lord(s)
  s.gold[0]=400
  for(const key in M.ecoStock(s))M.ecoStock(s)[key]=100
  const hold={gold:s.gold[0],wood:M.ecoStock(s).wood}
  t.after(()=>{delete M.superInvestmentCost})
  M.superInvestmentCost=()=>hold
  const hall={kind:'economy',op:'build',type:'hall'}
  assert.equal(decide(s,hall).action,null)
  play(s,hall)
  const recruit=M.heroAI(s,full)
  assert.equal(recruit.kind,'hireHero')
  assert.equal(decide(s,recruit).action,null)
  const lesson=M.studyList(s,u).find(k=>!k.reason)
  assert.equal(decide(s,{kind:'learn',id:u.id,skill:lesson.id}).action,null)
  const armory={...hall,type:'armory'}
  assert.equal(decide(s,armory).action,null)
  play(s,armory)
  assert.equal(decide(s,{kind:'economy',op:'craft',type:'oathblade'}).action,null)
  const level={kind:'levelHero',id:u.id,method:'resources'}
  hold.gold=0
  hold.wood=M.ecoStock(s).wood
  assert.equal(decide(s,level).action,null)
  assert.equal(decide(s,level,{...full,heroMode:'assist'}),null)
  M.gainHeroXP(u,8)
  const free={...level,method:'xp'}
  assert.equal(decide(s,free),null)
  play(s,free)
  hold.wood=1
  assert.equal(decide(s,level),null)
  play(s,level)
})

