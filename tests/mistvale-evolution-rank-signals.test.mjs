import test from 'node:test'
import assert from 'node:assert/strict'
import {signals,examples,fit,score,choose} from '../scripts/mistvale-evolution-rank-signals.mjs'

const config={mode:'city',sides:3}
const alternate={base:'base',axis:'flank',strike:'pursuit'}
const plain={base:'base'}
const menu=(mode,role,shared,other={})=>({
  mode,role,choice:shared,ballots:{base:0,shared,...other}
})
const events=[
  menu('opening','draft',0),
  menu('opening','axis',0,{flank:2}),
  menu('opening','axis',1,{flank:2}),
  menu('pressure','strike',1,{pursuit:1}),
  menu('line','growth',2)
]
const root={hash:'reference',events,win:false,program:{base:'shared'}}
// Any accidental inspection of a future trajectory, hidden field or
// excluded group fails immediately, even if its value would go unused.
function only(fields){
  return new Proxy(fields,{get(target,key){
    assert.ok(Object.hasOwn(target,key),'Unexpected read of '+String(key))
    return target[key]
  }})
}
const forbidden=only({})
const trial=(hash,program,win=false,duplicate=false)=>only({hash,program,win,duplicate})
const sample=(...row)=>({row,config})

test('Features use the reference votes, not future commands, secrets or terminal metadata',()=>{
  const f=signals(alternate,only({events:events.map(only)}),only(config))
  assert.equal(f.bias,1)
  assert.equal(f.any,1)
  assert.equal(f.flip,Math.sqrt(3/5))
  assert.equal(f.edits,Math.sqrt(3/5))
  assert.equal(f.shared,Math.sqrt(3/5))
  assert.equal(f.alternate,1/3)
  assert.equal(f.late,1/5)
  assert.equal(f.opening,2/3)
  assert.equal(f.axis,2/3)
  assert.equal(f.scope,Math.sqrt(2/20))
  assert.equal(f.affected,Math.sqrt(2/20))
  assert.equal(f.magnitude,2/7)
  assert.equal(f['first-opening'],.55)
  assert.equal(f['first-axis'],.55)
  // Two activations of the same cell still describe one responsibility.
  assert.equal(f['where-opening.axis'],.32)
  assert.equal(f['expert-flank-axis'],.27)
  assert.equal(f['role-axis'],.27)
  assert.equal(f['city/role-axis'],.32*.27)
  assert.equal(f['3/role-axis'],.24*.27)
  assert.deepEqual(signals(alternate,{...root,win:true,rounds:3,hash:'other'},
    {...config,seed:473,seat:1,combat:37}),f)
  const empty=signals(plain,{events:[]},{mode:'war',sides:4})
  assert.equal(empty.any,0)
  assert.equal(empty.flip,0)
  assert.ok(Object.values(empty).every(Number.isFinite))
})

test('Examples leave out the target group, filter duplicate paths and end at the first win',()=>{
  const a=sample(root,trial(root.hash,alternate),trial('loss',plain),
    trial('loss',alternate),trial('known',alternate,false,true),
    trial('win',alternate,true),forbidden)
  const b=sample(root,trial('win',alternate,true))
  const groups={'7':forbidden,'8':[a,b],other:[
    sample(root),sample({...root,win:true},forbidden),sample({...root,events:[]},forbidden),
    sample(root,trial('reused',plain,false,true))
  ]}
  const rows=examples(groups,'7')
  const x=signals(alternate,root,config)
  assert.deepEqual(rows,[
    {x:signals(plain,root,config),y:0,weight:.5},
    {x,y:1,weight:.5},
    {x,y:1,weight:1}
  ])
  // The same hashes may reappear on another board. Both boards contribute
  // a total weight of one regardless of rollout count.
  assert.equal(rows.reduce((total,r)=>total+r.weight,0),2)
  assert.deepEqual(examples({'7':[b],'8':[a]},'8'),[{x,y:1,weight:1}])
})

test('Fit balances outcome classes, preserves per-map weight and orders unseen candidates',()=>{
  const weak={base:'base',strike:'pursuit'}
  const rows=examples({train:[
    sample(root,trial('weak',weak),trial('a',alternate,true)),
    sample(root,trial('b',weak))
  ]},'held-out')
  const model=fit(rows)
  assert.deepEqual(model.totals,[1.5,.5])
  assert.equal(model.games,3)
  assert.equal(model.positives,1)
  const good=signals(alternate,root,config),bad=signals(weak,root,config)
  assert.ok(score(model,good)>score(model,bad))
  const split=fit(rows.flatMap(r=>[1,2].map(()=>({...r,weight:r.weight/2}))))
  for(const x of [good,bad])assert.ok(Math.abs(score(split,x)-score(model,x))<1e-12)
  // More copies of the same negative class must not swamp the positives.
  const balanced=fit([{x:bad,y:0,weight:1},{x:good,y:1,weight:1}])
  for(const x of [good,bad])assert.ok(Math.abs(score(balanced,x)-score(model,x))<1e-12)
  const entry=only({row:[only({events}),forbidden],config:only(config),
    moves:[only({program:weak}),only({program:alternate})]})
  assert.deepEqual(choose(model,entry),{index:1,value:score(model,good),features:good})
  for(const y of [0,1])assert.throws(()=>fit(rows.filter(r=>r.y===y)),/both outcomes/)
  assert.throws(()=>fit([]),/both outcomes/)
})

test('An available edit beats a natural path on ties and equal edits keep their original rank',()=>{
  const model={weights:{}}
  const moves=[plain,alternate,{base:'base',strike:'pursuit'}].map(program=>({program}))
  const entry={config,row:[root],moves}
  const pick=choose(model,entry)
  assert.equal(pick.index,1)
  assert.equal(pick.value,0)
  assert.equal(pick.features.any,1)
  assert.equal(choose(model,{...entry,moves:moves.toReversed()}).index,0)
  assert.equal(choose(model,{...entry,moves:[moves[0]]}).index,0)
  assert.throws(()=>choose(model,{...entry,moves:[]}))
})
