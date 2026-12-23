import test from 'node:test'
import assert from 'node:assert/strict'
import {D,army,cities,civ,pop} from '../games/jianghan/core.js'
import {advance,newGame,order,proceed,continueCampaign} from '../games/jianghan/engine.js'
import {tables} from '../games/jianghan/compile-data.mjs'
import {census,judge,settleRealms,remit,standing,votes,recordAllies} from '../games/jianghan/realm.js'
import {addChapter,compressStart,recoverStart} from '../games/jianghan/archive.js'
import {resolveEvent,climate} from '../games/jianghan/events.js'
import {relation} from '../games/jianghan/politics-shared.js'
import {decode} from '../games/jianghan/saves.js'
import {grainEstimate} from '../games/jianghan/council.js'

const total=(list,fn)=>list.reduce((n,x)=>n+fn(x),0)
const resume=s=>decode(JSON.stringify({s,cid:'C01',base:null,orders:[]})).s

test('G01 · standalone tables match the source and the realm conserves its starting stock',async()=>{
  assert.deepEqual(D,await tables())
  const s=newGame(), cs=Object.values(s.cities), fs=Object.values(s.factions), ps=Object.values(s.people)
  assert.deepEqual([cs.length,fs.length,ps.length,ps.filter(p=>p.owner).length],[27,22,135,54])
  assert.deepEqual([total(cs,pop),total(cs,civ),total(cs,army),total(fs,f=>f.cash),total(cs,c=>c.grain)],[27000,22950,4050,162000,283500])
  assert.equal(D.edges.length,51)
  assert.equal(new Set(D.buildings.map(x=>x.id)).size,18)
  assert.equal(D.tech.length,12)
  assert.equal(total(Object.values(newGame({scenario:'delta'}).factions),f=>f.cash),162000-360)
  const w=newGame({scenario:'frontier'})
  assert.equal(total(Object.values(w.cities),pop),27000)
  assert.equal(w.deals['F2|F3'].affinity,-60)
})
for(const plan of ['base','academy','military'])test('G24 · full simulation and save round-trip · '+plan,()=>{
  let s=newGame({testing:true})
  const issue=(type,args)=>assert.equal(order(s,{type,city:'C01',...args}),undefined)
  for(const {month,...row} of D.qa){
    assert.equal(s.month,month)
    if(plan==='academy'&&month===1)issue('economy.build',{id:'academy'})
    if(plan==='academy'&&month===5)issue('economy.tech',{id:'plow'})
    if(plan==='military'&&month===1){
      issue('war.train',{n:40,kind:'spear'})
      issue('war.recruit',{n:40})
    }
    if(plan==='military'&&month===4)issue('economy.jobs',{farm:520,work:100,merchant:80,labor:110})
    const projected=grainEstimate(s,s.cities.C01)
    advance(s)
    const {end,cities:[c]}=s.report
    assert.deepEqual([c.grain,end.cash,end.science,c.crop],['food','cash','science','crop'].map(k=>row[plan+'_'+k]),'P7 month '+month)
    assert.equal(projected.grain,c.grain)
    s=resume(s)
  }
})
test('G02 / G04 · shared training and treasury constraints',()=>{
  const s=newGame({testing:true}), train={type:'war.train',kind:'spear',n:40,city:'C01'}
  assert.equal(order(s,train),undefined)
  assert.ok(order(s,{...train,n:10}))
  assert.equal(s.cities.C01.reserve,10)
  assert.equal(s.factions.F1.cash,5880)
  const a=newGame({player:'F2'})
  a.factions.F2.cash=600
  const construction={type:'economy.build',id:'academy',city:'C04'}
  assert.equal(order(a,construction),undefined)
  assert.ok(order(a,{...construction,city:'C05'}))
  assert.equal(a.factions.F2.cash,120)
})
test('G07 · public water forecast and reopening',()=>{
  const s=newGame()
  assert.ok(climate(s,6).news.some(n=>n.preview&&n.road==='E19'))
  assert.deepEqual(climate(s,7).blocked,['E19'])
  assert.deepEqual(climate(s,8).blocked,[])
})
test('G12 · asylum pauses P7 and the first rent has one payee',()=>{
  const s=newGame({player:'F2',testing:true})
  const d=relation(s,'F1','F2')
  d.until.alliance=99;d.affinity=60
  s.cities.C01.owner='F3'
  recordAllies(s)
  d.affinity=49
  assert.equal(settleRealms(s),false)
  assert.equal(s.phase,'asylum')
  assert.deepEqual(s.request,{id:'F1',city:'C05'})
  s.asylum.F1=true
  assert.equal(settleRealms(s),true)
  assert.equal(s.cities.C05.owner,'F1')
  s.month++
  const h=s.factions.F2,f=s.factions.F1,old=h.cash+f.cash
  s.cities.C05.ledger.tax=449
  remit(s)
  assert.equal(h.cash,12134)
  assert.equal(h.cash+f.cash,old)
})
test('G13 · grain loan follows the city, overflows once and updates its market',()=>{
  const s=newGame({testing:true,player:'F4'})
  const c=s.cities.C01
  c.buildings.granary=2
  s.events=[{id:11,owner:'F1',city:c.id}]
  assert.equal(resolveEvent(s,s.events[0],true),undefined)
  assert.equal(c.grain,10000)
  assert.ok(resolveEvent(s,s.events[0],true))
  advance(s);advance(s)
  c.owner='F4'
  c.buildings.granary=1
  c.grain=17640+920
  advance(s)
  assert.deepEqual([c.ledger.loan,c.ledger.loanLost,c.grain,c.market.stock.grain],[360,190,18000,18000])
  assert.equal(s.claims.length,0)
})
test('A realm with no households splits into independent cities without minting cash',()=>{
  const s=newGame({testing:true})
  s.factions.F2.cash=145
  for(const c of cities(s,'F2')){
    for(const k of ['farm','work','merchant','labor','reserve'])c[k]=0
    for(const k in c.troops)c.troops[k]=0
  }
  census(s);s.month++;census(s);s.month++
  assert.equal(s.factions.F2.alive,true)
  census(s)
  assert.equal(s.factions.F2.alive,false)
  assert.deepEqual([s.factions.N04.cash,s.factions.N05.cash],[73,72])
  assert.equal(pop(s.cities.C04),0)
  const restored=resume(s)
  assert.equal(restored.cities.C05.owner,'N05')
  advance(restored)
  assert.equal(restored.phase,'plan')
})
test('Monthly archives are self-contained, portable and fork without changing the original',async()=>{
  const s=newGame({testing:true})
  let archive=[]
  for(let i=0;i<3;i++){
    archive=addChapter(archive,await compressStart({s,base:null,orders:[],cid:'C01'}))
    advance(s)
  }
  const saved=decode(JSON.stringify({s,base:null,cid:'C01',orders:[],archive}))
  const old=await recoverStart(saved.archive,2,saved.s)
  assert.equal(old.archive.length,2)
  assert.equal(old.s.month,2)
  assert.equal(old.s.factions.F1.cash,6239)
  assert.equal(archive.length,3)
  assert.equal(s.month,4)
  await assert.rejects(recoverStart(archive,2,{...s,seed:7}))
})
test('G16 · ten cities for three months, with three secure seats in extended and four in classic',()=>{
  for(const classic of [true,false]){
    const s=newGame({classic}),f=s.factions.F1
    for(const id of ['C01','C04','C07','C10','C02','C05','C08','C14','C17'])s.cities[id].owner=f.id
    s.month=25;judge(s)
    assert.deepEqual([f.stats.owned,f.stats.secure,f.streak.military],[9,4,0])
    if(!classic){
      s.cities.C10.owner='F4'
      s.cities.C12.owner=f.id
    }
    s.cities.C11.owner=f.id
    for(let i=0;i<2;i++){s.month++;judge(s)}
    assert.deepEqual([f.stats.owned,f.stats.secure,f.streak.military],[10,classic?4:3,2])
    s.cities.C01.troops={spear:59}
    s.month++;judge(s)
    assert.equal(f.streak.military,0)
    s.cities.C01.troops.spear=60
    for(let i=0;i<3;i++){s.month++;judge(s)}
    assert.equal(s.result.winner,f.id)
    assert.deepEqual(s.result.paths,['military'])
  }
  const all=newGame()
  for(const c of Object.values(all.cities))c.owner='F3'
  judge(all)
  assert.equal(all.result.winner,'F3')
  assert.deepEqual(all.result.paths,['military'])
})
test('A legacy unification streak carries over, without awarding months on load',()=>{
  const s=newGame()
  for(const c of Object.values(s.cities).slice(0,18)){
    c.owner='F1'
    for(const id of [c.governor,c.general])if(id)s.people[id].owner='F1'
  }
  s.month=25;judge(s)
  s.month++;judge(s)
  s.expansion=2
  s.adventure.offers=[]
  delete s.rivalAdventures
  const restored=resume(s)
  assert.equal(restored.factions.F1.streak.military,2)
  assert.notEqual(restored.phase,'over')
  restored.month++;judge(restored)
  assert.deepEqual(restored.result.paths,['military'])
})
test('G17 · support needs a live alliance, two city ballots and two September votes',()=>{
  for(const expiry of [32,33]){
    const s=newGame()
    for(const c of Object.values(s.cities).slice(0,18))if(c.id!=='C02'&&Number(c.id.slice(1))%3)c.owner='F1'
    const d=relation(s,'F1','N02')
    Object.assign(d,{candidate:'F1',backer:'N02',until:{endorse:33,alliance:expiry}})
    s.month=21;s.factions.F1.rep=60
    assert.equal(votes(s).filter(x=>x.winner==='F1').length,6)
    judge(s)
    s.month=33;judge(s)
    assert.equal(s.factions.F1.streak.politics,expiry===32?0:2)
    assert.equal(s.result?.winner,expiry===32?undefined:'F1')
  }
})
test('G18 · classic thresholds and 12-month trade expiry',()=>{
  for(const short of [0,1]){
    const s=newGame({classic:true}),f=s.factions.F1
    f.cash=18000
    s.tradeHistory=[['F1','F2','C01','C04',1800],['F3','F1','C07','C01',2000],
      ['F4','F1','C10','C01',2000],['F4','F1','C13','C01',200-short]]
      .map(([seller,buyer,from,to,value])=>({seller,buyer,from,to,value,month:16}))
    for(let i=25;i<=27;i++){s.month=i;judge(s)}
    assert.equal(s.result?.winner,short?undefined:'F1')
    s.month=28
    assert.equal(standing(s,'F1').trade,0)
  }
})
for(const [classic,length] of [[true,6],[false,9]])test('G19 · same four prosperous cities for '+length+' months',()=>{
  const s=newGame({classic}),f=s.factions.F1
  const list=Object.values(s.cities).slice(0,5)
  for(const c of list)Object.assign(c,{owner:'F1',approval:75,order:70,health:75})
  f.arrivals=[{month:25,n:80}]
  list[4].approval=74
  for(let i=25;i<=29;i++){s.month=i;judge(s)}
  assert.equal(f.streak.welfare,5)
  list[4].approval=75;list[0].health=74
  s.month++;judge(s)
  assert.equal(f.streak.welfare,1)
  for(let i=1;i<length;i++){assert.equal(s.result?.winner,undefined);s.month++;judge(s)}
  assert.deepEqual(s.result.paths,['welfare'])
})
test('G20 / G22 · score deadline is terminal and free play requires an explicit action',()=>{
  const s=newGame({testing:true})
  s.month=120
  advance(s)
  const before=JSON.stringify(s)
  assert.equal(s.phase,'over')
  assert.equal(s.result.month,120)
  advance(s);proceed(s)
  assert.equal(JSON.stringify(s),before)
  continueCampaign(s)
  assert.equal(s.month,121)
  advance(s)
  assert.equal(s.phase,'plan')
  assert.equal(cities(s,'F1').length,1)
})
