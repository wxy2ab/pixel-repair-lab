import test from 'node:test'
import assert from 'node:assert/strict'
import {M} from '../scripts/mistvale-v136-runtime.mjs'
import {createFFA} from '../scripts/mistvale-free-for-all.mjs'
await import('../games/mistvale/v137-operations.js')

const base={plan:{name:'prior'},next:()=>({kind:'end'})}
function board(t,{fog='off',actions=1}={}){
  const g=createFFA({seed:135,size:3,races:[0,4],fog,
    ...(actions?{townLimits:{actions,trade:1}}:{})})
  t.after(()=>g.dispose())
  const {s}=g
  s.round=17
  const lord=s.units.find(u=>u.side&&u.type==='leader')
  const chief=s.units.find(u=>!u.side&&u.type==='leader')
  const add=(x,y,type='archer',side=0)=>Object.assign(M.spawn(s,{x,y,z:0,side,type}),{ffa:true})
  const site=(type,level=1,branch=0,side=0)=>{
    const index=M.mapOf(s).economy.plots.findIndex(p=>p.home===side&&p.type===type)
    s.eco.sites[index]={side,type,level,branch}
    return index
  }
  return {g,s,lord,chief,add,site}
}
function run(g,arm){
  const log=[],orders=[]
  const driver=M.v137Operation(g.view(),base,arm,k=>log.push(k))
  assert.equal(driver.plan,base.plan)
  for(let i=0;i<34;i++){
    const v=g.view(),copy=structuredClone(v)
    const a=driver.next(v)
    assert.deepEqual(v,copy)
    if(!a||a.kind==='end')break
    assert.ok(log.at(-1).startsWith(arm+'/'))
    if(a.kind==='economy')assert.ok(M.economy.quote(v,a))
    if(a.kind==='attack')assert.ok(M.preview(v,a.id,a.target,a.attack))
    if(a.kind==='move')assert.ok(M.moves(v,a.id).some(p=>!M.distance(a,p)))
    assert.ok(g.act(a))
    const limit=M.townLimits(g.s).actions
    if(limit)assert.ok(M.townCounts(g.s).actions<=limit)
    orders.push(a)
  }
  assert.equal(log.length,orders.length)
  assert.ok(log.length<=32)
  return orders
}

test('Industry uses its single construction slot, then drafts ranged troops with gold',t=>{
  const {g,s}=board(t)
  const old=M.income(s,0)
  const actions=run(g,'industry')
  assert.equal(actions[0].type,'market')
  assert.equal(M.income(s,0),old+2)
  assert.equal(M.townCounts(s).actions,1)
  const troops=actions.filter(a=>a.kind==='recruit')
  assert.equal(troops.length,2)
  assert.ok(troops.every(a=>a.type==='archer'))
})

test('Market path depends on whether selling consumes the only town action',t=>{
  for(const cap of [0,1]){
    const {s,site,g}=board(t,{actions:cap})
    site('mill')
    site('academy')
    const index=site('market')
    const v=g.view(),a=M.v137Operation(v,base,'industry').next()
    assert.equal(a.op,'upgrade')
    assert.equal(a.index,index)
    assert.equal(a.branch,cap?1:2)
    assert.ok(g.act(a))
  }
})

test('Arsenal promotes multiple neighbours with two laurels while preserving its town action',t=>{
  const {g,s}=board(t)
  s.bag={laurel:2,emberseal:1}
  const a=run(g,'arsenal')
  assert.equal(a.filter(o=>o.item==='laurel').length,2)
  assert.ok(a.filter(o=>o.kind==='promote').length>=4)
  assert.ok(s.units.some(u=>u.gear==='emberseal'&&!u.side))
  assert.equal(M.townCounts(s).actions,1)
})

test('Arsenal trains the equipped firing line when the workshops are ready',t=>{
  const {g,s,site}=board(t)
  site('forge',4,1)
  site('sanctum',3,1)
  site('academy',2,1)
  s.eco.capitals[0]={type:'citadel',level:3,round:2}
  s.bag={emberseal:5}
  const a=run(g,'arsenal')
  const train=a.find(o=>o.op==='train')
  assert.equal(train.type,'flurry')
  assert.equal(s.units.find(u=>u.id===train.id).gear,'emberseal')
  assert.equal(M.townCounts(s).actions,1)
})

test('Lock captures a hostile sanctum and concentrates the volley on its lord',t=>{
  const {g,s,add,site,lord}=board(t)
  s.units=s.units.filter(u=>!u.side||u===lord)
  for(const y of [9,10,11,12])add(24,y)
  const index=site('sanctum',3,2,1)
  s.commands[0].points=3
  const a=run(g,'lock')
  assert.equal(s.eco.sites[index].side,0)
  assert.equal(M.economy.siteLevel(s.eco.sites[index]),1)
  assert.ok(a.some(o=>o.order==='charge'))
  const hits=a.filter(o=>o.kind==='attack')
  assert.ok(hits.length>=2)
  assert.ok(hits.every(o=>o.target===lord.id))
})

test('Lock occupies the last castle recruitment hex with a unit that can fire',t=>{
  const {g,s,add,lord}=board(t)
  add(30,11,'tidelance',1)
  add(30,12,'tidelance',1)
  add(28,13)
  add(27,11)
  const v=g.view(),a=M.v137Operation(v,base,'lock').next()
  assert.equal(a.kind,'move')
  assert.deepEqual([a.x,a.y],[29,12])
  assert.ok(g.act(a))
  const soldier=s.units.find(u=>u.id===a.id)
  assert.ok(M.inReach(s,soldier,lord))
})

test('Every option heals an injured lord before committing resources elsewhere',t=>{
  const {s,chief}=board(t)
  chief.hp-=19
  s.bag.potion=1
  for(const arm of ['industry','arsenal','lock']){
    const a=M.v137Operation(s,base,arm).next()
    assert.deepEqual(a,{kind:'use',item:'potion',id:chief.id})
  }
})

test('Lock does not target an unseen lord and rejects stale turns',t=>{
  const {s,lord,add}=board(t,{fog:'all'})
  assert.equal(M.explored(s,lord),false)
  add(26,10)
  add(26,11)
  const driver=M.v137Operation(s,base,'lock',()=>assert.fail('Hidden pressure'))
  assert.deepEqual(driver.next(),base.next())
  assert.equal(driver.next({...s,round:s.round+1}),null)
  assert.equal(driver.next({...s,seat:1}),null)
  assert.equal(M.v137Operation(s,null,'industry'),null)
  assert.equal(M.v137Operation(s,base,'base'),base)
})
