import test from 'node:test'
import assert from 'node:assert/strict'
import {D, createWorld} from '../games/jianghan/core.js'
import {newGame, advance, order} from '../games/jianghan/engine.js'
import {decode} from '../games/jianghan/saves.js'
import {updatePeople} from '../games/jianghan/politics-officers.js'
import {heroOrder, heroInbox, letter, chronicles, biography, initHeroes, openHeroes, endHeroes, validateHeroes} from '../games/jianghan/heroes.js'
import * as politics from '../games/jianghan/politics.js'

// Run a single officer's two-letter story without mutating any static prose.
function world(){
  const s=createWorld()
  politics.init(s)
  politics.open(s)
  initHeroes(s)
  return s
}
const issue=(s,id,pick,step=0)=>heroOrder(s,{type:'politics.hero',id,step,pick,city:s.people[id].city})
const tick=s=>{endHeroes(s);s.month++;openHeroes(s)}

test('All 135 people have original bilingual lives, including five residents in every town',()=>{
  assert.equal(D.officers.length,135)
  for(const key of ['id','zh','en'])assert.equal(new Set(D.officers.map(x=>x[key])).size,135)
  for(const c of D.cities){
    const people=D.officers.filter(x=>x.home===c.city)
    assert.equal(people.length,5)
    assert.equal(people.filter(x=>x.initialRole==='free').length,3)
  }
  for(const lang of ['zh','en']){
    const lives=D.officers.map(x=>biography({lang},x.id))
    assert.equal(new Set(lives).size,135)
    assert.ok(lives.every(v=>v.length>=15))
    if(lang==='en')assert.ok(lives.every(v=>!/[\u4e00-\u9fff]/.test(v)))
    for(const id of Object.keys(chronicles))assert.ok(biography({lang},id).length>=54)
  }
  assert.equal(Object.keys(chronicles).length,22)
})
test('All character arcs branch after three months and write two permanent chronicle entries',()=>{
  for(const id of Object.keys(chronicles)){
    const responses=[]
    for(const pick of [0,1]){
      const s=world(), p=s.people[id]
      s.cities[p.city].owner=s.player
      for(const who of Object.values(s.people))if(who.id!==id)who.owner=''
      p.owner=s.player
      p.role='idle'
      openHeroes(s)
      assert.equal(heroInbox(s),0)
      tick(s)
      assert.equal(letter(s,id).step,0)
      const first=letter(s,id)
      assert.equal(issue(s,id,pick),undefined)
      assert.ok(issue(s,id,pick))
      assert.equal(heroInbox(s),0)
      tick(s);tick(s)
      assert.equal(heroInbox(s),0)
      tick(s)
      const next=letter(s,id)
      assert.equal(next.step,1)
      responses.push(next.body)
      assert.equal(validateHeroes(JSON.parse(JSON.stringify(s))),true)
      assert.ok(issue(s,id,1,0))
      assert.equal(issue(s,id,1-pick,1),undefined)
      assert.equal(p.history.length,2)
      assert.ok(p.history[0].zh.includes(first.title))
      assert.ok(p.history[1].zh.includes(next.title))
      assert.equal(s.heroes.progress[id].closed,'complete')
      assert.equal(validateHeroes(s),true)
      tick(s)
      assert.equal(heroInbox(s),0)
    }
    assert.notEqual(...responses)
  }
})
test('A reply uses the officer’s actual post, shares inventory and cannot be paid twice',()=>{
  const s=world(),p=s.people.P001,c=s.cities.C01
  openHeroes(s);tick(s)
  const invalid={type:'politics.hero',id:p.id,pick:0,step:0,city:'C02'}
  assert.ok(heroOrder(s,invalid))
  assert.ok(issue(s,p.id,2))
  c.grain=179
  assert.equal(letter(s,p.id).options[0].affordable,false)
  assert.ok(issue(s,p.id,0))
  assert.equal(c.grain,179)
  c.grain=180
  c.imported.grain=120
  assert.equal(issue(s,p.id,0),undefined)
  assert.deepEqual([c.grain,c.imported.grain,c.approval,p.loyalty],[0,0,68,78])
  assert.ok(issue(s,p.id,1))
  assert.equal(c.order,65)
})
test('Campaign orders and the save codec preserve a selected branch between chapters',()=>{
  let s=newGame({manual:false})
  const request={type:'politics.hero',id:'P001',step:0,pick:1,city:'C01'}
  const roundTrip=(base=null,orders=[])=>decode(JSON.stringify({s,base,orders,cid:'C01'}))
  advance(s)
  assert.equal(heroInbox(s),1)
  const original=structuredClone(s)
  assert.equal(order(s,request),undefined)
  const reload=roundTrip(original,[{o:request,label:'沈砚'}])
  assert.equal(heroInbox(reload.base),1)
  s=reload.s
  assert.equal(heroInbox(s),0)
  assert.ok(order(s,request))
  for(let month=3;month<=5;month++){
    advance(s)
    assert.equal(s.month,month)
    s=roundTrip().s
  }
  assert.equal(s.heroes.progress.P001.first,1)
  assert.equal(letter(s,'P001').step,1)
  s.factions[s.player].science=998
  assert.match(letter(s,'P001').options[0].detail,/研究 \+1/)
  assert.equal(order(s,{...request,step:1,pick:0}),undefined)
  assert.equal(roundTrip().s.heroes.progress.P001.closed,'complete')
  assert.equal(s.factions[s.player].science,999)
  s.people.P001.history=[]
  const view=politics.view(s,'C01','people',{base:'C01',person:'P001'})
  assert.match(view,/召船工对簿/)
  assert.match(view,/刊印簿册，教人识字/)
})
test('An 81-officer save retains its former postings and starts the new stories on the next opening',()=>{
  const old=newGame({manual:false})
  old.people.P001.loyalty=83
  delete old.heroes
  delete old.adventure
  delete old.expansion
  for(const p of D.officers.slice(81))delete old.people[p.id]
  const {s}=decode(JSON.stringify({s:old,cid:'C01',orders:[],base:old}))
  assert.equal(Object.keys(s.people).length,135)
  assert.equal(s.people.P001.loyalty,83)
  for(const p of D.officers.slice(81)){
    assert.equal(s.people[p.id].role,'free')
    assert.equal(s.people[p.id].city,p.home)
  }
  advance(s)
  advance(s)
  assert.equal(letter(s,'P001').step,0)
})
test('Unanswered letters close at month end, and departed officers cannot be impersonated',()=>{
  const s=world()
  openHeroes(s);tick(s)
  assert.equal(letter(s,'P001').expires,4)
  tick(s);tick(s)
  assert.equal(heroInbox(s),2)
  tick(s)
  assert.equal(s.heroes.progress.P001.closed,'expired')
  assert.ok(issue(s,'P001',0))
  assert.equal(heroInbox(s),1)
  s.people.P002.role='captive'
  assert.equal(heroInbox(s),0)
  assert.ok(issue(s,'P002',0))
  tick(s)
  assert.equal(heroInbox(s),0)
  const unattended=world()
  unattended.auto=true
  openHeroes(unattended)
  for(let i=0;i<24;i++)tick(unattended)
  assert.equal(heroInbox(unattended),0)
})
test('Equipment at the stat cap yields to permanent promotion and story gains',()=>{
  const s=world(),p=s.people.P001
  openHeroes(s);tick(s)
  p.intellect=100
  p.gearBonus={intellect:22,command:0,might:0,politics:25,charm:0}
  p.politics=100;p.merit=11
  assert.equal(issue(s,p.id,1),undefined)
  assert.equal(p.gearBonus.intellect,21)
  assert.equal(p.storyBonus.intellect,1)
  updatePeople(s)
  assert.equal(p.gearBonus.politics,24)
  assert.equal(p.politics,100)
})
test('Forged hero indices, dates and bonuses are rejected before reading the UI',()=>{
  const s=world()
  openHeroes(s);tick(s)
  for(const edit of [
    v=>v.heroes.active.push({...v.heroes.active[0]}),
    v=>v.heroes.active[0].step=1,
    v=>v.heroes.active[0].id='P135',
    v=>v.heroes.progress.P001.first=9,
    v=>v.heroes.progress.P001.closed='complete',
    v=>v.people.P001.storyBonus={cash:1000}
  ]){
    const v=structuredClone(s)
    edit(v)
    assert.throws(()=>validateHeroes(v))
  }
})
test('Gazetteer shows every life without leaking an enemy post, and lets the player reply to local events',()=>{
  for(const lang of ['zh','en']){
    const s=world(),l={}
    s.lang=lang
    openHeroes(s);tick(s)
    const view=()=>politics.view(s,'C01','people',l)
    const act=(key,value)=>politics.action(s,'C01','people',l,'politics:'+key,o=>heroOrder(s,o),value)
    const old=structuredClone(s)
    assert.match(view(),/politics:hero:P001:0:0/)
    act('toggle:library')
    act('set:district','world')
    act('set:reading:P135')
    assert.ok(view().includes(biography(s,'P135')))
    assert.ok(!view().includes('politics:visit:P135'))
    assert.deepEqual(s,old)
    act('visit:P001')
    assert.equal(act('hero:P001:0:0'),undefined)
    assert.equal(s.heroes.progress.P001.first,0)
  }
})
