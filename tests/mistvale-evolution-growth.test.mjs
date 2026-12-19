import test from 'node:test'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {growthDeltas,summarizeGrowth,verifiedGrowth,auditGrowth} from '../scripts/mistvale-evolution-growth.mjs'

const entry=(round,kind,id=7,seat=1)=>[seat,round,{kind,id}]
const end=round=>entry(round,'end')
const idle=()=>Array.from({length:9},(_,i)=>end(3+i))
function fixture(seed=1){
  const root={hash:'root',win:false,turns:11}
  const suffix=[entry(3,'attack'),entry(3,'promote'),entry(3,'attack'),end(3),
    entry(4,'attack'),entry(4,'attack'),entry(4,'attack',8),entry(4,'promote',8),
    entry(4,'skill',8),entry(4,'promote',5,0),entry(4,'attack',5,0),end(4),
    entry(5,'attack'),end(5),...idle().slice(3,8),entry(11,'attack',8),end(11)]
  return {i:seed-1,config:{seed,sides:2},seat:1,root,
    trace:[end(1),end(2),entry(3,'promote',9),entry(3,'attack',9),...idle()],
    trials:[{at:3,kind:'strategy',parent:-1,round:3,choice:1,offset:4,baseline:root,
      after:{win:true,turns:11},suffix}]}
}

test('Growth counts subsequent attacks and distinct turns only inside the edited suffix',()=>{
  const row=fixture(),before=structuredClone(row)
  const [branch]=growthDeltas(row)
  assert.deepEqual(branch,{arm:'main',trial:0,kind:'strategy',at:3,choice:1,round:3,
    available:9,label:{swing:1,delta:{promotedAttackers:1,repeatTurns:2,promotions:2}}})
  // Unit 8 attacked before promotion. Its next normal attack falls just
  // outside the eight-turn window. The skill and opponent never count.
  assert.deepEqual(growthDeltas(row,9)[0].label.delta,
    {promotedAttackers:2,repeatTurns:3,promotions:2})
  assert.deepEqual(row,before)
})

test('Both roots are retained, nested branches excluded and outcome signs preserved',()=>{
  const row=fixture(),[trial]=row.trials
  row.trace=row.trace.slice(0,4).concat(trial.suffix)
  row.root.win=true
  row.trials=[{...trial,suffix:idle(),after:{win:false,turns:11}},{...trial,parent:0}]
  row.probe=structuredClone(row)
  const records=growthDeltas(row)
  assert.deepEqual(records.map(r=>r.arm),['main','probe'])
  assert.deepEqual(records[0].label,{swing:-1,delta:{promotedAttackers:-1,repeatTurns:-2,promotions:-2}})
  const report=summarizeGrowth([row])
  assert.equal(report.directBranches,2)
  assert.equal(report.eligible,1)
  assert.equal(report.lost,1)
  assert.deepEqual(report.signals.promotedAttackers,{aligned:1,opposed:0,tied:0})
})

test('Map selection precedes outcome, eligibility and effect checks',()=>{
  const a=fixture(),b=fixture(2),c=fixture(3),d=fixture(4),e=fixture(5)
  a.probe=structuredClone(a)
  a.trials[0].after.turns=9 // Seven turns. Do not substitute the longer probe.
  b.probe=structuredClone(b)
  b.probe.trials[0].at=1
  b.probe.trials[0].after.win=false
  b.probe.trials[0].suffix=idle() // Earlier no-op overrides a later winning edit.
  c.trials[0].kind='assist'
  d.trials[0].suffix=idle()
  e.trials.unshift({...e.trials[0],kind:'opening',at:0})
  const summary=summarizeGrowth([a,b,c,d,e])
  assert.equal(summary.maps,5)
  assert.equal(summary.strategyMaps,4)
  assert.equal(summary.shortWindow,1)
  assert.equal(summary.eligible,3)
  assert.equal(summary.flips,2)
  assert.deepEqual(summary.signals.repeatTurns,{aligned:1,opposed:0,tied:1})
  assert.equal(growthDeltas(a)[0].label.delta,null)
})

test('Corrupt records, mismatched roots and nontraining inputs are rejected',()=>{
  const row=fixture()
  assert.throws(()=>growthDeltas({...row,config:{...row.config,seed:0x80000000}}),/training seed/)
  assert.throws(()=>growthDeltas({...row,split:'arena'}))
  assert.throws(()=>growthDeltas(row,0),/horizon/)
  assert.throws(()=>summarizeGrowth([row,row]),/Repeated/)
  const probe=structuredClone(row)
  probe.root.hash='other'
  assert.throws(()=>growthDeltas({...row,probe}),/roots differ/)
  row.trials[0].offset=0
  assert.throws(()=>growthDeltas(row),/offset/)
  row.trials[0].baseline={hash:'other'}
  assert.throws(()=>growthDeltas(row),/root comparison/)
  assert.throws(()=>auditGrowth(-1),/completed river stage/)
})

test('The ordered stage digest is checked in addition to each record digest',()=>{
  const digest=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex')
  const rows=[fixture(),fixture(2)]
  const book={stage:3,maps:2,hashes:{search:digest(rows)}}
  const load=i=>({row:rows[i],hash:digest(rows[i])})
  assert.equal(verifiedGrowth(book,load).maps,2)
  assert.throws(()=>verifiedGrowth(book,i=>load(1-i)),/map order/)
  assert.throws(()=>verifiedGrowth(book,i=>({...load(i),hash:'wrong'})),/record/)
  rows[1].trials[0].after.win=false // A consistent repack still changes the manifest.
  assert.throws(()=>verifiedGrowth(book,load),/search hash/)
})
