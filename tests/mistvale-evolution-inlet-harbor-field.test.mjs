import assert from 'node:assert/strict'
import test from 'node:test'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {constants,setPriority} from 'node:os'
setPriority(0,constants.priority.PRIORITY_BELOW_NORMAL)
const {read,root,first,status}=await import('../scripts/mistvale-evolution-inlet-harbor-field.mjs')
const {matrix}=await import('../scripts/mistvale-evolution-inlet-harbor-matrix.mjs')
const {get,grid,digest}=await import('../scripts/mistvale-evolution-inlet-purse-data.mjs')
const {artifact}=await import('../scripts/mistvale-evolution-inlet-grid-snap.mjs')
const initial=await import('../scripts/mistvale-evolution-inlet-shoal-board.mjs')
const stream=await import('../scripts/mistvale-evolution-inlet-shoal-board-stream.mjs')
const {native}=await import('../scripts/mistvale-evolution-toll-eval-control.mjs')
const {open}=await import('../scripts/mistvale-v138-ffa.mjs')
const {protectedView}=await import('../scripts/mistvale-evolution-inlet-sight.mjs')
const {installKnownForts}=await import('../scripts/mistvale-evolution-known-forts.mjs')
const eq=assert.deepEqual
const key=get(grid,'batch-184').grid,dir=join(grid,'184',key),plan=get(dir,'plan')
eq([digest(plan),plan.config.split],[key,'search'])
const map=plan.maps.find(m=>m.config.fog==='all'&&m.players>=3)
const j=plan.tasks.findIndex(t=>t.i===map.i),ref=artifact({plan,dir,grid:key},j,'base')
const data=ref.one.data,refs=get(initial.root,'page-184').refs.filter(t=>t.i===map.i)
const ready=p=>existsSync(join(root,'page-'+p+'.json'))

test('R1 capture stops before the requested actor, ignores the combat outcome and uses physical seat offsets',()=>{
  const M=native(),undo=installKnownForts(M),mask=protectedView(M)
  try{
    const partial=trace=>first(M,mask,map,{combat:data.combat,repairs:[],trace})
    eq(partial([]).size,0)
    const complete=partial(data.trace)
    eq([...complete.keys()],map.seats)
    for(const {seat,link,offset,prefix} of refs){
      eq(link,ref.link)
      const {x,...identity}=complete.get(seat)
      eq(identity,{offset,prefix})
      // The multi-seat replay advances early actors to reach the next
      // one. Change their first order to a legal end and drop all later
      // orders. For the last actor no command may be executed at all.
      const kind=seat===map.seats.at(-1)?'never-execute':'end'
      const trace=data.trace.slice(0,offset).concat([[seat,1,{kind}]])
      eq(partial(data.trace.slice(0,offset)).has(seat),false)
      eq(partial(trace).get(seat),{x,offset,prefix})
      eq([x.round,x.players,Object.keys(x).length],[1,map.players,249])
      if(ready(184))eq(read(184).find(t=>t.i===map.i&&t.seat===seat).x,x)
    }
    assert.throws(()=>partial([[1,1,{kind:'end'}]]))
    assert.throws(()=>first(M,mask,map,{...data,repairs:[{}]}))
    assert.throws(()=>first(M,mask,map,{...data,combat:data.combat+1}))
  }finally{mask.close();undo()}
})

test('A fogged opening can use public home distances without seeing hidden armies, funds or random state',()=>{
  const M=native(),undo=installKnownForts(M),mask=protectedView(M),g=open(map.config)
  try{
    const expected=first(M,mask,map,data).get(0).x
    const v=g.view()
    v.config.seed=0
    v.rng=34567
    v.gold=[v.gold[0],...v.gold.slice(1).map(()=>999999)]
    const hash=digest(v)
    const x=mask.wrap(s=>({next:()=>matrix(M,s)}))(v).next(v)
    eq(x,expected)
    eq(digest(v),hash)
    eq([x.foe_units,x.knownSides,x.pairs],[0,0,0])
    assert.ok(x.homeGap<100)
  }finally{g.dispose();mask.close();undo()}
})

test('Only sealed SEARCH pages are readable, in prior snapshot order with no duplicated seat',()=>{
  for(const n of [0,31,183,211,'184',1.5])assert.throws(()=>read(n))
  const s=status()
  if(s.stream<30){
    const next=s.stream+1
    try{read(next);assert.ok(ready(next))}catch(e){
      if(ready(next))assert.equal(read(next).length,108)
      else assert.match(e.message,/Missing sealed|ENOENT/)
    }
  }
  if(!s.static)return
  const schema=get(root,'features')
  eq(schema.length,249)
  eq(schema.filter(k=>k.startsWith('duel_')).length,81)
  assert.ok(!schema.some(k=>/seed|winner|rng|offset|seat|hash|label|actionCount/i.test(k)))
  const seen=new Set()
  let prev=digest(get(root,'plan'))
  const pages=[...Array.from({length:s.static},(_,j)=>184+j),...Array.from({length:s.stream},(_,j)=>j+1)]
  for(const p of pages){
    const rows=read(p),meta=get(root,'page-'+p),board=p>=184?initial:stream
    const before=get(board.root,'page-'+p)
    eq([meta.chain,meta.source,meta.refs],[prev,digest(before),before.refs])
    eq(rows.map(t=>[t.i,t.seat]),board.read(p).map(t=>[t.i,t.seat]))
    for(const {i,seat,x} of rows){
      const id=i+'/'+seat
      assert.ok(!seen.has(id))
      seen.add(id)
      if(x!==null){
        eq(Object.keys(x),schema)
        assert.ok(Object.values(x).every(Number.isFinite))
      }
    }
    prev=digest(meta)
  }
  if(s.static===27&&existsSync(join(root,'static.json')))eq(get(root,'static').seats,2916)
  if(s.complete)eq([get(root,'summary').chain,seen.size],[prev,6156])
})
