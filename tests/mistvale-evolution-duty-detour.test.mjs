import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import test from 'node:test'
import {read,digest} from '../scripts/mistvale-v13-auto-jobs.mjs'
import {open} from '../scripts/mistvale-v138-ffa.mjs'
import {runtime} from '../scripts/mistvale-evolution-runtime.mjs'
import {firstDuty} from '../scripts/mistvale-evolution-duty-first.mjs'
import {detour,prioritize} from '../scripts/mistvale-evolution-duty-detour.mjs'
import {dir as duties} from '../scripts/mistvale-evolution-duty-games.mjs'
import {trials} from '../scripts/mistvale-evolution-duty-detour-games.mjs'

const modes=['second','third']
test('promote one original candidate stably, retaining every score and shared prediction field',()=>{
  const zones=[.43,.31,.24].map((score,k)=>Object.freeze({
    side:1+k%2,score,utility:score+.1,step:4,own:{x:2+k,y:4},foe:{x:3+k,y:4}}))
  const f=Object.freeze({zones:Object.freeze(zones),chance:.7,baseline:zones[0]})
  for(const [mode,expected] of [['second',[1,0,2]],['third',[2,0,1]]]){
    const out=prioritize(f,mode)
    assert.deepEqual(out,{...f,zones:expected.map(i=>zones[i])})
    for(const [j,i] of expected.entries())assert.equal(out.zones[j],zones[i])
    assert.equal(out.zones.length,f.zones.length)
  }
  for(const mode of modes){
    for(const n of mode==='third'?[0,1,2]:[0,1]){
      const x={...f,zones:zones.slice(0,n)}
      assert.equal(prioritize(x,mode),x)
    }
  }
  assert.throws(()=>prioritize(f,'other'))
  assert.throws(()=>detour(null,null,null,'other'))
})

test('before a forecast and below the signal gate both variants preserve the original fallback',t=>{
  const M=runtime(),g=open({seed:135,size:3,races:[0,4],fog:'all'})
  t.after(()=>g.dispose())
  const model={clock:{mean:[0],trees:[[.1]]},when:{mean:[0,0],trees:[[4,.5]]},
    location:{mean:[0,0],trees:[[.5,.4]]}}
  const run=mode=>{
    const v=g.view(),calls=[]
    const deny=()=>assert.fail('private stream or policy intervention')
    for(const [o,k] of [[v,'seed'],[v,'rng'],[v.eco,'rng']])Object.defineProperty(o,k,{get:deny})
    const ctx={notify:deny,fallback:s=>{
      calls.push(s.round)
      return {next:()=>({kind:'end'})}
    }}
    const fn=mode==='first'?firstDuty:detour
    const start=fn(M,ctx,model,mode)
    for(const round of [1,2,3]){
      v.round=round
      assert.deepEqual(start(v).next(v),{kind:'end'})
    }
    return calls
  }
  const expected=run('first')
  assert.deepEqual(expected,[1,2,3])
  for(const mode of modes)assert.deepEqual(run(mode),expected)
})

const sealed=modes.every(m=>existsSync(join(trials.dir,m,'hard','summary.json')))
test('deduplicate both sealed hard books against the verified 64 open training assignments',
  {skip:!sealed&&'hard trials still in progress',timeout:180000},t=>{
    const key='7a941813ec089e815c5031e2904fd3f13a1556337f7ef3dab2dad26112ac52f1'
    const {key:stored,...previous}=read(join(duties,'recovery',key,'summary.json'))
    assert.equal(stored,key)
    assert.equal(digest(previous),key)
    assert.equal(previous.remaining.length,64)
    assert.deepEqual(previous.ids.filter(id=>!previous.recovered.includes(id)),previous.remaining)
    const solved=new Map()
    let reference
    for(const mode of modes){
      const db=trials.readTrial('hard',mode)
      reference??=db.plan
      assert.deepEqual({...db.plan,mode:reference.mode},reference)
      assert.equal(db.plan.source,previous.previous)
      assert.deepEqual(db.jobs.map(j=>j.id),previous.ids)
      assert.equal(db.jobs.length,69)
      for(const job of db.jobs){
        const {row}=trials.unpack(job)
        assert.deepEqual(row,db.rows[job.j])
        assert.equal(row.results.control.win,false)
        if(!row.results.trial.win)continue
        const list=solved.get(job.id)??[]
        list.push(mode)
        solved.set(job.id,list)
      }
      assert.deepEqual([...db.jobs].filter(j=>solved.get(j.id)?.includes(mode)).map(j=>j.id),db.summary.won)
    }
    const fresh=previous.remaining.filter(id=>solved.has(id))
    const old=previous.recovered.filter(id=>solved.has(id))
    const remaining=previous.remaining.filter(id=>!solved.has(id))
    assert.equal(fresh.length+old.length,solved.size)
    assert.equal(fresh.length+remaining.length,64)
    t.diagnostic(JSON.stringify({wins:Object.fromEntries(solved),old,fresh,remaining:remaining.length}))
  })
