import assert from 'node:assert/strict'
import test from 'node:test'
import '../games/mistvale/units.js'
import '../games/mistvale/campaign.js'
import '../games/mistvale/economy.js'
import '../games/mistvale/abilities.js'
import '../games/mistvale/engine.js'
import '../games/mistvale/transport.js'

const M=globalThis.MV
const point=(y,z=0)=>({x:2,y,z})
const move=(y,z=0)=>({kind:'move',id:1,...point(y,z)})
const order=(op,dock)=>({kind:'transport',op,id:1,dock})
const build=order('ship',0),fly=order('air',1)
const land=order('land'),launch=order('launch')
function match(type='archer',{z=0,ship={},air={}}={}){
  const tiles=['k.....k','.wwwww.','.wwwww.','.wwwww.','.hhhhh.','mmmmmmm','.......']
  const layers=[0,1,2].map(z=>({w:7,h:7,z,tiles}))
  const spawns=[
    {type,side:0,...point(0,z)},
    {type:'leader',side:0,x:0,y:0},{type:'leader',side:1,x:6,y:0},
    {type:'archer',side:1,x:4,y:0,z},
  ]
  const docks=[{...point(0,z),kind:'ship',...ship},{x:3,y:0,z,kind:'air',...air}]
  const economy={plots:[],sources:[],villages:[],clearings:[]}
  const map={...layers[0],layers,spawns,docks,economy,gold:[64,64],limit:15,mission:'commander',recruits:[]}
  const s=M.startClassic(M.chapters.push(map)-1,1,42)
  assert.ok(M.valid(s))
  return s
}
function play(s,action){
  const events=M.act(s,action)
  assert.ok(events,JSON.stringify(action))
  assert.ok(M.valid(JSON.parse(JSON.stringify(s))),JSON.stringify(action))
  return events
}
function reject(s,action){
  const copy=structuredClone(s)
  assert.equal(M.act(s,action),null)
  assert.deepEqual(s,copy)
}

test('skiffs charge once, open deep water to a land unit and pack away on shore',()=>{
  const s=match(),u=s.units[0],mp=u.mp
  assert.equal(M.waterKind(s,2,2),'deep')
  reject(s,move(2))
  play(s,build)
  assert.equal(u.mp,mp-1)
  assert.deepEqual([s.gold[0],M.ecoStock(s).wood,M.ecoStock(s).metal],[56,4,1])
  reject(s,build)
  assert.equal(M.travelMode(s,u),null)
  const [event]=play(s,move(2))
  assert.equal(event.path.length,2)
  assert.equal(M.travelMode(s,u),'ship')
  assert.equal(u.mp,mp-3)
  const u2=structuredClone(s)
  delete u2.units[0].transport
  assert.equal(M.valid(u2),false)
  const result=M.preview(s,1,4,0)
  assert.equal(result.attacker.ground,0)
  assert.equal(result.attacker.aim,-6)
  assert.ok(result.attacker.tactics.some(t=>t.percent===16))
  assert.ok(result.defender.tactics.some(t=>t.percent===-8))
  play(s,move(4))
  assert.equal(M.travelMode(s,u),null)
  assert.equal(M.travelBuff(s,u),undefined)
  assert.ok(!M.veterans(s,[1])[1].transport)
})

test('air travel changes combat and movement, but landing, launching and crossing peaks are never free',()=>{
  const s=match(),u=s.units[0],mp=u.mp
  reject(s,launch)
  const oldEvade=M.evasion(s,u)
  play(s,fly)
  assert.equal(M.travelMode(s,u),'air')
  assert.deepEqual([s.gold[0],M.ecoStock(s).gem,M.ecoStock(s).crystal],[36,0,0])
  assert.equal(M.evasion(s,u),oldEvade+12)
  const result=M.preview(s,1,4,0)
  assert.equal(result.attacker.aim,10)
  assert.ok(result.attacker.tactics.some(t=>t.percent===22))
  assert.ok(result.defender.tactics.some(t=>t.label.en==='Bow vs. mount'))
  play(s,land)
  assert.equal(M.evasion(s,u),oldEvade)
  play(s,launch)
  assert.equal(u.mp,mp-3)
  reject(s,launch)
  play(s,move(2))
  reject(s,land)
  play(s,{kind:'end'})
  play(s,{kind:'end'})
  reject(s,move(5))
  const [event]=play(s,move(6))
  assert.ok(event.path.some(p=>p.y===5))
  play(s,land)
  reject(s,move(4))
})

test('flight may cross lava but may not hover there, skiffs cannot sail through it',()=>{
  const s=match('archer',{z:1})
  play(s,build)
  reject(s,move(2,1))
  reject(s,move(4,1))
  play(s,fly)
  reject(s,move(2,1))
  play(s,move(4,1))
  assert.equal(s.units[0].mp,0)
  reject(s,land)
})

test('safe water landings use the skiff and recalculate role, custom effects and skill power',()=>{
  const s=match('priest',{ship:{cost:{gold:3},buffs:{
    base:{guard:10},mend:{guard:15,damage:-12},priest:{power:4},
  }}})
  const u=s.units[0]
  const skill=M.abilities(u)[0]
  const initial=M.skillInfo(u,skill,0,s)
  play(s,build)
  assert.equal(s.gold[0],61)
  play(s,fly)
  play(s,move(2))
  play(s,land)
  assert.equal(M.travelMode(s,u),'ship')
  const {power,damage,guard}=M.travelBuff(s,u)
  assert.deepEqual([power,damage,guard],[4,-12,15])
  assert.equal(M.skillInfo(u,skill,0,s).power,initial.power+4)
  const promoted=M.travelBuff(s,{...u,branch:2})
  assert.equal(promoted.guard,10)
  assert.equal(promoted.power,4)
  assert.equal(promoted.damage,6)
})

test('the AI and the player obey the same ownership, price, range and blockade checks',()=>{
  const s=match()
  reject(s,order('ship',1))
  reject(s,order('ship','0'))
  reject(s,order('air',5))
  reject(s,{...build,id:2})
  reject(s,{...fly,id:4})
  Object.assign(s.units[3],{x:3,y:0})
  reject(s,fly)
  assert.deepEqual(M.ai(s),build)
  M.ecoStock(s).wood=2
  reject(s,build)
  s.units[3].x=4
  assert.deepEqual(M.ai(s),fly)
  s.gold[0]=27
  reject(s,fly)
  play(s,{kind:'end'})
  play(s,{...fly,id:4})
  assert.deepEqual(s.gold,[27,39])
  assert.ok(s.units[3].transport.airborne)
})

test('dock settings and saved mounts validate indexes, names and modifier bounds',()=>{
  const s=match()
  const d=M.mapOf(s).docks[0]
  assert.ok(M.validDocks([d]))
  for(const extra of [{kind:'jet'},{x:-1},{cost:{gold:-1}},{cost:{silver:1}},{buffs:{bow:{evade:'15'}}},
    {buffs:{bow:{power:6}}},{buffs:{missing:{damage:5}}},{buffs:{line:{gold:2}}}])
    assert.equal(M.validDocks([{...d,...extra}]),false)
  for(const transport of [{readyRound:1},{ship:0,readyRound:2},{airborne:true},{ship:1},{air:'1'},{air:1,airborne:1},{ship:0,damage:100},null,[]]){
    s.units[0].transport=transport
    assert.equal(M.valid(s),false)
  }
})

test('classic AI keeps ground, skiff and air routes separate for identical infantry',()=>{
  for(const action of [build,fly]){
    const s=match('infantry'),u=s.units[0]
    const tiles=M.mapOf(s).layers[0].tiles
    for(let y=1;y<=5;y++)tiles[y]='wwwwwww'
    Object.assign(s.units[2],{x:6,y:6})
    Object.assign(s.units[3],{x:2,y:6})
    // The first infantry has no route across the channel. The second does.
    s.units.unshift({...u,id:s.nextId++,x:1})
    play(s,action)
    s.gold[0]=0
    const step=M.ai(s)
    assert.equal(step.kind,'move')
    assert.equal(step.id,u.id)
    assert.ok(step.y>1)
    play(s,step)
    assert.equal(M.ai(s).kind,'end')
  }
})

test('taking off leaves one AI march, and spending a normal MP next round grants no extra march',()=>{
  const s=match(),u=s.units[0]
  Object.assign(s.units[2],{x:6,y:6})
  Object.assign(s.units[3],{x:2,y:6})
  play(s,fly)
  play(s,land)
  play(s,{kind:'end'})
  play(s,{kind:'end'})
  s.gold[0]=0
  assert.deepEqual(M.ai(s),{kind:'transport',op:'launch',id:1})
  play(s,launch)
  assert.equal(M.ai(structuredClone(s)).kind,'move')
  const rank=M.stats(u)
  play(s,move(1))
  assert.ok(u.mp>0)
  assert.equal(M.ai(s).kind,'end')
  play(s,{kind:'end'})
  play(s,{kind:'end'})
  play(s,move(0))
  assert.equal(u.mp,rank.mp-1)
  assert.equal(M.ai(s).kind,'end')
})

test('expedition AI marches the new skiff crew before ending round two',async()=>{
  for(const file of ['creatures','heroes','studies','hero-ai','items','scenarios','expeditions','puzzles',
    'tactics','operations','wild','world','domains'])await import('../games/mistvale/'+file+'.js')
  const s=M.createExpedition({seed:9,mode:'war',frontier:'all',sides:2,size:0,difficulty:0,length:2,puzzles:1})
  const orders={style:'balanced',heroMode:'full',focus:0}
  const actions=[]
  for(let i=0;i<100&&s.round<=2;i++){
    const a=M.ai(s,orders)
    if(s.round===2&&s.side===0&&a.id===12&&['transport','move'].includes(a.kind))
      actions.push(a.kind==='transport'?a.op:a.kind)
    play(s,a)
  }
  assert.equal(s.round,3)
  assert.deepEqual(actions,['ship','move'])
})
