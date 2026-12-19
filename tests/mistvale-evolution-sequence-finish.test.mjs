import assert from 'node:assert/strict'
import test from 'node:test'
import {join} from 'node:path'
import {read,digest} from '../scripts/mistvale-v13-auto-jobs.mjs'
import {packed} from '../scripts/mistvale-evolution-jobs.mjs'
import {home} from '../scripts/mistvale-evolution-sequence-hard-games.mjs'
import {selected} from '../scripts/mistvale-evolution-sequence-finish-formation.mjs'
import {surge} from '../scripts/mistvale-evolution-sequence-finish-group.mjs'

test('charge requires a legal group, sufficient unspent command and a living center',()=>{
  const M={v4Visible:t=>t,commandTypes:{charge:{cost:3}},recipients:(v,u)=>u===9?[9]:[]}
  const v={commands:[{points:3,used:false}]}
  assert.deepEqual(surge(M,v,9),{kind:'order',order:'charge',id:9})
  assert.equal(surge(M,v,8),undefined)
  v.commands[0].points=2
  assert.equal(surge(M,v,9),undefined)
  v.commands[0]={points:5,used:true}
  assert.equal(surge(M,v,9),undefined)
})
test('zero HP training leaves are required for a formation campaign',()=>{
  assert.throws(()=>selected('3'),assert.AssertionError)
  const {t,chosen}=selected('0')
  assert.equal(t.action.ids.length,3)
  assert.equal(t.down,6)
  assert.equal(t.total,720)
  assert.equal(chosen[0].hp,0)
})
test('sealed victory preserves the volley prefix and every selected action and has an independent repeat receipt',()=>{
  const {plan,t,chosen}=selected('0')
  const key='3021d08a03b6998664c010e1b94789dec7b502d2e193bbcffcc9f0bad95b2cbd',dir=join(home,key)
  const archive=read(join(dir,'plan.json'))
  assert.equal(key,digest(archive))
  const [task]=archive.targets
  const rowKey=digest([key,task])
  const ref=packed(join(home,plan.base,'volley-0','6-39.json.gz'))
  assert.equal(plan.link,ref.link)
  const {link,data,log}=packed(join(dir,task.arm,task.id+'.json.gz'))
  assert.equal(link,digest([rowKey,data,log]))
  assert.deepEqual(read(join(dir,'proof-'+task.arm+'-'+task.id+'.json')),{key:rowKey,link})
  const n=plan.mark.offset,line=[t.action.move,t.buff,...chosen[0].line]
  assert.deepEqual(data.trace.slice(0,n),ref.data.trace.slice(0,n))
  assert.deepEqual(data.trace.slice(n,n+line.length).map(t=>t[2]),line)
  assert.equal(data.result.winner,data.trace[n][0])
  assert.deepEqual(data.result.survivors,[0,0,16])
  assert.equal(data.result.rounds,46)
})
