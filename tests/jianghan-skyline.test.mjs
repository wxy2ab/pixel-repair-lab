import test from 'node:test'
import assert from 'node:assert/strict'
import {D} from '../games/jianghan/core.js'
import {newGame,order,advance} from '../games/jianghan/engine.js'
import {decode} from '../games/jianghan/saves.js'
import {siteOf,spriteCell,architecture,skyline,completedProjects} from '../games/jianghan/skyline.js'
import {scene} from '../games/jianghan/scenes.js'
import {goals} from '../games/jianghan/council.js'
import {skillName} from '../games/jianghan/regiment.js'
import {regionalView} from '../games/jianghan/districts.js'

const run=(s,id,mode='build',branch='-')=>assert.equal(order(s,{type:'economy.build',city:'C01',id,mode,branch}),undefined)
const home=s=>scene(s,{cid:'C01',orders:[],map:false},true)
const reopen=s=>decode(JSON.stringify({s,cid:'C01',orders:[],base:null})).s
const body=(s,c)=>skyline(s,c,false)

test('Every building level and port specialization uses a distinct valid atlas cell, with a separate construction sprite',()=>{
  const cells=[spriteCell('site',1)]
  const s=newGame()
  for(const row of D.buildings){
    const cell=spriteCell(row.id,row.level,row.branch)
    const [sheet,x,y]=cell
    assert.ok(sheet>=1&&sheet<=5&&x>=0&&x<4&&y>=0&&y<3)
    cells.push(cell)
    const c=structuredClone(s.cities.C01)
    c.buildings[row.id]=row.level
    if(row.id==='dock')c.port=row.branch
    const appeared=architecture(c).includes('data-structure="'+row.id+'"')
    assert.equal(appeared,row.extra!=='start',row.zh)
  }
  assert.equal(cells.length,60)
  assert.equal(new Set(cells.map(a=>a.join(','))).size,cells.length)
})
test('Purchasing a prefecture changes scaffolding immediately and reveals the new structure after exactly three turns',()=>{
  const s=newGame({testing:true}),c=s.cities.C01
  const first=architecture(c)
  assert.equal(first,'')
  run(s,'hall')
  assert.equal(s.factions.F1.cash,5100)
  assert.match(home(s),/class="[^"]*scaffold/)
  assert.doesNotMatch(home(s),/data-structure="hall" data-tier="2"/)
  const workSite=siteOf(c,'hall')
  for(let m=1;m<3;m++){
    advance(s)
    assert.match(architecture(c),/scaffold/)
    assert.equal(c.buildings.hall,1)
    assert.equal(completedProjects(s),'')
  }
  advance(s)
  assert.equal(s.month,4)
  assert.match(home(s),/data-structure="hall" data-tier="2"/)
  assert.doesNotMatch(architecture(c),/scaffold/)
  assert.match(completedProjects(s),/郡府/)
  assert.deepEqual(siteOf(c,'hall'),workSite)
  assert.match(body(s,c),/郡府/)
  assert.doesNotMatch(skyline(s,c,true),/郡府/)
  assert.equal(architecture(reopen(s).cities.C01),architecture(c))
  assert.match(regionalView(s,c),/data-structure="hall"/)
  assert.doesNotMatch(regionalView(s,s.cities.C02),/data-structure=/)
})
test('Pause, cancellation, reopening, damage, restoration and removal follow actual city data',()=>{
  const s=newGame({testing:true}),c=s.cities.C01
  run(s,'clinic')
  const project=mode=>assert.equal(order(s,{type:'economy.project',city:c.id,mode}),undefined)
  project('pause')
  assert.match(architecture(c),/underway paused/)
  advance(s)
  assert.match(architecture(c),/underway paused/)
  project('cancel')
  assert.equal(architecture(c),'')
  run(s,'clinic')
  advance(s)
  const complete=architecture(c)
  assert.match(complete,/data-structure="clinic"/)
  c.pendingDamage='clinic'
  advance(s)
  assert.match(architecture(c),/ruin/)
  assert.match(body(s,c),/受损/)
  run(s,'clinic','repair')
  advance(s)
  assert.equal(architecture(c),complete)
  run(s,'clinic','remove')
  advance(s)
  assert.equal(architecture(c),'')
})
test('All 27 local plans retain fixed sites, a stable lot per optional building and readable battle doctrine',()=>{
  const s=newGame()
  const towns=new Set()
  for(const c of Object.values(s.cities)){
    c.lots={academy:1,stable:2,armory:3,canal:4,dock:5,tavern:6,watch:7}
    const sites=[...Object.keys(c.buildings),...Object.keys(c.lots)].map(k=>siteOf(c,k))
    assert.ok(sites.every(([x,y])=>x>0&&x<100&&y>0&&y<100))
    assert.equal(new Set(sites.map(p=>p.join())).size,sites.length,c.id)
    towns.add(JSON.stringify(sites))
    for(const lang of ['zh','en']){
      s.lang=lang
      assert.ok(regionalView(s,c).includes(skillName(s,c)))
    }
  }
  assert.equal(towns.size,27)
})
test('City comparisons and rival activity are read-only and support both languages',()=>{
  const s=newGame({scenario:'delta'})
  advance(s)
  const c=s.cities.C01
  for(const lang of ['zh','en']){
    s.lang=lang
    const snapshot=JSON.stringify(s)
    assert.match(skyline(s,c,true),/data-structure="dock"/)
    const rows=goals(s)
    assert.equal(rows.match(/class="jh-rival"/g).length,6)
    assert.doesNotMatch(rows+body(s,c),/NaN|undefined/)
    assert.equal(JSON.stringify(s),snapshot)
  }
})
