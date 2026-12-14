import test from 'node:test'
import assert from 'node:assert/strict'
for (const file of ['campaign','tide-early','tide-middle','tide-finale','grove','forge','sky','dusk','dusk-early','dusk-middle','dusk-finale',
  'atlas-v2','legacy','units','creatures','abilities','heroes','studies','hero-ai','items','gear-advisor','pack-gear','scenarios','expeditions',
  'puzzles','economy','tactics','engine','operations','chronicles','tide','tide-ai','wild','missions','stories','library','transport','domains','world','fog-chapters','fog','super-invest'])
  await import('../games/mistvale/'+file+'.js')
const M=globalThis.MV
const opts={super:true,heroMode:'manual'}
const order=(op,type,details)=>({kind:'economy',op,type,...details})
const city=(cfg={})=>M.createExpedition({mode:'city',seed:74,sides:2,race:0,project:'either',...cfg})
const plan=(s,candidate={kind:'end'})=>M.superInvestment(s,opts,candidate)
function play(s,action){
  assert.ok(M.economy.quote(s,action),JSON.stringify(action))
  assert.ok(M.act(s,action))
}
function supply(s,n){
  for(const k of Object.keys(M.ecoStock(s)))M.ecoStock(s)[k]=n
}

test('compare the rare inputs of both charters before building the first prerequisite',()=>{
  for(const [gem,crystal,building,route] of [[9,0,'mill','trade'],[0,9,'quarry','beacon']]){
    const s=city()
    Object.assign(M.ecoStock(s),{gem,crystal})
    const old=structuredClone(s)
    const first=plan(s)
    assert.deepEqual(first.action,order('build',building))
    assert.deepEqual(plan(s),first)
    assert.deepEqual(s,old)
    assert.match(first.reason.zh,new RegExp(M.projects[route].stages[0].name.zh))
    assert.match(first.reason.en,new RegExp(M.projects[route].stages[0].name.en))
    play(s,first.action)
    const second=plan(s)
    assert.deepEqual(second.action,order('project',route))
    play(s,second.action)
    supply(s,100)
    for(let i=0;i<6&&M.projectLevel(s)<3;i++)play(s,plan(s).action)
    assert.equal(s.eco.projects[0].type,route)
    assert.equal(M.projectLevel(s),3)
    assert.ok(M.valid(JSON.parse(JSON.stringify(s))))
  }
})

test('reserve materials instead of training when income next turn unlocks a charter',()=>{
  const s=city({project:'trade'})
  play(s,order('build','mill'))
  play(s,order('build','academy'))
  s.gold[0]=0
  const train=order('train','vigor',{id:s.units[1].id})
  assert.ok(M.economy.quote(s,train))
  const chosen=plan(s,train)
  assert.equal(chosen.action,null)
  assert.ok(chosen.reserve.stone>=2)
  assert.match(chosen.reason.zh,/1 回合后完成驿道/)
  assert.deepEqual(M.superInvestmentCost(s),M.projects.trade.stages[0].cost)
  for(const [k,n] of Object.entries(M.economy.production(s)))if(k!=='gold')M.ecoStock(s)[k]+=n
  assert.deepEqual(plan(s).action,order('project','trade'))
})

test('capital choice tracks casualties, defensive pressure and surplus production',()=>{
  for(const type of ['haven','citadel','guild']){
    const s=city({mode:'war',race:1})
    play(s,order('build','academy'))
    supply(s,type==='guild'?50:10)
    if(type==='haven')for(const u of s.units.filter(u=>!u.side))u.hp=8
    if(type==='citadel'){
      Object.assign(s.units.find(u=>u.side===1),{x:s.units[0].x+1,y:s.units[0].y})
      const recruit={kind:'recruit',type:'archer',...M.recruitCells(s)[0]}
      assert.equal(plan(s,recruit),null)
    }
    const pick=plan(s)
    assert.deepEqual(pick.action,order('capital',type,{level:2}))
    play(s,pick.action)
  }
})

test('honor per-turn build limits and leave hero training to the player',()=>{
  const s=city({mode:'war',townLimits:{build:1}})
  play(s,order('build','academy'))
  assert.equal(M.townBlocked(s,'build'),'build')
  assert.equal(plan(s),null)
  supply(s,50)
  s.units[1].hp=7
  const train=order('train','vigor',{id:s.units[0].id})
  const chosen=plan(s,train)
  assert.deepEqual(chosen.action,order('train','vigor',{id:s.units[1].id}))
  play(s,chosen.action)
  assert.equal(s.units[1].hp,15)
  assert.ok(!s.units[0].training)
})

test('respect scripted chapters, opening deployments and ordinary AI',()=>{
  const s=M.startBook('dusk',0,1,2026)
  assert.equal(plan(s),null)
  s.round=4
  const a=plan(s)
  assert.equal(a.action.type,'duskCrypt')
  assert.match(a.reason.zh,/夜晚/)
  const works=M.startBook('dusk',4,1,2026)
  works.round=4
  assert.equal(plan(works),null)
  assert.equal(M.superInvestmentCost(works),null)
  assert.equal(M.superInvestment(s,{},a.action),null)
  s.side=1
  assert.equal(plan(s),null)
})

test('purchase the missing gem once and put it into the locked project',()=>{
  const s=city({project:'trade'})
  Object.assign(M.ecoStock(s),{wood:20,stone:20,gem:2})
  play(s,order('build','mill'))
  play(s,order('project','trade'))
  play(s,order('build','market'))
  assert.equal(M.ecoStock(s).gem,1)
  const first=plan(s)
  assert.deepEqual(first.action,order('buy','gem',{amount:1}))
  // The port consumes two gems and the academy another two. One is in
  // storage, so recruitment cannot use the price of the other three.
  assert.match(first.reason.en,/Follow with Academy/)
  assert.equal(first.reserve.gem,1)
  assert.equal(first.reserve.gold,3*M.economy.prices(s,'gem').buy)
  play(s,first.action)
  const second=plan(s)
  assert.deepEqual(second.action,order('project','trade'))
  play(s,second.action)
  assert.equal(M.projectLevel(s),2)
  assert.equal(M.ecoStock(s).gem,0)
})

test('deduct future income only once when reserving merchant payments across turns',()=>{
  const s=city({project:'trade',townLimits:{actions:3}})
  Object.assign(M.ecoStock(s),{wood:20,stone:20,gem:1})
  play(s,order('build','mill'))
  play(s,order('project','trade'))
  play(s,order('build','market'))
  const pending=plan(s,order('build','quarry'))
  assert.equal(pending.action,null)
  assert.match(pending.reason.zh,/1 回合后完成河港/)
  const bill=2*M.economy.prices(s,'gem').buy
  assert.ok(bill>M.income(s))
  assert.equal(pending.reserve.gold,bill-M.income(s))
  assert.equal(pending.reserve.gem,undefined)
})

test('training uses a spare action only after protecting both steps of today’s plan',()=>{
  for(const actions of [2,3,4]){
    const s=city({townLimits:{actions}})
    play(s,order('build','academy'))
    supply(s,50)
    s.units[1].hp=7
    const train=order('train','vigor',{id:s.units[1].id})
    assert.ok(M.economy.quote(s,train))
    const chosen=plan(s,train)
    // With one or two slots the market and charter take priority. With
    // three, the injured soldier receives training without delaying either.
    assert.deepEqual(chosen.action,actions===4?train:order('build','market'))
    play(s,chosen.action)
  }
})

test('avoid pure income investments on the last battle turn',()=>{
  const s=city({mode:'war',race:2})
  s.round=M.mapOf(s).limit
  const mill=order('build','mill')
  assert.ok(M.economy.quote(s,mill))
  assert.equal(plan(s,mill).action,null)
})
