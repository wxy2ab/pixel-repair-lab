import test from 'node:test'
import assert from 'node:assert/strict'
import {newGame,advance,proceed,order} from '../games/jianghan/engine.js'
import {decode} from '../games/jianghan/saves.js'
import {D} from '../games/jianghan/core.js'
import {unitStats} from '../games/jianghan/war-tables.js'
import {openBattle,targets,advanceBattle,deploy,orderBattle,activeUnit,autoOrder,autoAction,act} from '../games/jianghan/war-battle.js'
import {battleAction,battleView,view} from '../games/jianghan/war.js'
import {regiments,skillName,skillText,skillSummary} from '../games/jianghan/regiment.js'
import {battleLog,modifiers} from '../games/jianghan/war-text.js'

const both=['zh','en']
const army=(from,kind,n=60)=>({from,units:{[kind]:n}})
const restore=s=>decode(JSON.stringify({s,cid:'C01',orders:[]})).s
const testGame=()=>newGame({testing:true,manual:true})

test('All cities teach a distinct named technique and both sides can inspect local matchups',()=>{
  assert.equal(Object.keys(regiments).length,27)
  const s=testGame()
  for(const lang of both){
    s.lang=lang
    const names=new Set()
    for(const c of Object.values(s.cities)){
      const d=regiments[c.id]
      assert.equal(d.unit,D.localities.find(p=>p.city===c.id).unit)
      assert.equal(new Set([d.prey,d.weak,d.unit]).size,3)
      for(const k of [d.unit,d.prey,d.weak])assert.ok(unitStats[k])
      const phrase=skillText(s,c.id)
      assert.ok(phrase.includes(unitStats[d.prey][lang]))
      assert.ok(phrase.includes(unitStats[d.weak][lang]))
      names.add(skillName(s,c.id))
      c.owner=s.player
      const train=view(s,c.id,'army',{})
      assert.ok(train.includes(skillName(s,c)),c.id)
      assert.ok(train.includes(phrase))
      assert.doesNotMatch(train,/undefined|NaN/)
    }
    assert.equal(names.size,27)
  }
})

// Compare identical forecasts with and without the local specialty.
// Main field cells are C3 and C4 for melee or C3 and C6 for ranged units.
function forecast(city,enabled=true){
  const d=regiments[city]
  const defensive=d.rate<0, retaliate=city==='C02'
  const reverse=defensive||retaliate
  const other=city==='C20'?'bow':'spear'
  const field=d.gate?'siege':['C03','C10','C27'].includes(city)&&enabled?'river':city==='C17'&&enabled?'ridge':'plain'
  const local=army(city,d.unit)
  if(enabled&&['C04','C12'].includes(city))local.units.levy=6
  const opponent=army(undefined,other,18)
  if(city==='C22'&&!enabled)opponent.units.levy=6
  const b=openBattle({field,gate:90,wall:1,left:reverse?opponent:local,right:reverse?local:opponent})
  const [u,v]=[b.units.find(u=>!u.side),b.units.find(u=>u.side===1)]
  u.at=20
  v.at=d.gate?26:city==='C24'&&!enabled||city==='C13'&&enabled?22:unitStats[u.kind].range_min===1?21:23
  if(city==='C11'&&enabled){u.at=3;v.at=5}
  if(city==='C07'&&enabled){u.at=18;v.at=22}
  if(city==='C01'&&enabled)b.sides[0].order='volley'
  if(city==='C04'&&enabled)b.units.at(-1).at=v.at+9
  if(city==='C23'&&enabled)v.hp=Math.floor(v.hp*.49)
  if(city==='C08'&&enabled)b.sides[1].order='form'
  if(city==='C09'&&enabled)v.hp-=100
  if(city==='C12'&&enabled)b.units[1].at=u.at+9
  if(city==='C15'&&enabled)b.round=2
  if(city==='C16'&&!enabled){u.kind='bow';v.at=22}
  if(city==='C18'&&enabled)v.blocked=true
  if(city==='C19'&&enabled)b.sides[1].morale=50
  if(city==='C20'&&!enabled){u.kind='spear';v.at=21}
  if(city==='C21'&&!enabled)b.sides[1].morale=55
  if(city==='C22'&&!enabled)b.units.at(-1).at=v.at+9
  if(city==='C25'&&!enabled)b.round=4
  const at=city==='C07'&&enabled?21:city==='C14'&&enabled?19:['C05','C26'].includes(city)&&!enabled?21:u.at
  if(city==='C14'&&enabled)v.at=18
  const getHit=()=>{
    const hit=targets(b,u,at).find(t=>t.target===(d.gate?'gate':v.id))
    assert.ok(hit,'no target for '+city)
    return retaliate?hit.counter:hit
  }
  const hit=getHit()
  delete b.sides[Number(reverse)].origin
  return [hit,getHit()]
}

test('Every doctrine changes a live attack, defense, counter or gate prediction only under its condition',()=>{
  for(const [city,d] of Object.entries(regiments)){
    const [hit,base]=forecast(city)
    assert.equal(hit.mods['skill'+city],d.rate,city)
    assert.equal(Math.sign(hit.damage-base.damage),Math.sign(d.rate),city)
    if(!['C02','C06'].includes(city)){
      const [off]=forecast(city,false)
      assert.equal(off.mods?.['skill'+city],undefined,city)
    }
    for(const lang of both)assert.ok(modifiers({lang},hit.mods).includes(skillName({lang},city)))
  }
})

test('Local advantages and weaknesses add precisely eight points, on top of the ordinary troop matrix',()=>{
  for(const [city,d] of Object.entries(regiments)){
    for(const attacks of [true,false]){
      const local=army(city,d.unit),enemy=army(undefined,attacks?d.prey:d.weak)
      const b=openBattle({left:attacks?local:enemy,right:attacks?enemy:local})
      const [u,v]=b.units
      u.at=20;v.at=u.at+unitStats[u.kind].range_min
      const shot=targets(b,u,u.at)[0]
      const key=(attacks?'edge':'weak')+city
      assert.equal(shot.mods[key],8,key)
      delete b.sides[Number(!attacks)].origin
      const old=targets(b,u,u.at)[0]
      assert.equal(old.mods[key],undefined)
      assert.equal(shot.factor-old.factor,8+(shot.mods['skill'+city]||0),city)
      assert.equal(old.mods.matchup,shot.mods.matchup)
    }
  }
})

test('Only the matching unit inherits the city doctrine and a legacy board without origins keeps its damage',()=>{
  const b=openBattle({left:army('C01','spear'),right:army('C02','spear')})
  b.units[0].at=20;b.units[1].at=21
  b.sides[0].order='volley'
  const hit=targets(b,b.units[0],20)[0]
  assert.equal(hit.mods.skillC01,undefined)
  assert.equal(hit.mods.edgeC01,undefined)
  assert.equal(hit.mods.skillC02,undefined)
  assert.equal(hit.counter.mods.skillC02,18)
  delete b.sides[1].origin
  assert.equal(targets(b,b.units[0],20)[0].counter.mods.skillC02,undefined)
  const old=testGame()
  assert.equal(order(old,{type:'war.march',city:'C01',to:'C02',units:{bow:40,spear:60},declare:true,mission:'assault'}),undefined)
  advance(old)
  const forged=structuredClone(old)
  forged.battle.board.sides[0].origin='C17'
  assert.throws(()=>restore(forged),/battle origin/)
  for(const side of old.battle.board.sides)delete side.origin
  const save=restore(old)
  assert.equal(battleAction(save,'battle:auto'),true)
  assert.equal(battleAction(save,'battle:accept'),true)
  proceed(save)
  assert.deepEqual(save.report.clashes[0].skills,[])
})

test('Live city assault keeps the two correct origins, reports only actual blows and survives a mid-fight save',()=>{
  const s=testGame()
  assert.equal(order(s,{type:'war.march',city:'C01',to:'C02',units:{bow:40,spear:60},declare:true,mission:'assault'}),undefined)
  advance(s)
  assert.deepEqual(s.battle.board.sides.map(v=>v.origin),['C01','C02'])
  for(const lang of both){
    s.lang=lang
    const ui=battleView(s)
    assert.ok(ui.includes(skillName(s,'C01')))
    assert.ok(ui.includes(skillName(s,'C02')))
    assert.match(ui,/wb-local/)
    assert.doesNotMatch(ui,/undefined|NaN/)
  }
  for(const cmd of ['deploy','order:volley']){
    assert.ok(battleAction(s,'battle:'+cmd))
    proceed(s)
  }
  const loaded=restore(s)
  for(const state of [loaded,s]){
    assert.ok(battleAction(state,'battle:auto'))
    const {task,board}=state.battle
    const totals=skillSummary(board,task)
    assert.deepEqual(totals.map(x=>x.owner),['F1','N02'])
    for(const r of totals){
      const count=k=>board.log.filter(l=>l.mods?.[k+r.city]).length
      assert.equal(r.triggers,count('skill'))
      assert.equal(r.counters,count('edge'))
      assert.equal(r.weaknesses,count('weak'))
    }
    assert.ok(totals.some(r=>r.triggers>0))
    assert.ok(totals.some(r=>r.counters>0))
    for(const lang of both){
      state.lang=lang
      assert.doesNotMatch(battleView(state),/undefined|NaN/)
      const html=battleLog(state,board.log,0)
      assert.ok(totals.some(r=>r.triggers>0&&html.includes(skillName(state,r.city))))
    }
    assert.ok(battleAction(state,'battle:accept'))
    proceed(state)
    assert.deepEqual(state.report.clashes[0].skills,totals)
    assert.doesNotMatch(view(state,'C01','army',{}),/undefined|NaN/)
  }
  assert.deepEqual(s.report,loaded.report)
})

test('Manual play reproduces auto-forecast damage, including stationary gate hits and logs, without mutating previews',()=>{
  const task={left:army('C26','engine',40),right:army('C04','shield',50)}
  const b=openBattle({...task,field:'siege',gate:90,wall:1})
  b.units[0].at=20
  const auto=advanceBattle(structuredClone(b))
  deploy(b,0);deploy(b,1)
  while(b.step!=='done'){
    if(b.step==='orders')orderBattle(b,[autoOrder(b,0),autoOrder(b,1)])
    if(b.step==='move'){
      const snapshot=structuredClone(b),u=activeUnit(b),move=autoAction(b)
      targets(b,u,move.at)
      assert.deepEqual(b,snapshot)
      assert.ok(act(b,move.at,move.target))
    }
  }
  assert.deepEqual(b,auto)
  const first=b.log.find(x=>x.type==='gate')
  assert.equal(first.damage,32)
  assert.equal(first.mods.skillC26,25)
  for(const lang of both)assert.ok(battleLog({lang},b.log,0).includes(skillName({lang},'C26')))
})
