import assert from 'node:assert/strict'
import test from 'node:test'

for(const file of ['campaign','units','creatures','abilities','heroes','studies','items','economy','engine']){
  await import('../games/mistvale/'+file+'.js')
}
const M=globalThis.MV
const cell=(x,y)=>({x,y,z:0})
function arena(land='.',target='.'){
  const rows=Array.from({length:10},()=>Array(10).fill('.'))
  rows[4][4]=land
  rows[6][4]=target
  const tiles=rows.map(row=>row.join(''))
  const chapter=M.chapters.push({
    w:10,h:10,tiles,layers:[{z:0,tiles,w:10,h:10}],mission:'commander',gold:[0,0],limit:10,
    portals:[],loot:[],recruits:[],veterans:[],
    spawns:[{...cell(0,0),side:0,type:'leader'},{...cell(9,9),side:1,type:'leader'}],
  })-1
  return M.newGame(chapter,2026)
}
const troop=(s,side,type,x,y)=>M.spawn(s,{...cell(x,y),side,type})
const nearly=(a,b)=>assert.ok(Math.abs(a-b)<1e-9,a+' != '+b)

test('the same modifiers determine the forecast, its breakdown and the per-hit expectation',()=>{
  function compare(land,target,prepare=()=>{}){
    const s=arena(land,target)
    const a=troop(s,0,'archer',4,4),b=troop(s,1,'rider',4,6)
    prepare(s,a,b)
    const before=structuredClone(s)
    const {attacker:p}=M.preview(s,a.id,b.id,0)
    for(const field of ['crit','precision']){
      assert.equal(p.impactReasons.reduce((n,r)=>n+r[field],0),p[field])
      assert.ok(p[field]>=0&&p[field]<=(field==='crit'?45:12))
    }
    assert.deepEqual(s,before)
    assert.equal(p.critDamage,Math.round(p.damage*1.5))
    assert.equal(p.precisionDamage,p.damage*2)
    const average=((100-p.crit-p.precision)*p.damage+p.crit*p.critDamage+p.precision*p.precisionDamage)/100
    nearly(M.expectedHit(p),average)
    nearly(M.expected({...p,strikes:2}),average*(2*p.chance/100+(1-p.chance/100)*(M.followup(p.chance)-p.chance)/100))
    return p
  }
  const level=compare('.','.'),hill=compare('h','.')
  assert.ok(hill.crit>level.crit&&hill.precision>level.precision)
  const hidden=compare('.','f'),screen=compare('.','.',s=>troop(s,1,'infantry',4,5))
  assert.ok(hidden.crit<level.crit&&screen.precision<level.precision)
  const exposed=compare('h','.',(s,a,b)=>{
    a.effects=[{source:1,skill:'aim',until:3}]
    b.effects=[{source:1,skill:'fracture',until:2}]
  })
  assert.ok(exposed.precision>hill.precision&&exposed.crit>hill.crit)
})

test('enumerating the two-sided exchange agrees with kill, loss, plume and capped damage forecasts',()=>{
  const a={hp:8},b={hp:10}
  const atk={chance:70,strikes:2,damage:5,crit:15,precision:6,critDamage:8,precisionDamage:10}
  const def={chance:85,strikes:2,damage:4,crit:8,precision:3,critDamage:6,precisionDamage:8}
  for(const first of [false,true]){
    const risk=M.exchangeOdds(a,b,{attacker:atk,defender:def,first})
    const result={dealt:0,taken:0,kill:0,loss:0}
    function play(step,hp,enemy,prev,chance){
      if(!hp||!enemy||step===4){
        result.dealt+=chance*(b.hp-enemy)
        result.taken+=chance*(a.hp-hp)
        if(!hp)result.loss+=chance
        if(!enemy)result.kill+=chance
        return
      }
      const counter=step%2===Number(!first),side=Number(counter),w=counter?def:atk
      const hit=Math.min(1,(w.chance+20*prev[side])/100)
      for(const [damage,p] of [[0,1-hit],[w.damage,hit*(100-w.crit-w.precision)/100],
        [w.critDamage,hit*w.crit/100],[w.precisionDamage,hit*w.precision/100]]){
        const next=prev.slice()
        next[side]=Number(!damage)
        play(step+1,Math.max(0,hp-(counter?damage:0)),Math.max(0,enemy-(counter?0:damage)),next,chance*p)
      }
    }
    play(0,a.hp,b.hp,[0,0],1)
    for(const k in result)nearly(risk[k],result[k])
    const revive=M.exchangeOdds({...a,gear:'phoenix'},{...b,gear:'phoenix'},{attacker:atk,defender:def,first})
    nearly(revive.revive,result.loss)
    nearly(revive.enemyRevive,result.kill)
    assert.equal(revive.kill+revive.loss,0)
  }
})

test('critical and perfect strikes share no damage, cannot turn a miss into a hit, and replay exactly',()=>{
  const original=arena()
  const u=troop(original,0,'infantry',4,5),v=troop(original,1,'infantry',4,6)
  troop(original,0,'infantry',4,7)
  const action={kind:'attack',id:u.id,target:v.id}
  const {attacker,defender}=M.preview(original,u.id,v.id)
  assert.ok(attacker.precision>=7&&attacker.crit>=12)
  const seen=new Set()
  for(let seed=1;seed<=200;seed++){
    const s=structuredClone(original)
    s.rng=s.seed=seed
    const copy=JSON.parse(JSON.stringify(s))
    const events=M.act(s,action)
    assert.deepEqual(events,M.act(copy,action))
    let state=seed
    for(const e of events.filter(e=>e.kind==='strike')){
      state=(Math.imul(state,1664525)+1013904223)>>>0
      const p=e.id===u.id?attacker:defender
      const hit=state/4294967296*100<e.chance
      assert.equal(!!e.damage,hit)
      if(!hit)assert.equal(e.impact,undefined)
      else {
        seen.add((e.id===u.id?'a':'b')+(e.impact??'base'))
        const max=e.impact?p[e.impact+'Damage']:p.damage
        assert.equal(e.damage,Math.min(max,e.hp+e.damage))
      }
    }
    assert.equal(s.rng,state)
  }
  assert.equal(seen.size,6)
})

test('chain lightning rolls per recipient, can miss independently and spends SP only once',()=>{
  const s=arena(),hero={id:'kolan',origin:1,level:1,xp:0,talents:{}}
  const caster=M.spawn(s,{...cell(4,4),side:0,type:'tempest',hero})
  s.hired=['kolan']
  const target=troop(s,1,'infantry',4,6),second=troop(s,1,'infantry',5,6)
  const action={kind:'skill',id:caster.id,target:target.id,skill:'art_kolan'}
  const p=M.skillPreview(s,caster.id,action.skill,target.id)
  assert.equal(p.extra[0].id,second.id)
  const seen=new Set(),outcomes=new Set()
  for(let seed=0;seed<4096;seed++){
    const state=structuredClone(s)
    state.rng=state.seed=seed
    const copy=structuredClone(state)
    const events=M.act(state,action)
    assert.deepEqual(M.act(copy,action),events)
    assert.equal(state.rng,seed)
    assert.equal(M.skillPoints(state.units[2]),M.skillCap(caster)-p.spCost)
    const hits=events.filter(e=>e.kind==='skill')
    assert.equal(hits.length,2)
    outcomes.add(hits.map(e=>Number(!!e.miss)).join(''))
    for(const [i,e] of hits.entries()){
      const effect=i?p.extra[0]:p
      assert.equal(e.chance,effect.chance)
      if(e.miss)assert.equal(e.impact,undefined)
      assert.equal(e.damage,e.miss?0:e.impact?effect[e.impact+'Damage']:effect.damage)
      assert.equal(state.units.find(u=>u.id===e.target).hp,M.stats(target).hp-e.damage)
      if(e.impact&&!hits[1-i].impact)seen.add(i+e.impact)
    }
  }
  assert.equal(seen.size,4)
  assert.equal(outcomes.size,4)
  target.hp=1
  const final=M.skillPreview(s,caster.id,action.skill,target.id)
  assert.equal(final.damage,1)
  assert.equal(final.crit,undefined)
})

test('the four watches reward exposed targets, both on attack and on retaliation',()=>{
  const s=arena('h','r')
  const a=troop(s,0,'archer',4,4),b=troop(s,1,'archer',4,6)
  const duel=(round,u,v)=>{
    s.round=round
    return M.forecast(s,u,v,M.stats(u).attacks[0])
  }
  const [dawn,day,dusk,night]=[1,2,3,4].map(i=>duel(i,a,b))
  assert.equal(day.attacker.phase,Math.round(M.stats(a).attacks[0].damage/4))
  assert.equal(day.attacker.crit,dawn.attacker.crit+2)
  assert.equal(day.attacker.precision,dawn.attacker.precision)
  assert.equal(day.defender.evade,day.attacker.evade+9)
  assert.equal(day.defender.coverTime,2)
  assert.equal(day.defender.chance,dawn.defender.chance-2)
  assert.equal(day.defender.phase,0)
  assert.equal(night.attacker.phase,0)
  assert.ok(night.defender.phase>0)
  assert.equal(night.defender.crit,dawn.defender.crit)
  assert.deepEqual(dusk,dawn)
  const counter=duel(2,b,a)
  assert.equal(counter.defender.crit,day.attacker.crit)
  assert.equal(counter.attacker.evade,22)
  assert.equal(counter.defender.impactReasons.find(r=>r.label.en==='High ground').crit,3)
  assert.equal(counter.defender.impactReasons.find(r=>r.label.en==='Timed ambush').crit,2)
  for(const [round,allies] of [[1,false],[2,false],[3,false],[4,true]]){
    const duskborn={...s,campaign:'dusk',round}
    assert.equal(M.favoredTime(duskborn,a),allies)
    assert.equal(M.favoredTime(duskborn,b),round===2)
    assert.equal(M.watchBonus(duskborn,a,'h'),allies?2:0)
    assert.equal(M.watchBonus(duskborn,{...a,transport:{airborne:true}},'h'),0)
    assert.equal(M.watchBonus({...duskborn,atlas:2},a,'h'),0)
  }
})

test('terrain evasion, crit cover and the miss recovery ceiling use distinct scales',()=>{
  assert.deepEqual([...'.rbfhwckv'].map(M.groundEvasion),[15,13,13,22,20,8,20,24,22])
  const shot=land=>{
    const s=arena('f',land)
    const a=troop(s,0,'archer',4,4),b=troop(s,1,'archer',4,6)
    s.round=2
    assert.equal(M.evasion(s,a),34)
    return M.forecast(s,a,b,M.stats(a).attacks[0]).attacker
  }
  const road=shot('r'),woods=shot('f'),wall=shot('c')
  assert.ok(woods.chance<road.chance&&woods.crit<road.crit)
  assert.equal(woods.impactReasons.find(r=>r.label.en==='Woodland cover').crit,-6)
  assert.equal(wall.impactReasons.find(r=>r.label.en==='Fortifications').crit,-6)
  assert.ok(!woods.impactReasons.some(r=>r.label.en==='Timed ambush'))
  assert.equal(M.followup(woods.chance),woods.chance+20)
  assert.equal(M.followup(road.chance),100)
  const s=arena('w','w')
  const hover=troop(s,0,'skybow',4,4),swim=troop(s,1,'reefbow',4,6)
  assert.equal(M.evasion(s,hover),15)
  assert.equal(M.evasion(s,swim),18)
  s.vintage=true
  assert.equal(M.evasion(s,hover),28)
})
