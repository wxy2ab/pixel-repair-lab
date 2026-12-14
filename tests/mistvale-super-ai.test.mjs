import test from 'node:test'
import assert from 'node:assert/strict'

for(const file of ['campaign','tide-early','tide-middle','tide-finale','grove','forge','sky','dusk',
  'dusk-early','dusk-middle','dusk-finale','atlas-v2','legacy','units','creatures','abilities','heroes',
  'studies','hero-ai','items','gear-advisor','pack-gear','scenarios','expeditions','puzzles','economy',
  'tactics','engine','operations','chronicles','tide','tide-ai','wild','missions','stories','library',
  'transport','domains','world','fog-chapters','fog','super-items','super-economy','super-invest','super-growth','budget-weights','super-budget','duel-weights','super-duel','campaign-policy','search-weights','super-search','super-ai']){
  await import('../games/mistvale/'+file+'.js')
}
const M=globalThis.MV
const standard={style:'balanced',focus:0,heroMode:'assist'}
const enhanced={...standard,super:true}
function arena(own,rivals,land=[]){
  const rows=Array.from({length:13},()=>Array(15).fill('.'))
  for(const [x,y,t] of land)rows[y][x]=t
  const tiles=rows.map(r=>r.join(''))
  const team=(side,army)=>army.map(([type,x,y])=>({x,y,z:0,side,type}))
  const chapter=M.chapters.push({w:15,h:13,tiles,layers:[{z:0,tiles,w:15,h:13}],
    mission:'commander',gold:[0,0],limit:12,portals:[],loot:[],veterans:[],recruits:[],
    treasure:{x:0,y:12,z:0,item:'crown'},spawns:[
      ...team(0,[['leader',0,0],...own]),...team(1,[['leader',14,12],...rivals])],
  })-1
  const s=M.newGame(chapter,2026)
  for(const u of s.units)if(u.type==='leader')u.acted=true
  return s
}

test('super planning is player-only, opt-in, repeatable and does not advance combat or exploration',()=>{
  for(const s of [M.startClassic(0,1,2026),M.createExpedition({mode:'city',seed:329,race:1,sides:3,fog:'all'})]){
    const old=structuredClone(s)
    assert.deepEqual(M.ai(s,standard),M.standardAI(s,standard))
    assert.deepEqual(M.ai(s,{...standard,super:false}),M.ai(s,standard))
    const result=M.superPlan(s,enhanced)
    assert.deepEqual(M.ai(s,enhanced),result.action)
    assert.deepEqual(M.superPlan(s,enhanced),result)
    assert.ok(result.reason.zh&&result.reason.en)
    assert.deepEqual(s,old)
    assert.ok(M.act(s,{kind:'end'}))
    assert.equal(s.side,1)
    assert.deepEqual(M.ai(s,enhanced),M.standardAI(s,enhanced))
  }
})

test('a forest firing position trades a hill bonus for protection from crossfire',()=>{
  const s=arena([['archer',4,6]],[['infantry',8,6],['ironwall',9,9],['ironwall',10,9]],
    [[6,6,'h'],[6,5,'f'],[6,7,'h'],[5,6,'f']])
  const first=M.ai(s,standard),pick=M.superPlan(s,enhanced)
  assert.equal(M.atLayer(s,0).tiles[first.y][first.x],'h')
  assert.equal(M.atLayer(s,0).tiles[pick.action.y][pick.action.x],'f')
  assert.match(pick.reason.zh,/1 名敌人/)
  assert.ok(M.act(s,pick.action))
  const a=M.ai(s,enhanced)
  assert.equal(a.kind,'attack')
  assert.equal(a.target,s.units.find(v=>v.type==='infantry').id)
  assert.ok(M.act(s,a))
})

test('a dual attack unit chooses magic against plate but a physical strike against a rider',()=>{
  for(const [enemy,i] of [['ironwall',1],['rider',0],['turtle',1]]){
    const s=arena([['lamplancer',5,6]],[[enemy,6,6]])
    delete s.eco
    s.units[1].mp=0
    const a=M.ai(s,enhanced)
    assert.equal(a.kind,'attack')
    assert.equal(a.attack,i)
    assert.ok(M.act(s,a))
  }
})

test('a detour that paid early is declined on the last round even when standard AI still proposes it',()=>{
  for(const round of [1,12]){
    const s=arena([['infantry',4,6]],[['infantry',14,6]],[[4,5,'v']])
    delete s.eco
    s.round=round
    const a=M.ai(s,standard)
    assert.deepEqual([a.x,a.y],[4,5])
    const {action,trip}=M.superPlan(s,enhanced)
    assert.equal(trip.take,round===1)
    if(round===1){
      assert.ok(trip.income>trip.cost)
      assert.deepEqual(action,a)
    }else{
      assert.equal(trip.income,0)
      assert.ok(trip.cost>0)
      assert.notDeepEqual(action,a)
      assert.equal(action.kind,'move')
    }
    assert.ok(M.act(s,action))
  }
})

test('the same cloak is picked up with spare movement but left under enemy crossfire',()=>{
  for(const x of [13,11]){
    const s=arena([['infantry',4,6]],[['infantry',x,6],['archer',x,7],['ironwall',x,5]])
    delete s.eco
    s.units[1].mp=2
    const p={x:6,y:6,z:0,item:'cloak'}
    M.mapOf(s).loot.push(p)
    const {trip,action}=M.superPlan(s,enhanced)
    assert.ok(trip.goods>0)
    assert.equal(trip.take,x===13)
    assert.equal(trip.take,trip.gain>trip.cost)
    assert.equal(action.kind,x===13?'move':'end')
    assert.ok(M.act(s,action))
    assert.equal(!!s.bag.cloak,trip.take)
  }
})

test('a courier can share supplies with two runners before handing off the message',()=>{
  const s=M.startTide(2,1,2027)
  const commands=[]
  for(let i=0;i<5;i++){
    const a=M.ai(s,enhanced)
    commands.push(a)
    assert.ok(M.act(s,a))
    assert.ok(M.valid(s))
  }
  assert.deepEqual(commands.map(c=>c.item??c.kind),['move','boots','move','cloak','move'])
  assert.notEqual(commands[1].id,commands[3].id)
  assert.equal(commands[3].id,commands[4].id)
})

test('saving for an upgrade uses surplus gold to reinforce and preserves both steps of the budget',t=>{
  // Exercise the two-step branch independently of the learned branch selector.
  t.mock.method(M,'fieldBudget',()=>null)
  const s=M.createExpedition({mode:'war',seed:2030,sides:3,buildings:3,size:1,richness:2,
    length:1,project:'off',victory:'leaders',difficulty:1,frontier:'all',fog:'partial'})
  const purchases=[]
  for(let i=0;i<20&&!s.side;i++){
    const p=M.superPlan(s,enhanced)
    assert.ok(M.act(s,p.action))
    if(p.action.kind!=='recruit'||!p.reserve)continue
    const funds={...M.ecoStock(s),gold:s.gold[0]}
    for(const [k,n] of Object.entries(p.reserve))assert.ok(funds[k]>=n,k)
    purchases.push(p.action.type)
    assert.match(p.reason.zh,/余款补兵/)
  }
  assert.ok(purchases.length>=2)
  assert.ok(M.valid(s))
})

import {drill} from '../scripts/mistvale-budget-drills.mjs'

test('economic drills progress from one village to a ford to multi-faction expeditions',()=>{
  for(const stage of [0,1,2]){
    const seed=80+stage*20
    const s=drill(M,seed,stage),m=M.mapOf(s)
    assert.ok(M.valid(s))
    if(stage===0){
      assert.deepEqual([m.w,m.h,s.units.length],[9,7,4])
      assert.equal(m.economy.villages.length,1)
      assert.equal(new Set(m.deposits.map(p=>p[0])).size,1)
    }else if(stage===1){
      assert.deepEqual([m.w,m.h,s.units.length],[13,9,8])
      assert.equal(m.tiles[4][6],'b')
      assert.ok(m.tiles.join('').includes('hwh')&&m.tiles.join('').includes('fwf'))
    }else assert.ok(m.w>13)
    let steps=0
    while(steps++<120&&s.round<2&&s.phase==='playing'){
      const a=M.ai(s,s.side?undefined:enhanced)
      assert.ok(M.act(s,a),JSON.stringify(a))
    }
    assert.ok(steps<120&&M.valid(s))
  }
})

test('the budget policy reads only public observations and honors commitments',()=>{
  const s=M.createExpedition({seed:332,race:1,sides:4,difficulty:2,mode:'war',fog:'all'})
  const w=M.budgetWeights
  const campaign=M.startClassic(0,1,2026)
  assert.equal(w.length,M.budgetFeatures(s).length)
  const before=M.budgetValue(s,w)
  const hidden=s.units.filter(v=>v.side&&!M.explored(s,v))
  assert.ok(hidden.length)
  for(const v of hidden)v.hp=1
  s.rng+=2
  assert.equal(M.budgetValue(s,w),before)
  const action={kind:'economy',op:'build',type:'mill'}
  assert.equal(M.fieldBudget(campaign,enhanced,action),null)
  assert.equal(M.fieldBudget(s,standard,action),null)
  assert.equal(M.fieldBudget(M.createExpedition({seed:85,mode:'city',project:'trade'}),enhanced,action),null)
  assert.equal(M.fieldBudget(s,enhanced,{kind:'economy',op:'train',type:'vigor',id:s.units[0].id}),null)
  assert.equal(M.fieldBudget(s,enhanced,{kind:'domain',index:0}),null)
  assert.ok(Number.isFinite(before))
})

test('the budget release gate is respected as a town grows, with legal orders throughout',t=>{
  // The same stock and lack of production make the opening mill valuable
  // across many maps. Include subsequent decisions after it starts paying.
  const branches=new Set()
  const evaluate=M.fieldBudget
  t.mock.method(M,'fieldBudget',(s,orders,a,route,w)=>{
    if(M.budgetEnabled===false)assert.equal(w,M.fieldModels.budget)
    const result=evaluate(s,orders,a,route,w)
    if(M.optionalBudget(s,orders,a)&&route.goal)branches.add(!!result)
    return result
  })
  const s=M.createExpedition({seed:48152,mode:'war',sides:3,size:0,difficulty:1,race:1,project:'off'})
  for(let steps=0;steps<160&&s.round<=3&&s.phase==='playing';steps++){
    const before=structuredClone(s)
    const a=M.ai(s,s.side?undefined:enhanced)
    assert.deepEqual(s,before)
    assert.ok(M.act(s,a),JSON.stringify(a))
    assert.ok(M.valid(s))
  }
  assert.equal(branches.size,2)
})

test('the learned budget cannot undo the last-turn veto on pure production',()=>{
  const s=M.createExpedition({mode:'war',seed:74,sides:2,race:2})
  s.round=M.mapOf(s).limit
  const mill={kind:'economy',op:'build',type:'mill'}
  const route=M.superInvestment(s,enhanced,mill)
  assert.equal(route.action,null)
  const original=M.budgetWeights
  try{
    M.budgetWeights=Object.freeze(M.budgetFeatures(s,mill,route).map((_,i)=>i===0?1:0))
    assert.equal(M.fieldBudget(s,enhanced,mill,route),null)
  }finally{M.budgetWeights=original}
})
