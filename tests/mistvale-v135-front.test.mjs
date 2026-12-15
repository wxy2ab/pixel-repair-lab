import assert from 'node:assert/strict'
import test from 'node:test'
import {M} from '../scripts/mistvale-v135-trials.mjs'
import {createFFA} from '../scripts/mistvale-free-for-all.mjs'
function setup(t,fog='off'){
  const g=createFFA({seed:135,size:3,races:[0,4],fog,townLimits:{actions:1,trade:1}})
  t.after(()=>g.dispose())
  const {s}=g
  s.round=24
  s.units=s.units.filter(u=>!u.side||u.type==='leader')
  const index=M.mapOf(s).economy.plots.findIndex(p=>p.home===1&&p.type==='market')
  const site=M.mapOf(s).economy.plots[index]
  s.eco.sites[index]={type:'market',level:4,branch:1,side:1}
  const add=(x,y)=>Object.assign(M.spawn(s,{x,y,z:0,type:'archer',side:0}),{ffa:true})
  const target=s.units.find(u=>u.side)
  return {g,s,add,index,site,target}
}
test('Seizing a tier IV enemy market cuts its actual income and resets upgrades under native rules',t=>{
  const {g,s,index,site,add}=setup(t)
  const runner=add(27,10)
  const before=M.income(s,1),screen=g.view(),copy=structuredClone(screen)
  const acts=[]
  const a=M.v135Front(screen,'raid',k=>acts.push(k))(screen)
  assert.deepEqual(screen,copy)
  assert.equal(a.kind,'move')
  assert.equal(a.id,runner.id)
  assert.equal(M.distance(a,site),0)
  assert.deepEqual(acts,['capture/market'])
  assert.ok(g.act(a))
  assert.equal(s.eco.sites[index].side,0)
  assert.equal(M.economy.siteLevel(s.eco.sites[index]),1)
  assert.equal(before-M.income(s,1),14)
  assert.equal(M.townCounts(s).actions,0)
})
test('A nearly defeated lord takes priority over the adjacent resource raid',t=>{
  const {g,add,target}=setup(t)
  target.hp=1
  add(27,10);add(27,11)
  const v=g.view()
  assert.equal(M.v135Front(v,'raid')(v),undefined)
  const player=M.v135Trial(v,'both',()=>{})
  let acted=false
  for(let i=0;i<30;i++){
    const a=player.next(g.view())
    assert.ok(g.act(a))
    if(a.kind==='attack'){assert.equal(a.target,target.id);acted=true;break}
  }
  assert.ok(acted)
})
test('A hidden market, an unseen wounded leader and opponent gold never change the visible plan',t=>{
  const {g,s,index,site,target}=setup(t,'all')
  assert.ok(!M.explored(s,site)&&!M.explored(s,target))
  const trial=()=>{
    const v=g.view()
    const a=M.v135Trial(v,'both')
    return a.next(v)
  }
  const a=trial()
  target.hp=1
  s.eco.sites[index]=null
  s.gold[1]+=1000
  assert.deepEqual(trial(),a)
})
test('A column advances on one front without spending attacks twice or overriding a threatened keep',t=>{
  const {s,g,target,add}=setup(t)
  const group=[add(22,11),add(22,12),add(22,13)]
  const v=g.view(),advance=M.v135Front(v,'push')
  const a=advance(v),u=group.find(x=>x.id===a.id)
  assert.ok(u&&M.distance(a,target)<M.distance(u,target))
  assert.ok(g.act(a))
  assert.ok(!u.acted)
  const home=s.units.find(x=>!x.side&&x.type==='leader')
  for(const x of [5,6])M.spawn(s,{side:1,type:'reefbow',x,y:home.y,z:0})
  const danger=g.view()
  assert.ok(M.v7Context(danger).threats.length>=2)
  assert.equal(advance(danger),undefined)
})
test('One operation and one trade remain upper bounds for the treasury',t=>{
  const {s,g}=setup(t)
  s.gold[0]=10
  for(const r of Object.keys(M.ecoStock(s)))M.ecoStock(s)[r]=30
  const policy=M.v135Front(g.view(),'economy')
  const order=policy(g.view())
  assert.equal(order.kind,'economy')
  assert.ok(g.act(order))
  assert.equal(policy(g.view()),undefined)
  assert.equal(M.townCounts(s).actions,1)
  assert.ok(M.townCounts(s).trade<=1)
})
test('Only a solvent and safe capital crafts a second-line plate, with no free healing or second craft',t=>{
  const {s,g,add}=setup(t)
  s.round=14
  add(12,9);add(13,9);add(11,9)
  const plot=M.mapOf(s).economy.plots.findIndex(p=>p.home===0&&p.type==='forge')
  assert.ok(plot>=0)
  s.eco.sites[plot]={type:'forge',level:4,branch:1,side:0}
  for(const k of Object.keys(M.ecoStock(s)))M.ecoStock(s)[k]=30
  const offer=()=>M.v135Reserve(g.view(),'plate')(g.view())
  s.gold[0]=5
  assert.equal(offer(),undefined)
  s.gold[0]=50
  const chief=s.units.find(u=>!u.side&&u.type==='leader'),health=chief.hp
  chief.hp=5
  assert.equal(offer(),undefined)
  chief.hp=health
  const make=offer()
  assert.deepEqual(make,{kind:'economy',op:'craft',type:'drakeplate'})
  const stock={...M.ecoStock(s)}
  assert.ok(g.act(make))
  for(const [k,price] of Object.entries(M.economy.recipes.drakeplate.cost))
    assert.equal(M.ecoStock(s)[k],stock[k]-price)
  const equip=offer()
  assert.equal(equip.kind,'equip')
  assert.equal(equip.item,'drakeplate')
  const before=s.units.find(u=>u.id===equip.id),hp=before.hp,cap=M.stats(before).hp
  assert.ok(g.act(equip))
  const after=s.units.find(u=>u.id===equip.id)
  assert.equal(after.hp,hp)
  assert.equal(M.stats(after).hp,cap+16)
  assert.equal(M.townCounts(s).actions,1)
  assert.equal(offer(),undefined)
})
