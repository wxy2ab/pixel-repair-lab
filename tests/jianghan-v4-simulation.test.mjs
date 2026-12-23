import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {advance,newGame} from '../games/jianghan/engine.js'
import {regiments} from '../games/jianghan/regiment.js'
import {rulers} from '../games/jianghan/realm.js'

const file=path=>readFileSync(new URL('../games/jianghan/design/'+path,import.meta.url),'utf8')
function rows(folder,kind='balance'){
  const [keys,...values]=file(folder+'/'+kind+'.csv').trim().split(/\r?\n/)
  const headers=keys.split(',')
  return values.map(line=>Object.fromEntries(line.split(',').map((v,i)=>[headers[i],/^\d+$/.test(v)?Number(v):v])))
}
const key=g=>g.scenario+'-'+g.seed
const samples=[['expanded-v4','baseline-v4',0],['holdout-v4','baseline-holdout-v4',400],['final-v4','baseline-final-v4',800]]

test('Paired campaigns cover the same worlds, with no observer or validation duplicates',()=>{
  const seen=new Map()
  for(const [after,before,start] of samples){
    const games=rows(after)
    assert.equal(games.length,120)
    assert.deepEqual(games.map(key),rows(before).map(key))
    for(const g of games){
      assert.ok(g.seed>=start && g.seed<start+40)
      assert.ok(['standard','frontier','delta'].includes(g.scenario))
      assert.ok(!seen.has(key(g)))
      seen.set(key(g),g)
      assert.ok(rulers.includes(g.winner)&&g.month<=120)
      assert.equal(g.observer_runs,1)
    }
    for(const id of rulers)assert.ok(games.some(g=>g.winner===id),after+' '+id)
    for(const route of ['politics','welfare','military','economy']){
      assert.ok(games.some(g=>g.route===route),after+' '+route)
    }
  }
  for(const g of rows('archive-v4')){
    assert.deepEqual({...g,observer_runs:1},seen.get(key(g)))
  }
  const baseline=rows('baseline-v4').filter(g=>g.seed<9)
  assert.deepEqual(baseline,rows('archive-v3').map(g=>({...g,observer_runs:1})))
})

test('Every local skill affects a real hit and every deployment and campaign count reconciles',()=>{
  for(const [folder] of samples){
    const records=rows(folder,'regiments')
    assert.deepEqual(records.map(r=>r.city),Object.keys(regiments))
    for(const r of records){
      const label=folder+' '+r.city
      assert.ok(120>=r.armed && r.armed>=r.fought && r.fought>=r.activated && r.activated>=r.affected,label)
      assert.ok(r.participations>=r.fought && r.triggers>=r.activated,label)
      assert.ok(r.triggers>=r.effective && r.effective>=r.affected,label)
      assert.ok(r.affected>0,label)
    }
  }
})

test('The matched panel narrows the Bashan–Jiangling gap and the spread of outright victories',()=>{
  const wins=(games,k,v)=>games.filter(g=>g[k]===v).length
  const gap=games=>Math.abs(wins(games,'winner','F6')-wins(games,'winner','F4'))
  const spread=(games,k,ids)=>{
    const counts=ids.map(id=>wins(games,k,id))
    return Math.max(...counts)-Math.min(...counts)
  }
  for(const [after,before] of samples){
    assert.ok(gap(rows(after))<gap(rows(before)),after)
  }
  const old=samples.flatMap(([,dir])=>rows(dir))
  const now=samples.flatMap(([dir])=>rows(dir))
  assert.ok(wins(now,'winner','F4')>wins(old,'winner','F4'))
  assert.ok(wins(now,'winner','F6')<wins(old,'winner','F6'))
  for(const [key,ids] of [['winner',rulers],['route',['military','politics','economy','welfare']]]){
    assert.ok(spread(now,key,ids)<spread(old,key,ids))
  }
  assert.ok(now.every(g=>g.route!=='score'))
})

test('Replay every example shown in the city atlas from the unmodified world, up to its exact hit',()=>{
  const examples=JSON.parse(file('v6-prior/examples.json'))
  assert.deepEqual(Object.keys(examples),Object.keys(regiments))
  const campaigns=new Map()
  for(const [city,row] of Object.entries(examples)){
    assert.ok(row,city)
    if(!campaigns.has(key(row)))campaigns.set(key(row),[])
    campaigns.get(key(row)).push({city,...row})
  }
  for(const group of campaigns.values()){
    const {scenario,seed}=group[0]
    const s=newGame({scenario,seed,player:'F1',auto:true})
    for(let month=1;month<=Math.max(...group.map(r=>r.month));month++){
      advance(s)
      for(const row of group.filter(r=>r.month===month)){
        const encounter=s.report.clashes.find(b=>b.id===row.id)
        assert.equal(s.report.month,row.month)
        assert.equal(encounter.city,row.battle)
        assert.equal(encounter.field,row.field)
        const skill=encounter.skills.find(r=>r.city===row.city&&r.owner===row.owner)
        assert.ok(skill.effective>0,row.city)
        for(const k of ['round','type','unit','target','damage','base','mode','rate'])assert.equal(skill.example[k],row[k],row.city+' '+k)
        const regiment=regiments[row.city]
        assert.equal(row.rate,row.mode==='main'?regiment.rate:regiment[row.mode].rate)
        assert.equal(Math.sign(row.damage-row.base),Math.sign(row.rate),row.city)
      }
    }
  }
})
