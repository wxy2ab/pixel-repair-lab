import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {replay} from '../games/jianghan/simulate.mjs'
import {newGame} from '../games/jianghan/engine.js'
import {strategy} from '../games/jianghan/politics-diplomacy.js'
import {auto as militaryAI} from '../games/jianghan/war-ai.js'
import {objectives,rulers} from '../games/jianghan/realm.js'

function rows(file,dir='proofs'){
  const [columns,...values]=readFileSync(new URL('../games/jianghan/design/'+dir+'/'+file+'.csv',import.meta.url),'utf8').trim().split(/\r?\n/)
  const keys=columns.split(',')
  return values.map(line=>Object.fromEntries(line.split(',').map((v,i)=>[keys[i],/^\d+$/.test(v)?Number(v):v])))
}

test('A lone political seat needs provisions, a treasury and no county mandate to start a campaign',()=>{
  for(const [setup,expected] of [
    [()=>{},'military'],
    [(f,c)=>{c.grain=0},'politics'],
    [f=>{f.cash=0},'politics'],
    [f=>{f.stats={votes:1}},'politics'],
    [(f,c,s)=>{s.cities.C02.owner=f.id},'politics']
  ]){
    const s=newGame(),f=s.factions.F1
    setup(f,s.cities.C01,s)
    strategy(s,f.id)
    assert.equal(f.goal,expected)
  }
})

test('The local regiment gets a first training slot and counts against the ordinary quota',()=>{
  const s=newGame(),c=s.cities.C05
  Object.assign(c.buildings,{barracks:2,recruit:2})
  Object.assign(c.troops,{spear:0,bow:0})
  c.reserve=120
  militaryAI(s,c.owner)
  assert.equal(c.training[0].kind,'crossbow')
  assert.equal(c.training.filter(t=>t.kind==='crossbow').reduce((sum,t)=>sum+t.n,0),40)
  assert.equal(c.reserve+c.training.reduce((sum,t)=>sum+t.n,0),120)
})

// Each fixture contains only observations. replay() builds an unmodified
// starting world, lets every ruler act, and compares every month with it.
for(const rule of objectives({classic:false})){
  test('AI campaign · '+rule.id+' wins outright through the public month loop',()=>{
    const file=new URL('../games/jianghan/design/proofs/'+rule.id+'.json',import.meta.url)
    const {months,month,player,winner,paths,battles,seed,scenario}=replay(file)
    assert.equal(winner,player)
    assert.equal(paths,rule.id)
    assert.ok(month>=rule.open_month&&month<=120)
    assert.equal(months.length,month)
    assert.equal(months.flatMap(m=>m.clashes).length,battles)
    const record=rows('activity').find(r=>r.seed===seed&&r.scenario===scenario&&r.ruler===winner)
    const last=months.at(-1).activity
    for(const key of Object.keys(last))assert.equal(last[key],record[key])
    for(const key of ['trips','accepted','won','used','equipped'])assert.ok(last[key]>0,key)
    const fighting=months.flatMap(m=>m.clashes.flatMap(c=>c.skills)).filter(v=>v.owner===winner)
    for(const key of ['triggers','counters','weaknesses']){
      assert.equal(last[key],fighting.reduce((sum,r)=>sum+r[key],0))
    }

    const counts=rule.clock==='september'?months.filter(m=>m.month%12===9):months
    const winning=counts.slice(-rule.streak)
    assert.equal(winning.length,rule.streak)
    assert.equal(winning.at(-1).month,month)
    for(const [i,m] of winning.entries()){
      assert.ok(m.streak[rule.id]>=i+1)
      if(rule.id==='military'){
        assert.ok(m.seats>=rule.target_a&&m.owned>=rule.target_b&&m.secure>=rule.target_c)
      }else if(rule.id==='politics'){
        assert.ok(m.votes>=rule.target_a&&m.seats>=rule.target_b&&m.rep>=rule.target_c)
      }else if(rule.id==='economy'){
        assert.ok(m.trade>=rule.target_a&&m.exports>=rule.target_b&&m.peers>=rule.target_c)
        assert.ok(m.reach>=rule.target_d&&m.cash>=rule.target_e)
      }else{
        assert.ok(m.fit&&(m.accepted>=80||m.peace))
        assert.ok(m.qualified.length>=rule.target_a)
      }
    }
    if(rule.id==='military'){
      assert.ok(months.some(m=>m.clashes.some(b=>b.conquest&&b.winner===winner)))
    }
    if(rule.id==='politics'){
      assert.ok(winning.some(m=>2*m.votes>m.owned),'election must include other realms’ ballots')
    }
    if(rule.id==='welfare'){
      const stable=winning[0].qualified.filter(id=>winning.every(m=>m.qualified.includes(id)))
      assert.ok(stable.length>=rule.target_a)
    }
  })
}

test('All six houses participate in the campaign and turn real expedition rewards into upgrades',()=>{
  const games=rows('balance'),activity=rows('activity')
  assert.equal(games.length,27)
  assert.equal(new Set(games.map(g=>g.scenario+'-'+g.seed)).size,27)
  assert.equal(activity.length,games.length*rulers.length)
  // Check representation separately on the replay and random panels. The 27
  // legacy worlds remain a full six-observer determinism check.
  for(const dir of ['v6-prior','v6-wide','v6-verify']){
    const sample=rows('balance',dir)
    const conquests=sample.filter(g=>g.route==='military')
    assert.equal(new Set(conquests.map(g=>g.scenario)).size,3)
    assert.ok(new Set(conquests.map(g=>g.winner)).size>=2)
    for(const path of objectives({classic:false})){
      assert.ok(sample.filter(g=>g.route===path.id).length>=sample.length*0.115,'Underrepresented route '+path.id)
    }
    for(const id of rulers) assert.ok(sample.some(g=>g.winner===id),'No victory for '+id)
  }
  for(const game of games){
    assert.equal(game.observer_runs,rulers.length)
    const byRuler=activity.filter(r=>r.scenario===game.scenario&&r.seed===game.seed)
    assert.deepEqual(byRuler.map(r=>r.ruler),rulers)
    for(const row of byRuler){
      assert.ok(row.trips<=game.month)
      assert.ok(row.won+row.failed<=row.accepted&&row.accepted-row.won-row.failed<=3)
      assert.ok(row.recruited<=row.trips)
    }
  }
  for(const id of rulers){
    for(const key of ['trips','accepted','won','used','equipped','recruited']){
      assert.ok(activity.some(r=>r.ruler===id&&r[key]>0),id+' '+key)
    }
  }
  const regiments=rows('regiments')
  assert.equal(new Set(regiments.map(x=>x.city)).size,27)
  for(const key of ['triggers','counters','weaknesses']){
    const total=values=>values.reduce((sum,v)=>sum+v[key],0)
    assert.ok(total(regiments)>=total(activity)) // Includes independent towns.
    assert.ok(total(regiments)>0)
  }
  const scripted=rows('player-check')
  assert.equal(scripted.length,3*rulers.length)
  for(const scenario of ['standard','frontier','delta']){
    const seats=scripted.filter(r=>r.scenario===scenario)
    assert.deepEqual(seats.map(row=>row.player),rulers)
    for(const row of seats){
      assert.ok(row.month>0&&row.month<=120)
      for(const key of ['player_trips','ai_trips','ai_completed','ai_charters','ai_equipped'])assert.ok(row[key]>0)
    }
  }
})
