import assert from 'node:assert/strict'
import test from 'node:test'
import {join} from 'node:path'
import {setPriority,constants} from 'node:os'
setPriority(0,constants.priority.PRIORITY_BELOW_NORMAL)
const {root,read,first}=await import('../scripts/mistvale-evolution-inlet-shoal-board.mjs')
const {board,spatial}=await import('../scripts/mistvale-evolution-inlet-shoal-board-view.mjs')
const stream=await import('../scripts/mistvale-evolution-inlet-shoal-board-stream.mjs')
const {grid,get,digest,paired}=await import('../scripts/mistvale-evolution-inlet-purse-data.mjs')
const {artifact}=await import('../scripts/mistvale-evolution-inlet-grid-snap.mjs')
const {native}=await import('../scripts/mistvale-evolution-toll-eval-control.mjs')
const {installKnownForts}=await import('../scripts/mistvale-evolution-known-forts.mjs')
const {protectedView}=await import('../scripts/mistvale-evolution-inlet-sight.mjs')
const {open}=await import('../scripts/mistvale-v138-ffa.mjs')
const eq=assert.deepEqual

test('unknown home proxies cannot imply observed enemies or route bonuses',()=>{
  const unit=(k,leader,front,reach,heal)=>[k,leader,27,28,6,reach,front,0,heal,16,3,1,5,-3,0,0]
  const own={home:0,units:[unit(0,1,0,2,0),unit(1,0,1,1,0),unit(2,0,0,3,4)]}
  const b={w:7,h:7,ground:'?'.repeat(49),round:1,wind:0,leaders:1,rich:2,points:3,groups:[own,{home:48,units:[]}]}
  const x=spatial(b)
  eq([x.noticed,x.enemy_n,x.knownSides,x.threatDamage,x.unknown,x.villageEarly],[0,0,0,0,49,0])
  eq([x.army_restored,x.army_shielded,x.army_bonus,x.army_penalty],[1,2,15,-9])
  const y=spatial({...b,ground:'...v'+'?'.repeat(45),groups:[own,{home:48,units:[unit(6,0,0,3,0)]}]})
  eq([y.noticed,y.enemy_n,y.threatReach,y.threatDamage,y.villageEarly],[1,1,3,16,1])
  assert.throws(()=>board({}, {round:2,side:0}),/first activation/)
})

test('all 2916 rows match earlier R1 public snapshots where available, with the same order prefixes',()=>{
  const seal=get(root,'summary'),schema=get(root,'features')
  eq([seal.plan,seal.features,seal.seats,seal.missing,schema.length],[digest(get(root,'plan')),digest(schema),2916,0,188])
  assert.ok(!schema.some(k=>/seed|winner|rng|offset|seat|id$|hash|turns|label/i.test(k)))
  let checked=0
  for(let i=184;i<=210;i++){
    const rows=read(i),meta=get(root,'page-'+i),p=get(paired,'batch-'+i)
    eq([digest(meta),rows.length],[seal.pages[i-184].key,108])
    const positions=get(join(paired,String(i),p.key),'positions')
    const receipt=get(join(paired,String(i),p.key),'summary')
    eq([digest(receipt),digest(positions)],[p.chain,receipt.positions])
    for(const [j,t] of positions.entries()){
      const stored=t.windows.invest??t.windows.march
      const r=rows[j],ref=meta.refs[j]
      eq([r.i,r.seat],[t.i,t.seat])
      if(!stored)continue
      const x=r.x,v=stored.x
      eq([ref.offset,ref.prefix],[stored.offset,stored.prefix])
      eq([x.players,x.shop_gold,x.shop_stock_wood,x.shop_stock_crystal,x.shop_income,
        x.shop_limit_actions,x.army_n,x.army_lordHp,x.shop_slots],
        [v.players,v.gold,v.stock_wood,v.stock_crystal,v.income,v.actions,v.team+1,v.hp,v.free])
      checked++
    }
  }
  assert.ok(checked>=27*72)
  assert.throws(()=>read(211))
})

test('a real prefix needs no later command or private opponent funds or RNG',()=>{
  const key=get(grid,'batch-184').grid,dir=join(grid,'184',key),plan=get(dir,'plan')
  const m=plan.maps.find(t=>t.config.fog==='all')
  const j=plan.tasks.findIndex(t=>t.i===m.i)
  const ref=artifact({dir,grid:key,plan},j,'base'),data=ref.one.data
  const M=native(),undo=installKnownForts(M),mask=protectedView(M),game=open(m.config)
  try{
    const rows=read(184).filter(t=>t.i===m.i)
    const partial=first(M,mask,m,{combat:data.combat,repairs:[],trace:data.trace.slice(0,1)})
    eq(partial.size,1)
    eq(first(M,mask,m,{combat:data.combat,repairs:[],trace:[]}).size,0)
    const seat=data.trace[0][0],expected=rows.find(t=>t.seat===seat).x
    eq(partial.get(seat).x,expected)
    const v=game.view()
    v.config.seed=0
    v.gold=[v.gold[0],...v.gold.slice(1).map(()=>999999)]
    // The engine uses physical seat and seed to locate the current map.
    // Vary only private fields that do not select a different board.
    v.rng=99999999
    const sample=mask.wrap(live=>({next:()=>board(M,live)}))
    const before=digest(v)
    eq(sample(v).next(v),expected)
    eq(digest(v),before)
  }finally{game.dispose();mask.close();undo()}
})

test('a sealed stream page uses the same field order, complete seats and upstream ticket order',()=>{
  const s=stream.status()
  assert.ok(s.done>=1&&s.done<=s.upstream&&s.done<=30)
  const rows=stream.read(1)
  eq([rows.length,new Set(rows.map(t=>t.i)).size],[108,36])
  eq(get(stream.root,'features'),get(root,'features'))
  for(const t of rows)if(t.x)eq(Object.keys(t.x),get(root,'features'))
  assert.throws(()=>stream.read(0))
  assert.throws(()=>stream.read(31))
  if(s.upstream<30)assert.throws(()=>stream.read(s.upstream+1),/sealed/)
})
