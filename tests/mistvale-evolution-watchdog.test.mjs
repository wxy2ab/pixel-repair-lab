import assert from 'node:assert/strict'
import test from 'node:test'
import {mkdtempSync,writeFileSync,readFileSync,mkdirSync,readdirSync,rmSync,existsSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {gzipSync} from 'node:zlib'
import {setTimeout as wait} from 'node:timers/promises'
import {digest,checkpoint,committed,progress,trends} from '../scripts/mistvale-evolution-watchdog-checkpoint.mjs'
import {root,words,identify,classify,activity,dependency,inspect} from '../scripts/mistvale-evolution-watchdog-process.mjs'
import {mayStart,onceOnly,checkRate,receipt,start} from '../scripts/mistvale-evolution-watchdog-recover.mjs'
import {options} from '../scripts/mistvale-evolution-watchdog.mjs'

const expected='e'.repeat(64),now=1700000000000
const tmp=t=>{
  const path=mkdtempSync(join(tmpdir(),'mistvale-watchdog-'))
  t.after(()=>rmSync(path,{recursive:true,force:true}))
  return path
}
function sample(){
  return {now,free:10*1024**3,unresolved:[],river:{status:'producer-exited',owner:42,pids:[],job:null},
    flow:{stage:2,phase:'search',reason:'running',last:now-20*60000,statusModified:now-18*60000,done:3,counts:{search:3}},
    checkpoint:{deep:true,stage:2,token:expected}}
}
test('no recovery without explicit manual intent, never a supplied training command',()=>{
  assert.ok(!options([]).recover&&!options([]).record)
  assert.throws(()=>options(['--expect',expected]))
  assert.throws(()=>options(['--recover']))
  assert.throws(()=>options(['--recover','--expect',expected,'--script','another.mjs']))
  assert.equal(options(['--expect',expected,'--recover']).deep,true)
})
test('match actual executable and script arguments, not a mention, lookalike, or verifier',()=>{
  const r={pid:13,birth:500,cpu:20}
  const script='scripts/train-mistvale-evolution.mjs'
  const line='"C:\\Program Files\\nodejs\\node.exe" --import ./scripts/mistvale-v13-fast.mjs '+script+' --name river --threads 2 --resume'
  assert.equal(words(line)[0],'C:\\Program Files\\nodejs\\node.exe')
  assert.equal(identify({...r,line}).role,'river')
  assert.equal(identify({...r,argv:['node',join(root,script),'--name=river']}).role,'river')
  assert.equal(identify({...r,line,binary:'D:/other/node.exe'}),null)
  for(const s of [line+' --verify',line+' --status',line+' --name river',line.replace('river','river2'),
    'node -e "'+script+'"','node scripts/fake.mjs '+script,'node D:/other/'+script,
    line.replace('train-mistvale','trainX-mistvale'),line.replace('v13-fast','unrelated')])
    assert.equal(identify({...r,line:s}),null)
  assert.equal(identify({...r,line:'node scripts/mistvale-evolution-pressure-forward.mjs --producer 131'}).producer,131)
})
test('PID continuity needs both argv and birth proof, expired dependencies are explicit',()=>{
  const row={birth:100,pid:13,role:'river'}
  const classifyAs=(seen,pids=[13],pid=13)=>classify({pids:new Set(pids),seen},'river',{pid,time:120})
  const owner=classifyAs([row])
  assert.equal(owner.status,'live')
  assert.equal(classifyAs([{...row,birth:20000}]).status,'pid-reused')
  assert.equal(classifyAs([{...row,role:'pressure'}]).status,'pid-reused')
  assert.equal(classifyAs([row],[],42).status,'wrong-owner')
  assert.equal(classifyAs([row,{...row,pid:2}]).status,'duplicate')
  assert.equal(classifyAs([],[]).status,'producer-exited')
  assert.equal(dependency({producer:13},owner,true),'waiting')
  assert.equal(dependency({producer:9},owner,true),'stale-binding')
  assert.equal(dependency({producer:13},classifyAs([],[]),true),'producer-unavailable')
  assert.equal(dependency({producer:13},classifyAs([],[]),false),'published')
})
test('an unfinished long game, a stale status page and a confirmed CPU stall are distinct',()=>{
  const a=sample()
  a.river={status:'live',job:{pid:10,birth:128,cpu:333}}
  const b=structuredClone(a)
  b.now+=5000
  assert.equal(activity(a,b),'suspected-stall')
  b.now+=120000
  assert.equal(activity(a,b),'stalled')
  b.river.job.cpu+=80000
  assert.equal(activity(a,b),'long-game')
  b.flow.counts.search=4
  assert.equal(activity(a,b),'progress')
  b.river.job.birth++
  assert.equal(activity(a,b),'sampling')
  b.flow.pause=true
  assert.equal(activity(a,b),'paused')
})
test('paired reward and actual promotions are evaluated separately from throughput',()=>{
  const data=Array.from({length:6},(_,i)=>({stage:i+1,maps:80,evalMaps:20,champion:0,
    revisedWins:i<3?51:30,originalWins:21,planner:{active:1,test:{maps:12,gained:0,lost:1}},
    wins:[8,10],timeouts:[0,1],experiment:{family:'mock',changed:0},reason:'uncertain'}))
  const r=trends(data,3)
  assert.equal(r.recent.arenaNet,6)
  assert.equal(r.recent.plannerNet,-3)
  assert.ok(r.warnings.includes('negative-planner-pairs')&&r.warnings.includes('fewer-search-repairs'))
  assert.ok(!r.warnings.includes('negative-arena-pairs'))
})
function journal(dir){
  const stage=join(dir,'stage-000001'),second=join(dir,'stage-000002')
  const baseline={stage:0},candidate={stage:1},examples=[1,2,3],maps=[1]
  const config={source:'v1',maps:1,evalMaps:1,baseline,patience:3}
  const row={stage:1,maps:1,champion:0,promote:false,evalMaps:1,wins:[0,0],timeouts:[0,0],
    originalWins:0,revisedWins:0,planner:{active:0}}
  const summary={...row,hashes:{prev:'root',maps:digest(maps),model:digest(candidate),proposal:digest(null),data:digest(examples)}}
  const save=(base,key,v)=>writeFileSync(join(base,key+'.json'),JSON.stringify(v))
  const status={name:'river',phase:'ready',stage:2,history:[row],champion:0,done:0,total:0,reason:'running'}
  mkdirSync(stage)
  save(dir,'status',status);save(dir,'champion',baseline);save(dir,'config',config)
  save(stage,'model',candidate);save(stage,'summary',summary);save(stage,'maps',maps);save(stage,'planner',null)
  writeFileSync(join(stage,'examples.json.gz'),gzipSync(JSON.stringify(examples)))
  return {stage,second,save,status,summary}
}
test('fit is a real phase with no corresponding batch folder',t=>{
  const dir=tmp(t),{save,status}=journal(dir)
  save(dir,'status',{...status,phase:'fit'})
  const f=progress(dir)
  assert.equal(f.phase,'fit')
  assert.deepEqual(f.counts,{search:0,program:0,arena:0})
  save(dir,'status',{...status,phase:'bogus'})
  assert.throws(()=>progress(dir))
})
test('sentinel needs routing outcomes only, and its plan-only command is not a consumer',t=>{
  const home=tmp(t),key='f'.repeat(64)
  const folder=join(home,'sentinel',key,'fit',key,'plays',key,'cycle',key,'forward',key)
  const line='node scripts/mistvale-evolution-sentinel-forward.mjs --producer 55'
  const job=identify({line,pid:13,birth:1})
  assert.equal(job.role,'sentinel')
  assert.equal(identify({line:line+' --prepare'}),null)
  mkdirSync(join(folder,'stage-9'),{recursive:true})
  writeFileSync(join(folder,'trainer.pid'),'13')
  const read=()=>inspect(home,{seen:[job],pids:new Set([13]),uncertain:[]}).forwards.find(t=>t.role==='sentinel')
  assert.equal(read().input,'producer-unavailable')
  const path=join(home,'routing/search/batch-9')
  mkdirSync(path,{recursive:true})
  writeFileSync(join(path,'outcomes.json'),'{}')
  assert.equal(read().input,'published')
  writeFileSync(join(folder,'stage-9','summary.json'),'{}')
  assert.deepEqual(read().closed,[9])
})
test('cold checkpoint validation does not publish, and damaged examples, continuity or owner history block recovery',async t=>{
  const dir=tmp(t),{stage,second,save,status,summary}=journal(dir)
  const original=readdirSync(dir)
  const c=await checkpoint(dir,true)
  assert.equal(c.chain,digest(summary))
  assert.equal(c.partial.records,0)
  assert.equal(progress(dir).stage,2)
  assert.deepEqual(readdirSync(dir),original)
  mkdirSync(second)
  save(second,'summary',summary)
  assert.throws(()=>committed(dir),/Concurrent commit/)
  save(dir,'status',{...status,stage:3,history:[...status.history,{...status.history[0],stage:2}]})
  save(second,'summary',{...summary,stage:2})
  assert.throws(()=>committed(dir),/Broken chain/)
  save(stage,'planner',{stage:1})
  assert.throws(()=>committed(dir),/Checkpoint mismatch/)
  save(stage,'planner',null)
  writeFileSync(join(stage,'examples.json.gz'),gzipSync('[4]'))
  assert.throws(()=>committed(dir),/Checkpoint mismatch/)
})

test('pause marker, low space, competing producer and ambiguous owner prohibit any start',()=>{
  mayStart(sample(),expected)
  for(const patch of [{flow:{pause:true}},{flow:{phase:'paused'}},{flow:{phase:'error'}},
    {checkpoint:{deep:false}},{checkpoint:{token:'changed'}},{river:{status:'pid-reused'}},
    {river:{status:'live'}},{river:{pids:[14]}},{flow:{statusModified:now-4000}}]){
    const s=sample()
    for(const k in patch)Object.assign(s[k],patch[k])
    assert.throws(()=>mayStart(s,expected))
  }
  assert.throws(()=>mayStart({...sample(),free:12},expected))
  assert.throws(()=>mayStart({...sample(),unresolved:[431]},expected))
})
test('a verifier failure or intervening producer cannot slip through the lease',async t=>{
  const dir=tmp(t)
  let launched=0
  const req={inspect:sample,launch:()=>++launched,validate:()=>{throw Error('bad archive')}}
  await assert.rejects(onceOnly(dir,expected,req),/bad archive/)
  let step=0
  const inspect=()=>++step===1?sample():{...sample(),river:{status:'live'}}
  await assert.rejects(onceOnly(dir,expected,{...req,inspect,validate:()=>{}}),/Producer/)
  const validate=()=>assert.rejects(onceOnly(dir,expected,req),/EEXIST/)
  await assert.rejects(onceOnly(dir,expected,{...req,validate,launch:()=>{throw Error('refused')}}),/refused/)
  assert.equal(launched,0)
  await assert.rejects(onceOnly(dir,expected,req),/Already attempted/)
})
test('hourly cooldown, one try per checkpoint and rolling cap survive failed launches',()=>{
  const event=(hours,token='other')=>({kind:'intent',time:now-hours*3600000,token})
  assert.throws(()=>checkRate([event(1,expected)],expected,now),/Already/)
  assert.throws(()=>checkRate([event(.25)],expected,now),/cooldown/)
  assert.throws(()=>checkRate([event(2),event(6),event(16)],expected,now),/Daily/)
  checkRate([event(2),event(6),event(27)],expected,now)
  assert.throws(()=>checkRate([event(-3)],expected,now))
})
test('real temporary Node producer resumes once from a checked fixture, without a production trainer',async t=>{
  const dir=tmp(t),producer=join(dir,'fixture.mjs'),owner=join(dir,'trainer.pid'),done=join(dir,'done')
  journal(dir)
  const token=(await checkpoint(dir,true)).token
  const verify=async()=>assert.equal((await checkpoint(dir,true)).token,token)
  const inspect=()=>({...sample(),checkpoint:{deep:true,stage:2,token}})
  writeFileSync(producer,`import {writeFileSync,readFileSync} from 'node:fs'
    const s=JSON.parse(readFileSync('status.json','utf8'))
    if(s.stage!==2)throw Error('wrong checkpoint')
    writeFileSync('trainer.pid',String(process.pid),{flag:'wx'})
    setTimeout(()=>writeFileSync('done',String(s.stage)),1100)`)
  const launch=()=>start([producer],pid=>existsSync(owner)&&readFileSync(owner,'utf8')===String(pid),{cwd:dir,timeout:5000})
  const guard=join(dir,'watchdog')
  const result=await onceOnly(guard,token,{validate:verify,inspect,launch})
  assert.equal(+readFileSync(owner,'utf8'),result.pid)
  await assert.rejects(onceOnly(guard,token,{validate:verify,inspect,launch}),/Already attempted/)
  for(let i=0;i<50&&!existsSync(done);i++)await wait(100)
  assert.equal(readFileSync(done,'utf8'),'2')
  const key=receipt(guard,result)
  assert.ok(existsSync(join(guard,'reports',key+'.json')))
  assert.throws(()=>receipt(guard,result),/EEXIST/)
})
