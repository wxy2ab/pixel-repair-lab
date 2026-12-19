import test from 'node:test'
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {digest,read} from '../scripts/mistvale-v13-auto-jobs.mjs'
import {packed} from '../scripts/mistvale-evolution-jobs.mjs'
import {open,play} from '../scripts/mistvale-v138-ffa.mjs'
import {runtime} from '../scripts/mistvale-evolution-runtime.mjs'
import {installKnownForts} from '../scripts/mistvale-evolution-known-forts.mjs'
import {traceHash} from '../scripts/mistvale-evolution-rescue.mjs'
import {rollout,terminal,validate} from '../scripts/mistvale-evolution-fork-play.mjs'
import {allowed,push} from '../scripts/mistvale-evolution-fork-push.mjs'
import {points,state} from '../scripts/mistvale-evolution-fork-points.mjs'
import {home,setup} from '../scripts/mistvale-evolution-fork-panel.mjs'

function formation(){
  const units=['leader','line','bow','mage'].map((type,id)=>({
    id,type,side:0,x:0,y:id-1,hp:15,mp:4
  }))
  const view={units,fog:true,gold:[14,0,0]}
  const moves=id=>[{x:8,y:0},{x:7,y:0},{x:6,y:0},{x:3,y:0},
    ...(id===1?[]:[{x:5,y:1},{x:3,y:id-1}])]
  const context={chief:units[0],threats:[],foes:[],ranked:[{goal:{x:10,y:0},near:10,guarded:0}]}
  const M={
    v4Visible:s=>s,v7Context:()=>context,mapOf:()=>({rules:{city:false}}),
    stats:u=>({mp:u.mp,reach:2,attacks:[{range:u.type==='line'?'melee':'ranged',
      reach:2,magic:u.type==='mage',damage:3,strikes:2}]}),
    moves:(_,id)=>moves(id),distance:(a,b)=>Math.abs(a.x-b.x)+Math.abs(a.y-b.y),
    formation:u=>u.type,terrainInfo:()=>({defense:0}),
    explored:(_,p)=>p.x!==8,wildAt:(_,p)=>p.x===7,defensePreview:(_s,_u,p)=>p.x===6
  }
  return {M,view,context}
}

test('Push orders respect exploration, progress, front position, spacing and role eligibility',()=>{
  const {M,view,context}=formation()
  const plan=push(M,view)
  assert.deepEqual(plan.orders.map(o=>o.role),['front','bow','magic'])
  assert.deepEqual(plan.orders.map(o=>o.action),[1,2,3].map(id=>({
    kind:'move',id,x:3,y:id-1,z:0
  })))
  assert.ok(plan.orders.every(o=>o.progress>0&&allowed(M,view,o.action)))
  const a=plan.orders[2].action
  assert.equal(allowed(M,view,{...a,z:1}),false)
  for(const patch of [{guard:true},{acted:true},{mp:0},{hp:0},{side:1}]){
    const copy=structuredClone(view)
    Object.assign(copy.units[3],patch)
    assert.equal(allowed(M,copy,a),false)
    assert.equal(push(M,copy),null)
  }
  const stale={...M,moves:()=>[]}
  assert.equal(allowed(stale,view,a),false)
  assert.equal(push(stale,view),null)
  context.threats.push({id:7})
  assert.equal(push(M,view),null)
  context.threats.length=0
  context.ranked.length=0
  assert.equal(push(M,view),null)
})

test('Point context counts living visible troops, nearby pressure and non-leader heroes',()=>{
  const {M,view}=formation()
  view.units[0].hero={}
  view.units[2].hero={}
  const enemy={type:'bow',side:1,x:1,y:0,hp:2}
  view.units.push({...enemy,x:15},{...enemy,guard:true},{...enemy,hp:0})
  assert.deepEqual(state(M,view),{sides:3,mode:'war',fog:true,gold:14,
    troops:4,heroes:1,visible:1,near:0,contact:'clear'})
  view.units.push(enemy)
  assert.equal(state(M,view).contact,'contact')
  view.units.push({...enemy,x:2})
  assert.equal(state(M,view).contact,'pressure')
})

// A real FFA map with a tiny fixed time limit. The controllers intentionally
// leave an invalid stale command in their queues after returning end.
function small(limit=2){
  const engine=runtime(),config={seed:11,sides:2,races:[0,3],size:2,fog:'off',limit}
  const game=open(config),seat=1
  const row={config,seat,rival:'v1312'},pool={champion:{test:true}}
  const original={kind:'end'},trace=[]
  let point,base
  try{
    const combat=game.s.rng>>>0,terrain=digest(engine.mapOf(game.view()).tiles)
    row.terrain=terrain
    const players=config.races.map(()=>()=>({next:()=>original}))
    const result=play(game,players,undefined,(v,k,a)=>{
      if(k===seat&&v.round===2){
        const u=v.units.find(t=>!t.side&&t.type!=='leader')
        const p=engine.moves(v,u.id,false).find(t=>engine.distance(t,u)===1)
        const move={kind:'move',id:u.id,x:p.x,y:p.y,z:p.z??0}
        point={offset:trace.length,round:v.round,original,context:{gold:v.gold[0]},
          options:{single:[move],interrupted:[move,{...move,x:999}],blocked:[{...move,x:999}]}}
      }
      trace.push([k,v.round,a])
    })
    base={terrain,combat,trace,hash:traceHash(trace),result,win:false}
  }finally{game.dispose()}
  const log=[]
  function driver(v,m){
    const mine=v.seat===seat
    assert.equal(v.config.seed,0)
    if(mine)assert.equal(m.weights,pool.champion)
    const count=m.memory.count=(m.memory.count??0)+1
    const actor=v.units.find(u=>u.id===point.options.single[0].id)
    log.push({seat:v.seat,count,round:v.round,x:actor.x,y:actor.y})
    let used=false
    return {next(){
      assert.ok(!used,'Stale queue reused')
      used=true
      return {kind:'end'}
    }}
  }
  const M=Object.assign(Object.create(engine),{v7Context:()=>({chief:null}),
    v1313Turn:driver,v1312Turn:driver})
  return {M,record:{proof:{row,pool},base},point,log,seat}
}

test('Point selection skips early turns and waits for the first eligible public position',()=>{
  const {record}=small(7)
  const {M,view,context}=formation()
  view.gold=[10,0]
  M.v4Visible=live=>({...view,round:live.round})
  M.v7Context=s=>({...context,threats:s.round===5?[{id:10}]:[]})
  const selected=points(M,record)
  assert.equal(selected.length,1)
  const [p]=selected
  assert.deepEqual([p.kind,p.round,p.offset],['advance',6,11])
  assert.deepEqual(p.original,{kind:'end'})
  assert.equal(p.options.trio.length,3)
  assert.deepEqual(p.options.duo,p.options.trio.slice(0,2))
  assert.deepEqual(points(M,small(4).record),[])
})

test('A blocked later order replans with the same seat memory and plays to a real terminal result',()=>{
  for(const arm of ['single','interrupted']){
    const {M,record,point,log,seat}=small()
    const game=rollout(M,record,point,arm)
    const summary=validate(record.base,seat,point,arm,game)
    assert.deepEqual(log.map(t=>[t.seat,t.round,t.count]),
      [[0,1,1],[1,1,1],[0,2,2],[1,2,2],[1,2,3]])
    assert.equal(summary.issued,1)
    assert.equal(summary.complete,arm==='single')
    assert.equal(summary.timeout,true)
    assert.equal(summary.actions,record.base.trace.length+1)
    assert.deepEqual(game.trace.slice(0,point.offset),record.base.trace.slice(0,point.offset))
    const move=point.options.single[0]
    assert.deepEqual([log.at(-1).x,log.at(-1).y],[move.x,move.y])
    assert.deepEqual(game.trace.at(-1),[seat,2,{kind:'end'}])
    assert.equal(terminal(record.base,seat).actions,4)
  }
})

test('Wrong original decisions, unreachable offsets, changed gold and blocked first orders cannot score',()=>{
  for(const patch of [{original:{kind:'move'}},{offset:99},{offset:2},{round:1},{context:{gold:-1}}]){
    const {M,record,point}=small()
    assert.throws(()=>rollout(M,record,{...point,...patch},'single'))
  }
  const {M,record,point}=small()
  assert.throws(()=>rollout(M,record,point,'blocked'))
})

test('Rehashing a shuffled prefix, changed intervention or wrong stream cannot pass validation',()=>{
  const {M,record,point,seat}=small()
  const game=rollout(M,record,point,'single')
  for(const corrupt of [
    g=>g.combat++,g=>g.terrain='elsewhere',g=>g.result.commands[0]++,
    g=>g.issued=0,g=>g.issued=2,g=>g.issued=.5,
    g=>g.trace[0][2]={kind:'move'},
    g=>g.trace.splice(0,2,g.trace[1],g.trace[0]),
    g=>g.trace.splice(point.offset,2,g.trace.at(-1),g.trace[point.offset]),
    g=>g.trace[point.offset][2].x++
  ]){
    const copy=structuredClone(game)
    corrupt(copy)
    copy.hash=traceHash(copy.trace)
    assert.throws(()=>validate(record.base,seat,point,'single',copy))
  }
  assert.throws(()=>terminal({...game,hash:'wrong'},seat))
})

test('Archived River decisions reproduce first points and the exact paired continuation links',t=>{
  const file=join(home,'7/block-0.json')
  if(!existsSync(file))return t.skip('First training block is still open')
  const book=read(file),env=setup('7')
  assert.equal(book.key,env.key)
  assert.equal(book.hash,digest(book.rows))
  const M=runtime(),uninstall=installKnownForts(M)
  t.after(uninstall)
  const examples=new Set(['advance','purchase'].map(kind=>
    book.rows.find(r=>r.cases.some(c=>c.point.kind===kind))).filter(Boolean))
  assert.ok(examples.size>0)
  for(const row of examples){
    const {i,seat}=row
    const task=env.db.tasks.find(t=>t.i===i&&t.seat===seat)
    assert.equal(task.players,row.players)
    const record=env.db.load(task),{base}=record
    const found=points(M,record)
    assert.deepEqual(found,row.cases.map(c=>c.point))
    assert.equal(new Set(found.map(p=>p.kind)).size,found.length)
    assert.deepEqual(terminal(base,seat),row.original)
    for(const {point,results} of row.cases){
      assert.ok(point.round>=5)
      assert.deepEqual(base.trace[point.offset],[seat,point.round,point.original])
      const traces={}
      for(const arm of Object.keys(point.options)){
        const input=digest([env.key,task,base.hash,point,arm])
        assert.equal(input,results[arm].input)
        const {data,link}=packed(join(env.dir,'games',input+'.json.gz'))
        assert.equal(link,digest([input,data]))
        assert.deepEqual({...validate(base,seat,point,arm,data),input,link},results[arm])
        traces[arm]=data.trace
      }
      if(point.kind==='advance'){
        assert.deepEqual(point.options.duo,point.options.trio.slice(0,2))
        assert.deepEqual(traces.duo.slice(0,point.offset+2),traces.trio.slice(0,point.offset+2))
      }else assert.equal(point.original.kind,'recruit')
    }
  }
})
