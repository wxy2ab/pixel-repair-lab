import test from 'node:test'
import assert from 'node:assert/strict'
import {fit,summarize} from '../scripts/mistvale-evolution-inlet-breach-fit.mjs'
import {choose,pivot} from '../scripts/mistvale-evolution-inlet-breach-policy.mjs'

const game=(index,kind='panel',winner='focus',charge=false)=>{
  const result=Object.fromEntries(['old','order','focus','fire'].map(hash=>[hash,{hash,win:hash===winner,timeout:false}]))
  return {index,kind,x:{charge},model:{all:'old'},result,first:'focus',second:'fire',known:false}
}
test('a hundred wins from one map or selected losses cannot promote a player',()=>{
  assert.equal(choose(fit(Array(100).fill(game(1)),2).player,{charge:false}),'old')
  const rs=[1,2,3,4].map(i=>game(i,'rescue','order'))
  const m=fit(rs,5)
  assert.equal(m.search.first,'order')
  assert.equal(m.search.stalled,true)
  assert.equal(choose(m.player,{charge:true}),'old')
  assert.throws(()=>fit(rs,4))
})
test('update the live policy by actual previous map gains and withhold the losing subgroup',()=>{
  const rs=[1,2,3,4].flatMap(i=>[game(i),game(i),game(i),game(i,'panel','old',true)])
  const model=fit(rs,5)
  assert.equal(choose(model.player,{charge:false}),'focus')
  assert.equal(choose(model.player,{charge:true}),'old')
  assert.equal(choose(model.player,null),'old')
  assert.equal(summarize(rs).panel.outcomes.selected.wins,4)
})
test('retry learns the failure complement and records concealed extra trials separately',()=>{
  const rs=[game(1,'rescue','focus'),game(2,'rescue','focus'),game(3,'rescue','fire'),game(4,'rescue','order')]
  const {search}=fit(rs,5)
  assert.deepEqual([search.first,search.second],['focus','fire'])
  const x=summarize(rs).rescue
  assert.deepEqual([x.outcomes.selected.wins,x.two,x.covered],[2,3,4])
})
test('the unboosted policy never spends a command and waits for actual cofire',()=>{
  const M={moves(){},routes(){},explored:()=>true,townLimits:()=>({actions:1}),v4Visible:v=>v,
    commandTypes:{charge:{cost:3}},recipients:v=>v.units.filter(u=>!u.side),distance:()=>1,
    preview:()=>({d:10}),forecast:()=>({d:16}),stats:()=>({reach:2,attacks:[{reach:2}]}),
    exchangeOdds:(u,t,p)=>({kill:0,loss:0,taken:0,dealt:p.d})}
  const s={commands:[{points:4,used:false}],round:14,units:[{side:0,id:1,hp:30},{side:1,id:3,hp:21}]}
  const events=[]
  const next=pivot(M,{notify(){}},()=>({next:()=>({kind:'end'})}),t=>events.push(t),{all:'fire'})
  assert.equal(next(s).next().kind,'end')
  assert.equal(events.length,0)
  s.units.push({id:2,side:0,hp:25})
  assert.equal(next(s).next().kind,'attack')
  assert.deepEqual([events.length,events[0].mode,events[0].x.charge],[1,'fire',true])
})
