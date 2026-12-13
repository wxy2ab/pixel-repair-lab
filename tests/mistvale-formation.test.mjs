import test from 'node:test'
import assert from 'node:assert/strict'
for(const file of ['campaign','units','creatures','abilities','heroes','studies','items','engine','formation'])
  await import('../games/mistvale/'+file+'.js')
const M=globalThis.MV
const model=(type,x,y,side=0,branch=0)=>({type,x,y,side,branch})
const setup=(type,other,d=1,from='.',to='.',extra=[])=>{
  const tiles=Array.from({length:11},()=>Array(11).fill('.'))
  tiles[2][4]=from
  tiles[2+d][4]=to
  const chapter=M.chapters.push({w:11,h:11,tiles:tiles.map(r=>r.join('')),mission:'commander',
    gold:[0,0],limit:10,portals:[],loot:[],recruits:[],treasure:{x:1,y:4},
    spawns:[model(type,4,2),model(other,4,2+d,1),...extra,model('leader',0,0),model('leader',10,10,1)],
  })-1
  const s=M.newGame(chapter,7)
  assert.ok(M.valid(s))
  return s
}
const length=M.chapters.length
test.after(()=>M.chapters.splice(length))
const effect=(a,name)=>a?.tactics.find(t=>t.label.zh===name)?.percent??0
const preview=s=>M.preview(s,1,2,0)
const strike={kind:'attack',id:1,target:2,attack:0}

test('the formation table gives every defense a weakness and every school an unfavorable target',()=>{
  for(const role of Object.keys(M.roles)){
    assert.ok(Object.values(M.counters).some(row=>row[role]>0),role)
    // The commander is vulnerable to magic and has no innate resistance.
    if(role!=='lord') assert.ok(Object.values(M.counters).some(row=>row[role]<0),role)
    assert.ok(Object.values(M.counters[role]).some(n=>n>0),role)
    assert.ok(Object.values(M.counters[role]).some(n=>n<0),role)
  }
  const s=setup('rider','infantry')
  assert.equal(preview(s).first.zh,'列阵拒冲')
  assert.equal(preview(s).defender.counter,40)
  assert.equal(M.act(s,strike)[0].id,2)
})

test('a line holds the crossing until a spent melee ally flanks it, including odd-column diagonals',()=>{
  const s=setup('infantry','infantry',1,'.','b',[model('infantry',5,3)])
  const alone=preview(s)
  assert.equal(alone.first.zh,'据险先击')
  assert.equal(effect(alone.attacker,'隘口固守'),-20)
  const [a,b,helper]=s.units
  Object.assign(helper,{x:4,y:4,acted:true,mp:0})
  const surrounded=preview(s)
  assert.equal(surrounded.first,null)
  assert.equal(effect(surrounded.attacker,'两面夹击'),30)
  assert.equal(effect(surrounded.defender,'腹背受敌'),-20)
  assert.equal(effect(surrounded.attacker,'隘口固守'),0)
  assert.equal(M.act(s,strike)[0].id,a.id)
  for(const x of [4,5]){
    const target={...b,x,y:4}
    const ring=M.neighbors(x,4)
    for(const [i,p] of ring.entries())for(const [j,q] of ring.entries()){
      const hit=M.pincerPartner({...a,...p},target,[{...helper,...q}])
      assert.equal(!!hit,Math.abs(i-j)===3)
    }
  }
  assert.ok(!M.pincerPartner(a,b,[{...helper,z:1}]))
  assert.ok(!M.pincerPartner(a,b,[{...helper,side:2}]))
  assert.ok(!M.pincerPartner(a,b,[{...helper,id:a.id}]))
})

test('only a true frontal guard screens arrows, not magic, and the overlay ignores a vacated square',()=>{
  const s=setup('archer','mage',3,'h','f',[model('infantry',4,4,1)])
  const [archer,foe,guard]=s.units
  const hit=preview(s).attacker
  assert.equal(effect(hit,'前排掩护'),-25)
  assert.equal(effect(hit,'居高临下'),12)
  assert.equal(effect(hit,'林冠遮蔽'),-15)
  const mage={...archer,type:'mage',branch:1}
  const spell=M.forecast(s,mage,foe,M.stats(mage).attacks.find(a=>a.magic)).attacker
  assert.equal(effect(spell,'前排掩护'),0)
  assert.equal(effect(spell,'林冠遮蔽'),0)
  guard.y=6
  assert.ok(!M.canScreen(archer,foe,guard))
  assert.ok(preview(s).attacker.damage>hit.damage)
  guard.y=4
  guard.side=2
  assert.equal(effect(preview(s).attacker,'前排掩护'),0)
  const cross=setup('infantry','infantry',1,'.','b')
  const [u,v]=cross.units
  const moved={...u,y:4}
  assert.equal(effect(M.forecast(cross,moved,v,M.stats(u).attacks[0]).attacker,'两面夹击'),0)
})

test('forest ambush and cross-river attacks require the right troops and terrain',()=>{
  const forest=preview(setup('infantry','groveblade',1,'.','f'))
  assert.equal(forest.first.zh,'林中伏击')
  assert.equal(effect(forest.defender,'林间突袭'),20)
  assert.equal(preview(setup('archer','groveblade',2,'.','f')).first,null)
  assert.equal(effect(preview(setup('tidelance','infantry',1,'w','b')).attacker,'水路奇袭'),20)
  assert.equal(effect(preview(setup('rider','archer')).attacker,'追击孤军'),15)
  assert.equal(effect(preview(setup('rider','archer',1,'.','.',[model('infantry',4,4,1)])).attacker,'追击孤军'),0)
})

test('first strike odds stop at death or revival and account for separate miss streaks without rolling',()=>{
  const s=setup('infantry','infantry',1,'.','c')
  const [u,v]=s.units
  u.hp=v.hp=1
  const before=structuredClone(s),odds=preview(s)
  const risk=M.exchangeOdds(u,v,odds)
  const a=odds.attacker.chance/100,d=odds.defender.chance/100
  const secondD=Math.min(1,d+.2)
  const bothMiss=(1-d)*(1-a)
  const close=(x,y)=>assert.ok(Math.abs(x-y)<1e-9,x+' / '+y)
  // Both hit chances after a miss are at least 0.95 on a rampart.
  const continueAfterTwo=bothMiss*(1-secondD)*(1-M.followup(odds.attacker.chance)/100)
  close(risk.loss,d+bothMiss*secondD+continueAfterTwo*secondD)
  close(risk.taken,risk.loss)
  close(risk.dealt,risk.kill)
  assert.deepEqual(s,before)
  const revived=M.exchangeOdds({...u,gear:'phoenix'},v,odds)
  close(revived.revive,risk.loss)
  assert.equal(revived.loss,0)
  const events=M.act(s,strike)
  assert.equal(events[0].first.zh,'据险先击')
  assert.deepEqual(events.map(e=>e.kind),['strike','death'])
  assert.equal(events.at(-1).id,u.id)
})

test('the position planner matches every real legal move and weapon preview without affecting the turn',()=>{
  const s=setup('archer','infantry',3,'h','b',[model('infantry',4,6)])
  const before=structuredClone(s)
  const {cells,targets}=M.planField(s,s.units[0])
  assert.deepEqual(targets.map(v=>v.id),[2])
  assert.ok(cells.some(c=>c.here)&&cells.some(c=>c.danger.length))
  assert.ok(cells.some(c=>c.rows.some(r=>effect(r.odds.attacker,'两面夹击'))))
  for(const c of cells){
    const copy=structuredClone(s)
    if(!c.here)assert.ok(M.act(copy,{kind:'move',id:1,x:c.x,y:c.y,z:c.z}))
    assert.equal(c.evade,M.evasion(copy,copy.units[0]))
    for(const row of c.rows)assert.deepEqual(row.odds,M.preview(copy,1,row.foe,row.index))
  }
  assert.deepEqual(s,before)
  assert.equal(M.planField(s,s.units[1]),null)
})
