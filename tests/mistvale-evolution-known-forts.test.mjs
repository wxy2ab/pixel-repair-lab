import test from 'node:test'
import assert from 'node:assert/strict'
import {runInNewContext} from 'node:vm'
import {M} from '../scripts/mistvale-v13-auto-search.mjs'
import {open} from '../scripts/mistvale-v138-ffa.mjs'
import {sortie} from '../scripts/mistvale-evolution-sortie.mjs'
import {installKnownForts} from '../scripts/mistvale-evolution-known-forts.mjs'

const key='0:25,13'
function position(t){
  const g=open({seed:135,size:3,races:[0,1],fog:'all'})
  t.after(()=>g.dispose())
  const {s}=g,map=M.mapOf(s)
  // A four-step march to an enemy village. Its ownership already stops
  // transit, so adding a fort cannot change the legal route overlay.
  s.units=s.units.filter(u=>!u.side||u.type==='leader')
  const foe=s.units.find(u=>u.side),u=s.units.find(u=>!u.side&&u.type==='archer')
  Object.assign(u,{hp:7,mp:4,x:25,y:9})
  Object.assign(foe,{x:25,y:16})
  s.commands[0].used=true
  const academy=map.economy.plots.findIndex(p=>p.home===0&&p.type==='academy')
  s.eco.sites[academy]={side:0,type:'academy',level:1,branch:0}
  const i=13*map.w+25
  s.fog=['0'.repeat(i)+'1'+'0'.repeat(map.w*map.h-i-1)]
  s.villages['25,13']=1
  const move={kind:'move',id:u.id,x:25,y:13,z:0}
  assert.equal(M.explored(s,move),false)
  const routes=v=>[false,true].flatMap(avoid=>[false,true].map(short=>M.moves(v,u.id,avoid,short)))
  const reaches=v=>M.moves(v,u.id,true).some(p=>!M.distance(p,move))
  return {g,s,u,foe,move,routes,reaches}
}

test('an unseen lethal fort changes neither observations nor rally, but still resolves on the board',t=>{
  const {g,s,u,move,routes,reaches}=position(t)
  t.after(installKnownForts(M))
  const reference=g.view(),paths=routes(reference)
  const rally=v=>sortie({mode:'rally',left:2})(v)
  assert.deepEqual(rally(reference),move)
  s.eco.forts[key]={side:1,level:1}
  const v=g.view()
  assert.deepEqual(v,reference)
  for(const view of [v,s,M.v4Visible(s),M.strategyView(s),M.strategyFork(s,123)]){
    if(view!==s)assert.equal(view.eco.forts[key],undefined)
    assert.deepEqual(routes(view),paths)
    assert.equal(reaches(view),true)
    assert.deepEqual(rally(view),move)
  }
  assert.equal(M.defensePreview(s,u,move).failed,true)
  const events=g.act(move)
  assert.deepEqual(events.map(e=>e.kind),['move','defense','death'])
  assert.equal(events[1].damage,7)
  assert.equal(s.units.some(a=>a.id===u.id),false)
  assert.equal(s.villages['25,13'],1)
  assert.equal(s.eco.forts[key].side,1)
})

test('own and explored forts remain known and only a lethal landing is filtered',t=>{
  const {g,s,u,reaches,move}=position(t)
  t.after(installKnownForts(M))
  const fort=s.eco.forts[key]={side:0,level:1}
  assert.deepEqual(g.view().eco.forts[key],fort)
  assert.ok(reaches(g.view()))
  fort.side=1
  s.fog[0]=s.fog[0].replace('1','0')
  const v=g.view()
  assert.deepEqual(v.eco.forts[key],fort)
  assert.ok(M.moves(v,u.id,false).some(p=>!M.distance(p,move)))
  assert.equal(reaches(v),false)
  u.hp=30
  assert.ok(reaches(g.view()))
})

test('the arena still prevents landing on an unseen occupant',t=>{
  const {g,s,foe,u,move,reaches}=position(t)
  t.after(installKnownForts(M))
  s.eco.forts[key]={side:1,level:1}
  Object.assign(foe,{x:move.x,y:move.y})
  const v=g.view()
  assert.ok(!v.units.some(a=>a.id===foe.id))
  assert.ok(!M.moves(v,u.id,false).some(p=>!M.distance(p,move)))
  assert.equal(reaches(v),false)
})

test('fog without forts and forts without fog preserve all routes, ordering and AI commands',t=>{
  const {g,s,routes}=position(t)
  const names=['v4Visible','strategyView','strategyFork','moves','act','defensePreview']
  const original=names.map(name=>M[name])
  function snapshot(){
    const v=g.view()
    return {v,paths:routes(v),rally:sortie({mode:'rally',left:2})(v)}
  }
  for(const fog of [true,false]){
    if(!fog){
      delete s.fog
      s.eco.forts[key]={side:1,level:1}
    }
    const reference=snapshot(),uninstall=installKnownForts(M)
    try{
      assert.equal(M.act,original[4])
      assert.equal(M.defensePreview,original[5])
      assert.deepEqual(snapshot(),reference)
    }finally{uninstall()}
    uninstall()
    assert.deepEqual(names.map(name=>M[name]),original)
    assert.deepEqual(snapshot(),reference)
  }
})

test('standalone installer respects layers, does not read random streams and does not bind fork routes',()=>{
  const engine=Object.create({
    explored:(s,p)=>s.fog[p.z][p.x]==='0',
    strategyView:s=>s,v4Visible:s=>s,strategyFork:s=>s,
    moves:(s,id,avoid,short)=>[{x:1,y:0,z:1,short,blocked:!!s.eco.forts['1:1,0']}],
    defensePreview(){throw Error('previewed an unknown site')}
  })
  const forts={'0:1,0':{side:2},'1:1,0':{side:1},'1:0,0':{side:0}}
  const s={fog:['00','11'],units:[{id:3}],eco:{forts,get rng(){throw Error('cache RNG')}},
    get rng(){throw Error('combat RNG')}}
  const uninstall=runInNewContext('('+installKnownForts.toString()+')(engine)',{engine})
  try{
    for(const name of ['strategyView','v4Visible','strategyFork']){
      const view=engine[name](s)
      assert.deepEqual(Object.keys(view.eco.forts),['0:1,0','1:0,0'])
      assert.equal(view.eco.forts['0:1,0'].side,2)
      assert.equal(view.eco.forts['1:0,0'].side,0)
      assert.deepEqual(engine.moves(view,3,true,true),
        [{x:1,y:0,z:1,short:true,blocked:name!=='strategyFork'}])
    }
    assert.equal(s.eco.forts['1:1,0'].side,1)
  }finally{uninstall()}
  assert.deepEqual(Object.keys(engine),[])
})
