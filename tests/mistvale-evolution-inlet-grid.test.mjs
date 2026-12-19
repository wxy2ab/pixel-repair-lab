import test from 'node:test'
import assert from 'node:assert/strict'
import {spec,menu} from '../scripts/mistvale-evolution-inlet-grid.mjs'
import {path,select,bins} from '../scripts/mistvale-evolution-inlet-grid-player.mjs'
import {fit,remaining,searchModel,propose} from '../scripts/mistvale-evolution-inlet-grid-fit.mjs'
import {pair} from '../scripts/mistvale-evolution-inlet-grid-evolve.mjs'

const group='eliminate/limited/4'
const outcome=(hash,win=false)=>({hash,win,rounds:9,losses:1,timeout:false})
const x={gap:29,city:1,rich:2,actions:3,heal:2,team:6,free:0,first:1}
function sample(index,seat=0){
  const results=Object.fromEntries(menu(group).map(a=>[a,outcome(a,a==='caravan')]))
  return {index,seat,i:index*100,group,windows:{invest:{x},enlist:null},results}
}
test('A historical miss is filled in, a proven unreachable continuation reuses only its actual prior',()=>{
  const t={group:'leaders/open/3',players:3,gate:false,aliases:['wheel'],
    links:{base:'b',prior:'p',wheel:'p'},extraLinks:{early:'e'}}
  const arms=Object.fromEntries(spec(t).items.map(a=>[a.arm,a]))
  assert.equal(arms.chase.from,'prior')
  assert.equal(arms.wheel.link,'p')
  assert.equal(arms.reserve.link,null)
  assert.equal(arms.stores.link,null)
  assert.equal(arms.early.link,'e')
  assert.throws(()=>spec({...t,gate:true}))
  assert.deepEqual(remaining(t.group,'prior',false),['stores','early','reserve'])
})
test('A single map with all seats winning cannot trigger deployment, nor can future labels',()=>{
  const one=[0,1,2,3].map(s=>sample(1,s))
  const {model,evidence}=fit(one,2)
  assert.equal(evidence[group].invest.caravan.maps,1)
  assert.equal(select(model,group,'invest',x),'base')
  assert.throws(()=>fit(one,1))
  assert.throws(()=>searchModel(one,1))
  const past=[sample(1),sample(2),sample(3)]
  assert.equal(select(fit(past,4).model,group,'invest',x),'caravan')
  assert.equal(select(fit(past,4).model,group,'invest',null),'base')
  assert.deepEqual(bins({...x,seed:321,replay:'bad',winner:3},'invest'),bins(x,'invest'))
})
test('Later evidence can only change the branch that reached that public position',()=>{
  const h=arm=>[{arm,bias:1,offset:{}}]
  const model={groups:{[group]:{invest:h('foundry'),enlist:h('guild')},
    'eliminate/open/4':{pursue:h('needle')}}}
  const windows={invest:{x},enlist:{x},commit:{x},pursue:{x}}
  assert.equal(path(model,group,windows),'foundry')
  model.groups[group].invest=[]
  assert.equal(path(model,group,windows),'guild')
  assert.equal(path(model,group,{...windows,enlist:null}),'base')
  assert.equal(path(model,'eliminate/open/4',windows),'needle')
  model.groups['eliminate/open/4'].commit=h('relief')
  assert.equal(path(model,'eliminate/open/4',windows),'relief')
})
test('Ranking uses two paid observations only, distinguishes complementary from redundant wins',()=>{
  const examples=Array.from({length:16},(_,j)=>{
    const t=sample(j)
    t.results.line=outcome('line',j%2===0)
    t.results.caravan=outcome('caravan',j%2===1)
    t.results.guild=outcome('guild',j%2===0)
    t.results.foundry=t.results.base
    return t
  })
  const model=searchModel(examples,17),context={active:'base',group,x}
  const read=[]
  const choices=pair(model,context,a=>{
    read.push(a)
    if(read.length>2)throw Error('Saw unplayed trial')
    return outcome(a)
  })
  assert.deepEqual(read,['base',choices[0]])
  assert.equal(choices.length,2)
  assert.ok(choices.includes('caravan'))
  assert.ok(choices.includes('guild')||choices.includes('line'))
  assert.ok(!choices.includes('foundry'))
  assert.equal(propose(model,context,outcome('base'),{arm:'guild',result:outcome('g')}).arm,'caravan')
})
