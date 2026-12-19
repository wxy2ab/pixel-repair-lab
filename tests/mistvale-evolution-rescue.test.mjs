import test from 'node:test'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {registerHooks} from 'node:module'
import {progress,revise,signatures,traceHash} from '../scripts/mistvale-evolution-rescue.mjs'
import {auditTree,results} from '../scripts/mistvale-evolution-ceiling.mjs'

// Substitute only the game and simulator for this private import. Exercise
// the actual greedy proposal, frontier, restoration and budget loops. No
// archives, workers, game turns or files are used as test fixtures.
async function syntheticRescue(){
  const url=new URL('../scripts/mistvale-evolution-rescue.mjs?synthetic',import.meta.url)
  const kernel=new URL('./mistvale-evolution-kernel.mjs',url)
  const stubs=new Map([
    ['./mistvale-v138-ffa.mjs','export const open=()=>({dispose(){}})'],
    ['./mistvale-evolution-kernel.mjs',
      'export {propose} from '+JSON.stringify(kernel.href)+'; export const session=(game,row,pool)=>pool']
  ])
  const hook=registerHooks({resolve(name,context,next){
    if(context.parentURL!==url.href||!stubs.has(name))return next(name,context)
    return {shortCircuit:true,url:'data:text/javascript,'+encodeURIComponent(stubs.get(name))}
  }})
  try{return (await import(url)).rescue}finally{hook.deregister()}
}
const rescue=await syntheticRescue()
const edit=(at,choice,kind='strategy')=>({at,choice,kind})
const command=(round,kind,id=1,k=0)=>[k,round,{kind,id}]
const option=name=>({name,x:{},action:null})

test('Rewinding removes every later edit, including a same-node override of a nonzero default',()=>{
  const original=[edit(1,2),edit(4,0,'opening'),edit(8,3,'assist')]
  const before=structuredClone(original)
  assert.deepEqual(revise(original,{...edit(4,2,'opening'),naturalIndex:2}),[original[0]])
  assert.deepEqual(revise(original,{...edit(4,0,'opening'),naturalIndex:2}),original.slice(0,2))
  assert.deepEqual(revise(original,{...edit(3,1),naturalIndex:0}),[original[0],edit(3,1)])
  assert.deepEqual(revise(original,{...edit(0,0),naturalIndex:0}),[])
  assert.deepEqual(original,before)
})

test('Both arms share canonical sequences, but the same choice after an earlier edit is distinct',()=>{
  const root={hash:'root',win:false,score:0}
  const a={hash:'a',win:false,score:.2},b={hash:'b',win:false,score:.4}
  const combo={hash:'ab',win:true,score:.1}
  const trial=(parent,at,choice,after)=>({parent,...edit(at,choice),naturalIndex:0,after})
  const row={root,trials:[trial(-1,2,1,a),trial(0,6,2,combo),
    trial(1,2,1,a),trial(2,2,0,root)],probe:{root,trials:[
      trial(-1,6,2,b),trial(0,2,1,a),trial(1,6,2,combo)]}}
  const {seen,trials,best}=signatures(row)
  assert.equal(seen.size,4)
  assert.deepEqual(trials.map(t=>t.id),['main/0','main/1','probe/0'])
  assert.equal(best.id,'main/1')
  assert.deepEqual(best.edits,[edit(2,1),edit(6,2)])
  assert.throws(()=>signatures({...row,probe:{...row.probe,root:{...root,hash:'other'}}}))
  assert.throws(()=>signatures({root,trials:[trial(0,2,1,a)]}))
})

test('Only own distinct attack turns and post-promotion attacks count as progress',()=>{
  const trace=[command(1,'attack'),command(1,'attack'),command(1,'promote'),
    command(2,'skill'),command(2,'attack'),command(2,'attack',7),command(2,'promote',7),
    command(3,'attack',7,1),command(3,'attack'),command(3,'attack')]
  assert.deepEqual(progress({trace,outcome:{turns:3,attacks:9}},0),
    {turns:3,attacks:9,repeat:2,developed:1})
  const hash=createHash('sha256')
  for(const entry of trace)hash.update(JSON.stringify(entry)+'\n')
  assert.equal(traceHash(trace),hash.digest('hex'))
  assert.notEqual(traceHash(trace),traceHash(trace.slice(0,-1)))
})

// The root has one strategic alternative. On that route, a second-turn
// assist becomes possible after one already-issued order. Its checkpoint
// costs one command more than the stored suffix.
function fixture({extra=0,finish=4,seed=1}={}){
  const calls=[]
  function path(step){
    const trace=[command(1,step?'recruit':'move'),command(1,'end'),
      command(1,'move',2,1),command(1,'end',2,1),command(2,'move')]
    if(step===2){
      trace.push(command(2,'skill',3))
      while(trace.length<4+finish-1)trace.push(command(2,'move',4))
      trace.push(command(2,'attack'))
    }else{
      if(step)for(let j=0;j<extra;j++)trace.push(command(2,'move',4+j))
      trace.push(command(2,'attack'),command(2,'end'),command(2,'attack',2,1))
    }
    const nodes=[{kind:'strategy',round:1,offset:0,origin:{offset:0},prefix:traceHash([]),
      options:[option('levy'),option('battery')],selected:+!!step,natural:0}]
    if(step)nodes.push({kind:'assist',round:2,offset:5,origin:{offset:4},
      prefix:traceHash(trace.slice(0,5)),options:[option('direct'),option('debuff')],
      selected:+(step===2),natural:0})
    const win=step===2
    return {nodes,trace,outcome:{hash:traceHash(trace),win,winner:win?0:1,score:win ? .8 : -.85,
      turns:2,rounds:2,attacks:1,timeout:false,reason:'expedition'},
      cost:{actions:trace.length-(win?4:0)}}
  }
  const root=path(0),child=path(1),combo=path(2)
  const sim={terrain:'plain',run(parent,move){
    if(!parent){calls.push('root');return root}
    assert.equal(move.choice,1)
    if(parent===root){assert.equal(move.at,0);calls.push('first');return child}
    assert.equal(parent,child)
    assert.equal(move.at,1)
    calls.push('second')
    return combo
  }}
  const row={i:seed,config:{seed,sides:2},seat:0,rival:'v1312',terrain:sim.terrain,
    root:root.outcome,trace:root.trace,rootCost:root.cost,trials:[]}
  return {row,sim,calls,root,child,combo}
}
function run(options){
  const {row,sim,calls}=fixture(options)
  const result=rescue(row,sim,null,2)
  auditTree(row,JSON.parse(JSON.stringify(result)),2)
  return {row,result,calls}
}

test('A neutral route can become a winning combination without replacing the greedy incumbent',()=>{
  const {result:r,calls}=run()
  assert.deepEqual(calls,['root','first','first','second'])
  assert.equal(r.greedy.best,'root')
  assert.equal(r.greedy.trials.length,1)
  assert.deepEqual(r.work,{root:8,restore:0})
  const [first,last]=r.beam.trials
  assert.equal(first.gain,0)
  assert.equal(first.accepted,false)
  assert.equal(last.incumbentBefore,'root')
  assert.equal(last.parent,'trial/0')
  assert.equal(last.cost.actions,last.suffix.length+1)
  assert.equal(last.spent,r.beam.cap)
  assert.ok(last.accepted&&last.eligible&&r.beam.outcome.win)
  assert.deepEqual(r.beam.edits,[edit(0,1),edit(1,1,'assist')])
})

test('An expensive parent estimate can fall back to a shorter continuation at the exact cap',()=>{
  const {result:{beam}}=run({extra:1,finish:3})
  const [first,last]=beam.trials
  assert.equal(first.spent,9)
  assert.equal(beam.cap,12)
  assert.ok(first.suffix.length-last.replayFrom>beam.cap-first.spent)
  assert.equal(last.cost.actions,3)
  assert.equal(beam.best,'trial/1')
  assert.equal(beam.spent,beam.cap)
})

test('One extra replayed action is paid in full but an over-budget win never counts',()=>{
  const {row,result}=run({finish:5}),{beam}=result
  const last=beam.trials.at(-1)
  assert.ok(last.after.win)
  assert.equal(beam.spent,beam.cap+1)
  assert.equal(last.eligible,false)
  assert.equal(last.accepted,false)
  assert.equal(beam.best,'root')
  assert.equal(beam.outcome.win,false)
  assert.deepEqual(beam.edits,[])
  last.eligible=true
  last.accepted=true
  Object.assign(beam,{best:'trial/1',outcome:last.after,edits:last.edits})
  assert.throws(()=>auditTree(row,result,2),assert.AssertionError)
})

test('An unchanged trace uses one attempt but cannot seed a second combination',()=>{
  const {row,sim,child,calls}=fixture()
  child.trace=row.trace
  child.outcome=row.root
  const r=rescue(row,sim,null,2)
  auditTree(row,r,2)
  assert.deepEqual(calls,['root','first','first'])
  const stats=results([r])
  for(const arm of [stats.greedy,stats.beam]){
    assert.equal(arm.unchanged,1)
    assert.equal(arm.spent,8)
    assert.equal(arm.wins,0)
  }
})

test('Duplicate archived alternatives block retries on both arms, even when all moves run out',()=>{
  const {row,sim,child,calls}=fixture()
  row.trials=[{...edit(0,1),naturalIndex:0,parent:-1,after:child.outcome,offset:0,suffix:child.trace}]
  row.probe=structuredClone(row)
  const r=rescue(row,sim,null,2)
  auditTree(row,r,2)
  assert.deepEqual(calls,['root'])
  assert.equal(r.prior,1)
  for(const mode of ['beam','greedy']){
    assert.deepEqual(r[mode].trials,[])
    assert.equal(r[mode].spent,0)
    assert.deepEqual(results([r])[mode].curve,[])
  }
})

test('The original continuation is restored once and shared, not billed to either search arm',()=>{
  const {row,sim,child,calls}=fixture()
  Object.assign(child.outcome,{score:-.1,timeout:true,reason:'timeout',winner:null})
  row.probe={root:row.root,trials:[
    {...edit(0,1),naturalIndex:0,parent:-1,after:child.outcome,offset:0,suffix:child.trace}]}
  const r=rescue(row,sim,null,2)
  auditTree(row,r,2)
  assert.deepEqual(calls,['root','first','second','second'])
  assert.equal(r.incumbent,'probe/0')
  assert.deepEqual(r.work,{root:8,restore:8})
  for(const mode of ['greedy','beam']){
    assert.equal(r[mode].spent,4)
    assert.equal(r[mode].trials.length,1)
    assert.equal(r[mode].trials[0].parent,'probe/0')
  }
  const stats=results([r])
  assert.equal(stats.union,1)
  assert.equal(stats.greedy.combos,1)
  assert.equal(stats.beam.viaNonBest,0)
})

test('A winning probe disqualifies the map and any mismatched archived result aborts restoration',()=>{
  const {row,sim,child}=fixture()
  Object.assign(child.outcome,{win:true,winner:0,score:.8})
  row.probe={root:row.root,trials:[
    {...edit(0,1),naturalIndex:0,parent:-1,after:structuredClone(child.outcome),offset:0,suffix:child.trace}]}
  assert.throws(()=>rescue(row,sim,null,2),/Already solved/)
  row.probe.trials[0].after.score=.75
  assert.throws(()=>rescue(row,sim,null,2),/Archived continuation changed/)
})

test('Tree audit rejects a forged prefix, branch sequence, incumbent, action charge or terminal result',()=>{
  const {row,result}=run()
  for(const change of [
    (arm,t)=>{t.prefix=traceHash([])},
    (arm,t)=>{t.suffix[0][2].id++},
    (arm,t)=>{t.edits.shift()},
    (arm,t)=>{t.incumbentBefore='trial/0'},
    (arm,t)=>{t.replayFrom=3},
    (arm,t)=>{t.cost.actions=t.suffix.length},
    (arm,t)=>{t.spent--},
    (arm,t)=>{t.after.winner=1},
    (arm,t)=>{t.after.timeout=true},
    (arm,t)=>{t.eligible=false},
    (arm,t)=>{t.accepted=false},
    arm=>{arm.cap++},
    arm=>{arm.spent--},
    arm=>{arm.best='root'}
  ]){
    const copy=structuredClone(result)
    change(copy.beam,copy.beam.trials[1])
    assert.throws(()=>auditTree(row,copy,2),assert.AssertionError,String(change))
  }
  const repeat=structuredClone(result)
  repeat.beam.trials[1]=structuredClone(repeat.beam.trials[0])
  assert.throws(()=>auditTree(row,repeat,2),/Duplicate intervention sequence/)
  const greedy=structuredClone(result)
  greedy.greedy=greedy.beam
  assert.throws(()=>auditTree(row,greedy,2),assert.AssertionError)
})

test('Paired summaries separate work, scored actions, cumulative wins and the union of solved maps',()=>{
  const a=run({seed:1}).result,b=run({seed:2,finish:5}).result
  const summary=results([a,b])
  assert.deepEqual(summary.shared,{root:16,restore:0})
  assert.deepEqual(summary.greedy,{wins:0,curve:[0],combos:0,viaNonBest:0,
    trials:2,unchanged:0,spent:16,scored:16,over:0})
  assert.deepEqual(summary.beam,{wins:1,curve:[0,1],combos:1,viaNonBest:1,
    trials:4,unchanged:0,spent:25,scored:20,over:1})
  assert.equal(summary.union,1)
  assert.equal(summary.comparison.gained,1)
  assert.equal(summary.comparison.lost,0)
  assert.equal(summary.comparison.delta,.5)
})

test('Refuse invalid budgets, arena rows, previous wins and inconsistent root or terrain',()=>{
  const {row,sim}=fixture()
  for(const n of [0,65,1.5])assert.throws(()=>rescue(row,sim,null,n))
  assert.throws(()=>rescue({...row,split:'arena'},sim,null,2))
  assert.throws(()=>rescue({...row,config:{...row.config,seed:0x80000000}},sim,null,2))
  assert.throws(()=>rescue({...row,root:{...row.root,win:true}},sim,null,2))
  assert.throws(()=>rescue({...row,terrain:'other'},sim,null,2))
  assert.throws(()=>rescue({...row,root:{...row.root,score:-.1}},sim,null,2),/Frozen root/)
})
