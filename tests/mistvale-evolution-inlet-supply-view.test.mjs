import test from 'node:test'
import assert from 'node:assert/strict'
import {open} from '../scripts/mistvale-v138-ffa.mjs'
import {native} from '../scripts/mistvale-evolution-toll-eval-control.mjs'
import {installKnownForts} from '../scripts/mistvale-evolution-known-forts.mjs'
import {protectedView} from '../scripts/mistvale-evolution-inlet-sight.mjs'
import {stages} from '../scripts/mistvale-evolution-inlet-polish.mjs'
import {artifact} from '../scripts/mistvale-evolution-inlet-grid-snap.mjs'
import {digest} from '../scripts/mistvale-evolution-inlet-purse-data.mjs'
import {project,preview,routes} from '../scripts/mistvale-evolution-inlet-supply-view.mjs'

function market(op,rejected=false){
  const v={round:5,side:0,phase:'playing',units:[{type:'leader',side:0,hp:20,x:0,y:0}],
    gold:[30,0],config:{seed:123},stock:{wood:4,metal:0,gem:0,stone:0,crystal:0},used:0}
  const M={
    strategyFork:v=>structuredClone(v),townCounts:s=>({actions:s.used}),townLimits:()=>({actions:1}),
    v4Visible:s=>s,formation:()=>'',stats:()=>({reach:2,mp:4,attacks:[{strikes:2,damage:4}]}),
    // Changing the price on the second quote must not make inventory gains look like income.
    economy:{prices:s=>({sell:s.used?9:2,buy:5}),has:()=>false},
    ecoStock:s=>s.stock,recruitCells:()=>[{x:1,y:0}],
    v11Orders:{build:s=>s.used?undefined:{kind:'economy',op,type:'wood',amount:2}},
    ecoAct(s,a){
      if(rejected)return false
      s.used++
      s.stock.wood+=a.op==='buy'?a.amount:-a.amount
      s.gold[0]+=a.amount*(a.op==='buy'?-5:2)
      return true
    }
  }
  return {M,v}
}

test('purchases price the spread once, sales release cash and unsold stocks stay separate',()=>{
  for(const [op,expected] of [['buy',[20,10,6,32]],['sell',[34,-4,0,38]]]){
    const {M,v}=market(op),before=structuredClone(v)
    const {orders,metrics:m}=project(M,v,'guild')
    assert.deepEqual([m.cash,m.paid,m.cost,m.liquid],expected)
    assert.deepEqual([orders.length,m.traded,m.used,m.left,m.failed],[1,1,1,0,0])
    assert.deepEqual(v,before)
  }
})
test('a refused command never becomes a purchase and the draft is only for the acting seat at round five',()=>{
  const {M,v}=market('buy',true)
  const {orders,metrics:m}=project(M,v,'guild')
  assert.deepEqual(orders,[])
  assert.deepEqual([m.cash,m.paid,m.cost,m.liquid,m.traded,m.used,m.left,m.failed],[30,0,0,38,0,0,1,1])
  for(const [p,k] of [[v,'base'],[{...v,side:1},'guild'],[{...v,round:4},'line'],[{...v,round:6},'guild']])
    assert.throws(()=>project(M,p,k),/Invalid procurement window/)
})

test('a rampart move can fund a hall from the visible cache on that tile only, without changing the board',()=>{
  const {M,v}=market('buy')
  v.fog=true
  v.units.push({id:7,side:0,type:'archer',hp:20,x:1,y:0,mp:3})
  const gem={x:2,y:0,type:'gem',amount:2},other={x:3,y:0,type:'wood',amount:50}
  v.eco={caches:[other,gem]}
  const tiles=['k','c','.']
  Object.defineProperty(tiles,3,{get(){assert.fail('Read unknown terrain')}})
  const map=Object.freeze({w:4,h:1,tiles:Object.freeze([Object.freeze(tiles)])})
  const forks=[]
  Object.assign(M,{
    strategyFork(v){const s=structuredClone(v);forks.push(s);return s},
    distance:(p,q)=>Math.abs(p.x-q.x),v7Context:()=>({ranked:[]}),
    mapOf:()=>map,explored:(s,p)=>p.x<=2,moves:()=>[{x:2,y:0,cost:1,path:[{x:2,y:0}]}],
    evasion:()=>0,recruitCells:s=>s.units[1].x!==1&&!s.used?[{x:1,y:0}]:[],
    v11Orders:{
      move:(u,p)=>({kind:'move',id:u.id,x:p.x,y:p.y}),
      build:s=>s.stock.gem>=2?{kind:'economy',op:'build',type:'hall'}:undefined
    },
    ecoAct(s){
      assert.equal(s.stock.gem,2)
      assert.deepEqual(s.eco.caches,[other])
      s.stock.gem-=2
      s.gold[0]-=7
      s.used++
      return true
    }
  })
  M.economy.has=s=>s.used>0
  const before=structuredClone(v),{metrics:m,orders}=project(M,v,'guild')
  assert.deepEqual(orders,[{kind:'move',id:7,x:2,y:0},{kind:'economy',op:'build',type:'hall'}])
  assert.deepEqual([m.failed,m.clear,m.cash,m.paid,m.cost,m.liquid,m.used,m.hall],[0,1,23,7,7,31,1,1])
  assert.deepEqual(forks[0].eco.caches,[other])
  assert.deepEqual(v,before)
  M.explored=(s,p)=>p.x<2
  const hidden=project(M,v,'guild')
  assert.deepEqual(hidden.orders,[])
  assert.deepEqual([hidden.metrics.cash,hidden.metrics.cost,hidden.metrics.liquid],[30,0,38])
  assert.deepEqual(forks[1].eco.caches,[other,gem])
  assert.deepEqual(v,before)
})

function guardedForecast(M,mask,v){
  const {tiles}=M.mapOf(v),hidden=[]
  for(const [y,row] of tiles.entries())for(let x=0;x<row.length;x++)
    if(row[x]!=='.'&&!M.explored(v,{x,y,z:0}))hidden.push({x,y})
  assert.ok(v.fog&&hidden.length>0)
  const forks=[],proxy=Object.create(M)
  proxy.strategyFork=(input,seed)=>{
    assert.equal(input,v)
    assert.equal(seed,0)
    const s=M.strategyFork(input,seed)
    assert.notEqual(s.config,v.config)
    assert.notEqual(s.units,v.units)
    assert.notEqual(s.eco,v.eco)
    assert.ok(!forks.includes(s))
    forks.push(s)
    const board=M.mapOf(s)
    assert.ok(hidden.every(({x,y})=>board.tiles[y][x]==='.'))
    return s
  }
  const original=digest(v),terrain=digest(tiles)
  const blocked=[[v,'rng'],[v.eco,'rng'],[v,'seed']].map(([o,k])=>{
    const prop=Object.getOwnPropertyDescriptor(o,k)
    Object.defineProperty(o,k,{enumerable:true,configurable:true,get(){assert.fail('Read private '+k)}})
    return ()=>{if(prop)Object.defineProperty(o,k,prop);else delete o[k]}
  })
  let result
  try{
    result=mask.wrap(live=>({next:()=>preview(proxy,live)}))(v).next(v)
  }finally{for(const restore of blocked)restore()}
  assert.equal(digest(v),original)
  assert.equal(forks.length,2)
  assert.deepEqual(result,mask.wrap(live=>({next:()=>preview(M,live)}))(v).next(v))
  assert.equal(digest(M.mapOf(v).tiles),terrain)
  assert.equal(digest(v),original)
  return result
}

const goods=['wood','stone','gem','metal','crystal']
function compare(M,mask,stage,i,seat){
  const map=stage.plan.maps.find(t=>t.i===i),j=stage.rows.findIndex(t=>t.i===i&&t.seat===seat)
  const base=artifact(stage,j,'base').one.data,cut=base.trace.findIndex(([k,r])=>k===seat&&r===5)
  assert.ok(cut>0)
  const g=open(map.config)
  try{
    assert.deepEqual([g.s.rng>>>0,digest(M.mapOf(g.view()).tiles)],[base.combat,map.terrain])
    const prefix=base.trace.slice(0,cut)
    for(const [,,a] of prefix)assert.ok(g.act(a))
    const saved=g.snapshot(),v=g.view()
    v.config.seed=0
    const forecast=guardedForecast(M,mask,v)
    assert.equal(digest(g.snapshot()),digest(saved))
    const assets=s=>goods.reduce((n,k)=>n+M.economy.prices(v,k).sell*M.ecoStock(s,0)[k],s.gold[0])
    const own=s=>s.units.filter(t=>!t.side&&!t.guard&&!t.transport&&!t.z&&t.hp>0)
    for(const k of routes){
      g.restore(saved)
      const one=artifact(stage,j,k).one,orders=one.orders[seat].filter(t=>t.round===5)
      assert.deepEqual(one.data.trace.slice(0,cut),prefix)
      assert.ok(orders.length>0)
      const {metrics:m,orders:plan}=forecast[k]
      assert.deepEqual(structuredClone(plan),orders.map(t=>t.action))
      for(const [j,{action,offset}] of orders.entries()){
        assert.equal(offset,cut+j)
        assert.deepEqual(one.data.trace[offset],[seat,5,action])
        assert.ok(g.act(action))
      }
      const end=g.view(),label=[i,seat,k].join('/')
      assert.deepEqual([m.failed,m.cash,m.paid,m.cost,m.liquid],
        [0,end.gold[0],v.gold[0]-end.gold[0],assets(v)-assets(end),assets(end)],label)
      assert.deepEqual([m.used,m.left,m.traded,m.clear,m.heroes,m.bodies],
        [M.townCounts(end).actions-M.townCounts(v).actions,M.townLimits(end).actions-M.townCounts(end).actions,
          plan.filter(t=>['buy','sell'].includes(t.op)).length,plan.filter(t=>t.kind==='move').length,
          plan.filter(t=>t.kind==='hireHero').length,own(end).length-own(v).length],label)
    }
  }finally{g.dispose()}
}

test('three SEARCH boards replay both purchase prefixes under fog without touching private state or RNG',()=>{
  const M=native(),undo=installKnownForts(M),mask=protectedView(M)
  try{
    const [a,b]=stages(184,185)
    assert.deepEqual([a.plan.config.split,b.plan.config.split],['search','search'])
    compare(M,mask,a,6625,0) // hall + hero
    compare(M,mask,a,6626,1) // move off a recruit cell before spending
    compare(M,mask,b,6670,0) // both trade directions and multiple recruits
  }finally{mask.close();undo()}
})
