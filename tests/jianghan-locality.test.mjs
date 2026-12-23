import test from 'node:test'
import assert from 'node:assert/strict'
import {D} from '../games/jianghan/core.js'
import {newGame,order} from '../games/jianghan/engine.js'
import {decode} from '../games/jianghan/saves.js'
import {locality,localProduction,studyCost,capacityBonus} from '../games/jianghan/locality.js'
import {limits,production,quote} from '../games/jianghan/economy-model.js'
import {canTrain,fee} from '../games/jianghan/war-camp.js'
import {positions} from '../games/jianghan/scenes.js'
import {cityArt,regionalView} from '../games/jianghan/districts.js'
import {dispatches,notices} from '../games/jianghan/council.js'

test('The 27 city profiles, panoramas, labels and bilingual gazetteer refer to the same settlement',()=>{
  const s=newGame()
  assert.equal(D.localities.length,27)
  assert.equal(new Set(positions.map(x=>x.join())).size,27)
  for(const k of ['city','guard','guardEn','zh','en'])assert.equal(new Set(D.localities.map(p=>p[k])).size,27)
  assert.equal(new Set(Object.values(s.cities).map(cityArt)).size,27)
  for(const [i,c] of Object.values(s.cities).entries()){
    assert.equal(positions[i].length,16)
    const p=locality(c)
    for(const lang of ['zh','en']){
      s.lang=lang
      const html=regionalView(s,c)
      assert.ok(html.includes(p[lang]))
      assert.ok(html.includes(lang==='zh'?p.guard:p.guardEn))
      assert.doesNotMatch(html,/NaN|undefined/)
    }
    if(p.unit==='navy'||p.upgrade==='dock')assert.ok(D.edges.some(e=>e.mode==='water'&&[e.a,e.b].includes(c.id)))
    c.owner='F3'
    assert.equal(locality(c),p)
  }
})

test('Industry raises jobs, tier two production depends on active facilities and damage removes each perk',()=>{
  const s=newGame()
  for(const c of Object.values(s.cities)){
    const p=locality(c), extra={S:20,M:30,L:40}[p.size]
    const cap=limits(s,c)
    for(const [k,id,n] of [['farm','farm',600],['craft','work',150],['trade','merchant',120]]){
      assert.equal(cap[id],n+(k===p.industry?extra:0),c.id+' '+id)
      assert.equal(capacityBonus(c,k),k===p.industry?extra:0)
    }
    const baseline=production(s,c)
    Object.assign(c.buildings,{farm:2,works:2,market:2})
    assert.deepEqual(localProduction(c),{cropPct:p.crop,taxPct:p.commerce,craftPct:p.craft,researchPerCity:0})
    const boosted=production(s,c)
    assert.equal(boosted.taxBonus-baseline.taxBonus,p.commerce)
    assert.ok(boosted.contribution>baseline.contribution)
    assert.ok(boosted.wood+boosted.stone+boosted.goods>=baseline.wood+baseline.stone+baseline.goods)
    c.damaged=['farm','works','market']
    assert.deepEqual(production(s,c),baseline)
  }
})

test('Each local regiment trains at barracks 2, charging the advertised cash rate and all regular materials',()=>{
  const s=newGame()
  for(const c of Object.values(s.cities)){
    const p=locality(c),u=D.units.find(v=>v.id===p.unit)
    if(u.facility!=='barracks')assert.equal(canTrain(c,p.unit),false)
    c.buildings.barracks=2
    assert.ok(canTrain(c,p.unit))
    const price=fee(c,p.unit,40)
    assert.equal(price.cash,Math.ceil(40*u.cash_per_head*(100-p.tuition)/100))
    for(const key of ['wood','iron','horse'])assert.equal(price[key],4*u[key+'_per_10'])
  }
})

test('Town construction and academy quotes match paid orders in all 27 localities',()=>{
  const s=newGame(),f=s.factions[s.player]
  for(const c of Object.values(s.cities)){
    const p=locality(c),tech=D.tech.find(t=>t.id===p.study)
    c.owner=s.player
    assert.equal(studyCost(c,tech),tech)
    c.buildings.academy=1
    Object.assign(f,{cash:9000,science:999,studying:'',tech:tech.requires.split('|').filter(x=>x!=='-')})
    assert.equal(order(s,{type:'economy.tech',city:c.id,id:p.study}),undefined)
    assert.equal(f.science,999-Math.ceil(tech.points*.75))
    assert.equal(f.cash,9000-Math.ceil(tech.cash*.8))
    const row=D.buildings.find(b=>b.id===p.upgrade&&b.extra!=='start')
    if(row.id!=='hall')c.buildings.hall=3
    f.tech=D.tech.map(x=>x.id)
    Object.assign(c,{labor:500,wood:500,stone:500,iron:500})
    const build=quote(s,c,row.id,'build',row.branch)
    assert.deepEqual(build.problems,[],c.id)
    assert.equal(build.cash,Math.ceil(row.cash*({S:75,M:80,L:85}[p.size])/100))
    const cash=f.cash
    assert.equal(order(s,{type:'economy.build',city:c.id,id:row.id,mode:'build',branch:row.branch}),undefined)
    assert.equal(f.cash,cash-build.cash)
  }
})

test('Dispatches warn before expiration and truncated expansion saves are rejected',()=>{
  const s=newGame()
  assert.match(dispatches(s,s.cities.C01),/tab:quests/)
  s.heroes.active.push({id:'P001',step:0,expires:1})
  assert.ok(notices(s).some(t=>t.includes('人物来信')))
  assert.match(dispatches(s,s.cities.C01),/tab:people/)
  s.heroes.active=[]
  delete s.adventure
  assert.throws(()=>decode(JSON.stringify({s,base:null,cid:'C01',orders:[]})),/adventure/)
})
