import assert from 'node:assert/strict'
import test from 'node:test'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {M} from '../scripts/mistvale-v13-auto-search.mjs'
import {root} from '../scripts/mistvale-evolution-jobs.mjs'
import {digest,read,stagePath} from '../scripts/mistvale-v13-auto-jobs.mjs'
import {traceHash} from '../scripts/mistvale-evolution-rescue.mjs'
import {earlyInput} from '../scripts/mistvale-evolution-relay-early.mjs'

const river=join(root,'training/mistvale/evolution/river')
const skip=existsSync(join(stagePath(river,3),'summary.json'))?false:'Missing early training archive'
const label=t=>t.stage+'-'+t.i

test('The early training loader cannot switch to another partition',()=>{
  for(const group of [null,123,'1','45','arena','dev','final','../123','__proto__']){
    assert.throws(()=>earlyInput(group),/Unknown early training group/)
  }
})

test('A complete early inventory uses every training win once without playing', {skip},t=>{
  t.mock.method(M,'v1313Turn',()=>assert.fail('Unexpected simulation'))
  const input=earlyInput(),worker=earlyInput('123',{worker:true})
  assert.equal(input.hash,'de1cc571d69a55b6fe42283c425fbfdb153730e6b553b3a04a77c90d58a2f321')
  assert.equal(worker.hash,input.hash)
  assert.deepEqual(worker.tasks,input.tasks)
  assert.deepEqual(worker.wins,input.wins)
  assert.deepEqual(input.summary,[
    {stage:1,maps:128,search:71,program:3,trials:6,ironwall:2,sortie:10,won:92,remaining:36},
    {stage:2,maps:128,search:72,program:3,trials:7,ironwall:0,sortie:0,won:82,remaining:46},
    {stage:3,maps:128,search:69,program:12,trials:0,ironwall:0,sortie:0,won:81,remaining:47}
  ])
  assert.equal(input.tasks.length,129)
  assert.equal(input.wins.length,255)
  const ids=new Set([...input.tasks,...input.wins].map(label))
  for(let n=1;n<=3;n++)for(let i=0;i<128;i++)assert.ok(ids.has(n+'-'+i))
  for(const win of input.wins){
    assert.match(win.hash,/^[0-9a-f]{64}$/)
    assert.throws(()=>worker.load(win),/Outside early training panel/)
  }
  const champion=read(join(river,'config.json')).baseline
  const previous=[null,champion,...[1,2].map(n=>read(join(stagePath(river,n),'model.json')))]
  const seeds=new Set(),terrain=new Set()
  for(const task of input.tasks){
    const {row,pool,hash}=worker.load({...task,stream:0})
    assert.equal(digest(row),task.origin)
    assert.equal(row.i,task.i)
    assert.equal(hash,row.root.hash)
    assert.equal(hash,traceHash(row.trace))
    assert.equal(row.root.win,false)
    assert.deepEqual(pool,{champion,previous:previous[task.stage]})
    assert.ok(row.seat>=0&&row.seat<row.config.sides)
    assert.ok(row.config.seed>0&&row.config.seed<0x80000000)
    assert.ok([row,row.probe].every(p=>!p||p.trials.every(t=>!t.after.win)))
    seeds.add(row.config.seed)
    terrain.add(row.terrain)
  }
  assert.equal(seeds.size,129)
  assert.equal(terrain.size,129)
  const first=input.tasks[0],loaded=input.load(first)
  loaded.row.trace.length=0
  loaded.pool.previous.stage=-1
  assert.deepEqual(input.load(first),worker.load(first))
  for(const patch of [{i:-1},{i:String(first.i)},{stage:2},{origin:input.tasks[1].origin},{stream:1}]){
    assert.throws(()=>input.load({...first,...patch}),/Outside early training panel/)
  }
  input.tasks[0].origin=input.tasks[1].origin
  assert.throws(()=>input.load(input.tasks[0]),/Outside early training panel/)
  assert.deepEqual(earlyInput('123',{worker:true}).tasks,worker.tasks)
})
