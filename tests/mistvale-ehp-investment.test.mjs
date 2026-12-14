import test from 'node:test'
import assert from 'node:assert/strict'
for(const file of ['campaign','tide-early','tide-middle','tide-finale','grove','forge','sky','dusk','dusk-early',
  'dusk-middle','dusk-finale','atlas-v2','legacy','units','creatures','abilities','heroes','studies','hero-ai',
  'items','gear-advisor','pack-gear','scenarios','expeditions','puzzles','economy','tactics','engine','operations',
  'chronicles','tide','tide-ai','wild','missions','stories','library','transport','domains','world','fog-chapters',
  'fog','strategy-field','strategy-economy','strategy-value','ehp-armor','ehp-investment'])
  await import('../games/mistvale/'+file+'.js')
const M=globalThis.MV
const city=(config={})=>M.createExpedition({mode:'city',seed:74,sides:2,race:0,project:'off',...config})
function value(state,side=0,turns=8,attackIncluded=false){
  const s=M.strategyView(state),ctx=M.strategyContext(s,side,u=>M.strategyUnit(s,u))
  ctx.turns=turns
  ctx.attackIncluded=attackIncluded
  ctx.armor=u=>M.ehpArmor(s,u,M.ehpMix(s,u.side===side?ctx.foes:ctx.own))
  return M.ehpInvestment(s,side,ctx)
}
const order=(s,op,type,extra)=>assert.ok(M.act(s,{kind:'economy',op,type,...extra}),op+' '+type)
function rich(s){
  s.gold[0]=300
  for(const k in s.eco.stocks[0])s.eco.stocks[0][k]=80
  return s
}
test('income stays in the ledger while an open, affordable training slot has an extra return',()=>{
  const s=rich(city())
  const before=M.strategyEconomy(s,0,M.strategyContext(s,0,u=>M.strategyUnit(s,u)))
  order(s,'build','mill')
  assert.equal(value(s),0)
  assert.notEqual(M.strategyEconomy(s,0,M.strategyContext(s,0,u=>M.strategyUnit(s,u))),before)
  order(s,'build','academy')
  assert.ok(value(s)>value(s,0,2))
  assert.equal(value(s,0,1),0)
  const isolated=structuredClone(s)
  for(const u of isolated.units.filter(u=>!u.side))order(isolated,'train','vigor',{id:u.id})
  assert.equal(value(isolated),0)
  for(const k in s.eco.stocks[0])s.eco.stocks[0][k]=0
  assert.equal(value(s),0)
})
test('the hall only improves muster with a recruitable keep, while a forge can serve the field',()=>{
  const s=rich(city())
  order(s,'build','hall')
  assert.ok(value(s)>0)
  const lord=s.units.find(u=>!u.side&&u.type==='leader')
  Object.assign(lord,M.recruitCells(s)[0])
  assert.equal(value(s),0)
  order(s,'build','forge')
  const before=structuredClone(s)
  assert.ok(value(s)>0)
  assert.deepEqual(s,before)
  order(s,'upgrade','forge',{index:M.economy.plotIndex(s,'forge'),branch:1})
  assert.ok(value(s)>value(before))
})
test('a threatened fort only adds the unpriced share of its damage',()=>{
  const s=rich(city()),p=M.mapOf(s).economy.sources[0]
  s.eco.owners[0]=0
  const v=s.units.find(u=>u.side&&u.type!=='leader')
  Object.assign(v,M.neighbors(p.x,p.y,p.z)[0])
  order(s,'fortify','node',{x:p.x,y:p.y,z:p.z})
  const view=M.strategyView(s),ctx=M.strategyContext(view,0,()=>0)
  ctx.armor=()=>({factor:2})
  const high=M.ehpInvestment(view,0,ctx)
  assert.ok(high>0&&high<=16)
  ctx.unitValue=()=>v.hp*2/.45
  assert.equal(M.ehpInvestment(view,0,ctx),0)
})
test('watchfires add a future favorable strike, springs only recharge unfilled SP',()=>{
  const s=rich(city({frontier:'sanctums'})),map=M.mapOf(s)
  const guard=s.units.find(u=>u.type==='infantry'),enemy=s.units.find(u=>u.type==='falcon')
  Object.assign(guard,map.sanctums[1])
  Object.assign(enemy,{x:11,y:8})
  M.domainArrive(s,guard,[])
  assert.equal(value(s),0)
  assert.ok(M.act(s,{kind:'domain',index:1,branch:1,level:2}))
  const mid=value(s)
  assert.ok(mid>0)
  assert.equal(value(s,0,8,true),0)
  const defense=structuredClone(s)
  defense.domains[1]={side:0,level:3,branch:2}
  assert.ok(value(defense,0,8,true)>0)
  assert.ok(M.act(s,{kind:'domain',index:1,branch:1,level:3}))
  assert.ok(value(s)>mid)
  s.domains[1]=null
  const priest=s.units.find(u=>u.type==='priest')
  Object.assign(priest,map.sanctums[2])
  M.domainArrive(s,priest,[])
  assert.equal(value(s),0)
  priest.sp=0
  assert.ok(value(s)>0)
  assert.equal(value(s,0,8,true),value(s))
  s.round++
  assert.equal(value(s),0)
})
test('blocked orders wait for the next turn and hidden stores have no military premium',()=>{
  const s=rich(city({townLimits:{actions:1}}))
  order(s,'build','academy')
  const delayed=value(s)
  const other=rich(city())
  order(other,'build','academy')
  assert.ok(delayed>0&&delayed<value(other))
  const fog=city({fog:'all'})
  const i=M.mapOf(fog).economy.plots.findIndex(p=>p.type==='academy'&&p.home===1)
  const before=value(fog,1)
  fog.eco.sites[i]={side:1,type:'academy',branch:1,level:4}
  Object.assign(fog.eco.stocks[1],{metal:50,gem:50})
  assert.equal(value(fog,1),before)
})
test('all six factions and every legal workshop rank are finite without sampling live streams',()=>{
  for(let race=0;race<6;race++){
    const s=rich(city({race}))
    for(const obj of [s,s.eco])for(const k of ['seed','rng'])
      Object.defineProperty(obj,k,{get(){throw Error('live stream')}})
    for(const type of ['academy','forge','armory','sanctum','hall']){
      const i=M.economy.plotIndex(s,type)
      for(const branch of [1,2])for(let level=2;level<=M.buildingCap(s,type,0);level++){
        s.eco.sites[i]={side:0,type,branch,level}
        const n=value(s)
        assert.ok(Number.isFinite(n)&&n>=0&&n<50,type+'/'+level)
      }
      s.eco.sites[i]=null
    }
  }
})
