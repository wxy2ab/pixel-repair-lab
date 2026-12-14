import test from 'node:test'
import assert from 'node:assert/strict'
for (const file of ['campaign','legacy','units','creatures','abilities','heroes','studies','hero-ai','items',
  'scenarios','expeditions','puzzles','economy','tactics','engine','operations','wild','missions','stories','library'])
  await import('../games/mistvale/'+file+'.js')
const M = globalThis.MV

// A clear patch around 6,6 on this expedition has a hill at 5,4.
// Leave the economy empty to isolate field choices from recruitment.
function setup(generator = 3) {
  const s=M.createExpedition({mode:'war',sides:2,size:1,seed:7},0,[],undefined,undefined,generator)
  s.gold.fill(0)
  for (const k of Object.keys(M.ecoStock(s))) M.ecoStock(s)[k]=0
  s.commands[0].points=0
  s.units=s.units.filter(u=>u.type==='leader')
  const leader=s.units[0]
  leader.acted=true
  leader.mp=0
  const spawn=(type,side,x,y,spent=false)=>M.spawn(s,{type,side,x,y,z:0},spent)
  return {s,leader,spawn}
}
const manual={heroMode:'manual'}

function play(s,kind,prefs=manual) {
  const saved=structuredClone(s)
  const cmd=M.ai(s,prefs)
  assert.equal(cmd.kind,kind,JSON.stringify(cmd))
  assert.deepEqual(s,saved)
  assert.deepEqual(M.ai(saved,prefs),cmd)
  assert.ok(M.act(s,cmd))
  assert.ok(M.valid(s))
  return cmd
}

test('a short detour completes a pincer instead of trading blows from the starting hex',()=>{
  const {s,spawn}=setup()
  const fighter=spawn('infantry',0,5,6)
  spawn('infantry',0,6,7,true)
  const foe=spawn('infantry',1,6,6)
  const before=M.preview(s,fighter.id,foe.id)
  assert.deepEqual(play(s,'move'),{kind:'move',id:fighter.id,x:6,y:5,z:0})
  const after=M.preview(s,fighter.id,foe.id)
  assert.ok(M.expected(after.attacker)>M.expected(before.attacker))
  assert.ok(M.expected(after.defender)<M.expected(before.defender))
  assert.equal(play(s,'attack').target,foe.id)
  // The pincer gives the last strike a chance to finish the target. Here
  // it lands a perfect strike, earning enough XP for an immediate promotion.
  assert.ok(!s.units.includes(foe))
  assert.equal(play(s,'promote').id,fighter.id)
  play(s,'end')
})

test('a marksman takes the hill before firing on a flying target already in range',()=>{
  const {s,spawn}=setup(2) // Archived ridge layout with a hill at 5,4.
  const archer=spawn('archer',0,6,4)
  const target=spawn('gryphon',1,6,6)
  const before=M.preview(s,archer.id,target.id)
  play(s,'move')
  const after=M.preview(s,archer.id,target.id)
  assert.equal(M.atLayer(s,0).tiles[archer.y][archer.x],'h')
  assert.ok(after.distance>=2)
  assert.ok(after.attacker.counter>0)
  assert.ok(M.expected(after.attacker)>M.expected(before.attacker))
  assert.equal(play(s,'attack').target,target.id)
})

test('a line fighter attacks in place to preserve the sole screen for a wounded lord',()=>{
  const {s,leader,spawn}=setup()
  Object.assign(leader,{x:6,y:7,hp:16})
  const guard=spawn('infantry',0,6,6)
  const bow=spawn('archer',1,6,4)
  const foot=spawn('infantry',1,5,6)
  const value=M.screenValue(s,guard,[bow,foot])
  assert.ok(value(guard)>value({x:5,y:5,z:0}))
  assert.equal(M.screenValue(s,guard,[{...bow,type:'mage',branch:1}]),undefined)
  assert.equal(M.screenValue(s,guard,[{...bow,z:1}]),undefined)
  assert.equal(play(s,'attack').target,foot.id)
  assert.ok(M.canScreen(bow,leader,guard))
})

test('the same fire prism and hero bond go to archery against flyers or magic against armor',()=>{
  for(const [type,counter] of [['gryphon','archer'],['ironwall','mage']]){
    const {s,leader,spawn}=setup()
    const archer=spawn('archer',0,6,4)
    const mage=spawn('mage',0,7,5)
    spawn(type,1,6,6)
    s.bag.prism=1
    assert.equal(play(s,'equip').id,counter==='archer'?archer.id:mage.id)
    const pos={x:leader.x,y:leader.y}
    Object.assign(leader,{x:archer.x,y:archer.y,acted:false,mp:M.stats(leader).mp})
    Object.assign(archer,pos)
    assert.equal(play(s,'bond',{heroMode:'assist'}).type,counter)
  }
})

test('full management gives the Mistlight orb to the caster with adjacent infantry',()=>{
  for(const line of [false,true]){
    const {s,spawn}=setup()
    const caster=(id,type,x,y)=>M.spawn(s,{type,side:0,x,y,z:0,hero:{id,level:1,xp:0,talents:{}}})
    const first=caster('sol','tempest',13,3)
    const second=caster('ves','runist',6,4)
    s.hired=['sol','ves']
    if(line)spawn('infantry',0,6,5,true)
    const foe=spawn('ironwall',1,6,6)
    s.bag.mistorb=1
    const order=play(s,'equip',{heroMode:'full'})
    assert.equal(order.id,line?second.id:first.id)
    if(line)assert.ok(M.preview(s,second.id,foe.id).attacker.tactics.some(t=>t.label===M.items.mistorb.name))
  }
})

test('the same campaign army replenishes with counters to the surviving field force',()=>{
  for(const type of ['gryphon','ironwall','mage','rider']){
    const s=M.newGame(11,2026)
    s.units=s.units.filter(u=>u.type==='leader'||(!u.side&&['priest','archer'].includes(u.type)))
    for(const k of Object.keys(M.ecoStock(s)))M.ecoStock(s)[k]=0
    for(let i=0;i<4;i++)M.spawn(s,{type,side:1,x:10+i,y:9,z:0})
    assert.ok(M.valid(s))
    const before=s.gold[0]
    const recruit=play(s,'recruit')
    const rank=M.stats({type:recruit.type,side:0})
    assert.equal(s.gold[0],before-rank.cost)
    assert.ok(rank.attacks.some(a=>M.matchup(a,{type,side:1})>=25),type+' against '+recruit.type)
  }
})
