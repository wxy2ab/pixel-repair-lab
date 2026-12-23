import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {panelSeeds,simulate} from '../games/jianghan/simulate.mjs'
import {rulers} from '../games/jianghan/realm.js'
import {regiments} from '../games/jianghan/regiment.js'
import {draw,validSeed} from '../games/jianghan/seed.js'

const read=path=>readFileSync(new URL('../games/jianghan/design/'+path,import.meta.url),'utf8')
const rows=(dir,file='balance')=>{
  const [header,...lines]=read(dir+'/'+file+'.csv').trim().split(/\r?\n/)
  const fields=header.split(',')
  return lines.map(line=>Object.fromEntries(line.split(',').map((v,i)=>[fields[i],/^\d+$/.test(v)?Number(v):v])))
}
const scenarios=['standard','frontier','delta']
const before=['v5-legacy','v5-random','v6-baseline','v6-control']
const after=['v6-prior','v6-wide','v6-verify']
const group=(dirs,file)=>dirs.flatMap(dir=>rows(dir,file))
const key=g=>g.scenario+'-'+g.seed
const sum=(a,k)=>a.reduce((n,r)=>n+r[k],0)

test('V6 pairs every scenario and seed exactly once, outside the six-seat and player checks',()=>{
  const prior=panelSeeds('prior'),wide=panelSeeds('wide'),verify=panelSeeds('verify')
  assert.deepEqual(prior,[...panelSeeds('legacy'),...panelSeeds('random')])
  assert.equal(prior.length,280)
  assert.equal(wide.length,200)
  assert.equal(verify.length,120)
  assert.ok([...wide,...verify].every(n=>validSeed(n)&&n>=1e9))
  assert.equal(new Set([...prior,...wide,...verify]).size,600)
  for(const [dir,seeds] of [['v6-prior',prior],['v6-wide',wide],['v6-baseline',wide],['v6-verify',verify],['v6-control',verify]]){
    const expected=scenarios.flatMap(s=>seeds.map(n=>s+'-'+n)).sort()
    for(const name of ['balance','map'])assert.deepEqual(rows(dir,name).map(key).sort(),expected)
    assert.equal(rows(dir,'activity').length,expected.length*rulers.length)
  }
  const games=new Map(group(after).map(g=>[key(g),g]))
  assert.deepEqual([...games.keys()].sort(),group(before).map(key).sort())
  for(const row of rows('proofs'))assert.deepEqual(games.get(key(row)),{...row,observer_runs:1})
})

test('All four victory routes and all six houses win outright on every map',()=>{
  const paths=['military','politics','economy','welfare']
  for(const dir of after){
    const records=rows(dir)
    for(const scenario of scenarios){
      const games=records.filter(g=>g.scenario===scenario&&paths.includes(g.route))
      for(const id of rulers)assert.ok(games.some(g=>g.winner===id),dir+' '+scenario+' '+id)
      for(const id of paths)assert.ok(games.some(g=>g.route===id),dir+' '+scenario+' '+id)
    }
  }
})
test('Delta reserve replays reproduce the winner and all six activity ledgers in every panel',()=>{
  for(const dir of after){
    const game=rows(dir).find(r=>r.scenario==='delta'&&draw(r.seed,15,5)%4===2)
    const result=simulate(game.scenario,game.seed)
    assert.deepEqual([result.month,result.winner,result.paths,result.battles],[game.month,game.winner,game.route,game.battles])
    const logs=rows(dir,'activity').filter(r=>key(r)===key(game))
    assert.equal(logs.length,rulers.length)
    for(const {scenario,seed,ruler,...row} of logs)assert.deepEqual(row,result.activity[ruler])
  }
})
test('Military and welfare converge and the two map leaders lose ground in paired campaigns',()=>{
  const count=(a,p)=>a.filter(p).length
  const wins=(games,r)=>count(games,g=>g.route===r)
  const gap=a=>Math.abs(wins(a,'military')-wins(a,'welfare'))
  for(const [old,now] of [[group(before),group(after)],[group(before.slice(2)),group(after.slice(1))]]){
    assert.equal(old.length,now.length)
    assert.ok(wins(now,'military')>wins(old,'military'))
    assert.ok(wins(now,'welfare')<wins(old,'welfare'))
    assert.ok(gap(now)<gap(old))
    for(const [s,id] of [['frontier','F6'],['delta','F5']]){
      const win=g=>g.scenario===s&&g.winner===id
      assert.ok(count(now,win)<count(old,win),s+' '+id)
    }
  }
})
test('Regiment coverage reflects actual damage, including Xinhe thrusts and fewer shields per Baisha engagement',()=>{
  const atlas=JSON.parse(read('v6-prior/coverage.json'))
  const units=group(after,'regiments')
  assert.deepEqual(Object.keys(atlas),Object.keys(regiments))
  for(const city of Object.keys(regiments)){
    const records=units.filter(r=>r.city===city)
    assert.equal(records.length,after.length)
    for(const r of records){
      assert.equal(r.effective,r.main+r.drill+r.cover)
      assert.ok(r.affected>0&&r.affected<=r.activated&&r.activated<=r.fought&&r.fought<=r.armed,city)
      assert.ok(r.effective<=r.triggers&&r.fought<=r.participations)
    }
    assert.equal(atlas[city].games,1800)
    for(const k of ['fought','affected','participations','main','drill','cover'])assert.equal(atlas[city][k],sum(records,k))
  }
  const examples=JSON.parse(read('v6-prior/examples.json'))
  assert.equal(examples.C02.mode,'drill')
  assert.equal(examples.C12.mode,'cover')
  for(const [prev,now] of [[before.slice(0,2),after[0]],[[before[2]],after[1]],[[before[3]],after[2]]]){
    const fresh=rows(now,'regiments')
    assert.ok(fresh.find(r=>r.city==='C02').drill>0)
    const a=group(prev,'regiments').filter(r=>r.city==='C12')
    const b=fresh.find(r=>r.city==='C12')
    assert.ok(b.cover>0&&b.cover/b.participations<sum(a,'cover')/sum(a,'participations'))
  }
})
