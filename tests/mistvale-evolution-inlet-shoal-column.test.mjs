import assert from 'node:assert/strict'
import test from 'node:test'
import {setPriority,constants} from 'node:os'
setPriority(0,constants.priority.PRIORITY_BELOW_NORMAL)
const {plan,observe,controller}=await import('../scripts/mistvale-evolution-inlet-shoal-column-policy.mjs')
const {schedule,totals,root,run}=await import('../scripts/mistvale-evolution-inlet-shoal-column.mjs')
const {get,digest}=await import('../scripts/mistvale-evolution-inlet-purse-data.mjs')
const eq=assert.deepEqual

const known={round:7,stock:1,bag:1,points:3,danger:0,hp:.9,visible:false,
  crew:5,ranged:3,close:1,reach:3,follow:2,fighters:3,guards:1,chiefCan:false,
  chiefNext:true,available:80,targetHP:null}

test('permission to leave requires a healthy, supported, supplied leader and a reachable objective',()=>{
  const yes=plan(known,'column')
  assert.ok(yes.depart&&yes.admit&&yes.boost&&!yes.finish)
  for(const patch of [{danger:1},{hp:.7},{guards:0},{stock:0},{chiefNext:false},{ranged:1}]){
    assert.ok(!plan({...known,...patch},'column').depart)
  }
  assert.ok(!plan(known,'screen').depart)
  assert.ok(plan({...known,ranged:2},'column').admit)
  assert.ok(!plan({...known,ranged:2},'screen').admit)
  assert.ok(!plan({...known,points:2},'column').boost)
  assert.ok(!plan({...known,round:13},'column').admit)
  assert.throws(()=>controller('guess'),/Unknown/)
})

test('a projected home is not a visible target, and trades do not constitute a stocked refill',()=>{
  const lord={id:1,hp:40,mp:5,x:0},ally={id:2,hp:22,mp:6,x:7}
  const field={gold:[20,10],commands:[{used:false,points:3}],bag:{},round:7}
  for(const key of ['rng','seed','winner','events','result'])Object.defineProperty(field,key,{get:()=>assert.fail(key)})
  const b={s:field,lord,friends:[ally],foes:[]}
  const P={townLimits:()=>({actions:1}),mapOf:()=>({spawns:[{side:1,type:'leader',x:19}]}),
    stats:()=>({hp:40,reach:2,mp:6,attacks:[{damage:7,strikes:3}]}),
    distance:(a,b)=>Math.abs(a.x-b.x),v11Orders:{craft:()=>({op:'buy'})}}
  const prior=observe(P,b)
  eq([prior.x.stock,prior.x.visible,prior.x.targetHP,prior.x.reach],[0,false,null,0])
  P.v11Orders.craft=()=>({op:'craft'})
  const ready=observe(P,b)
  eq([ready.x.stock,ready.x.visible,ready.x.reach],[1,false,1])
  const seen=observe(P,{...b,foes:[{u:{type:'leader',hp:22,x:10},r:{mp:6,reach:2}}]})
  eq([seen.x.targetHP,seen.x.close,seen.x.visible],[22,1,true])
  assert.equal(plan({...known,stock:0,visible:false},'screen').admit,false)
  assert.equal(plan({...known,stock:0,visible:true,targetHP:50},'screen').admit,true)
})

test('saved seats, lost seats and strictly improved retained wins use distinct counters',()=>{
  const y=(hash,win,timeout=false,rounds=8,losses=3)=>({hash,win,timeout,rounds,losses})
  const result=(y,orders=1)=>({y,steps:{},orders,admit:orders})
  const a=y('a',true),b=y('b',false),c=y('c',true,false,7)
  const rows=[
    {base:a,column:result(c),screen:result(a,0)},
    {base:b,column:result(y('d',true)),screen:result(b,0)},
    {base:a,column:result(y('e',false,true)),screen:result(a,0)}
  ]
  const {seats,base,column,screen,different,rescuedEither}=totals(rows)
  eq([seats,base,column.wins,column.timeouts,column.saved,column.lost,column.improved],[3,2,2,1,1,1,1])
  eq([screen.wins,screen.issued,screen.changed,different,rescuedEither],[2,0,0,3,1])
})

test('sealed transfer covers exactly the first twelve maps and every seat including no intervention',()=>{
  const {jobs,plan}=schedule()
  eq(digest(plan),'f85e0a6aee16fd9d6eeea28b4040b0860f90b223218c48303975a0738d601425')
  eq(plan,get(root,'plan'))
  eq(jobs.map(t=>t.map.i),[7236,7242,7254,7257,7275,7278,7284,7296,7311,7320,7335,7341])
  const {rows,result}=run('--read')
  eq(result.totals.seats,24)
  eq(rows.map(r=>[r.i,r.seat]),jobs.flatMap(t=>t.map.seats.map(s=>[t.map.i,s])))
  for(const row of rows)for(const arm of ['screen','column']){
    const r=row[arm]
    if(!r.orders)eq(r.y,row.base)
    if(r.diff&&r.y.win)assert.ok(r.confirmed)
    if(arm==='screen')assert.ok(!r.steps.depart)
  }
})
