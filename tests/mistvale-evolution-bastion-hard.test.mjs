import test from 'node:test'
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {read,digest} from '../scripts/mistvale-v13-auto-jobs.mjs'
import {intervention} from '../scripts/mistvale-evolution-bastion-hard-build.mjs'
import {provision} from '../scripts/mistvale-evolution-bastion-hard-stock.mjs'
import {home,previous} from '../scripts/mistvale-evolution-bastion-hard-source.mjs'
import {archive} from '../scripts/mistvale-evolution-bastion-hard-archive.mjs'

test('只接管一次直接可建的指令，随后从实际新局面继续原指挥',()=>{
  const log=[],events=[],frames=[]
  const M={v4Visible:v=>v,v11Orders:{build:(s,t,n)=>s.offer}}
  const offer={kind:'economy',op:'build',type:'sanctum'}
  const end={kind:'end'},ctx={notify:e=>events.push(e)}
  const old=v=>{frames.push(v);return {next:()=>end}}
  const drive=intervention(M,ctx,old,2,{site:'sanctum'},log)
  for(const v of [{round:1,eco:{},offer},{round:2,offer},
    {round:2,eco:{},offer:{...offer,op:'buy'}},{round:2,eco:{},offer:{...offer,type:'mill'}}])
    assert.equal(drive(v).next(),end)
  const t=drive({round:2,eco:{},offer})
  assert.equal(t.next(),offer)
  assert.equal(frames.length,4)
  const fresh={round:2,eco:{},gold:[1]}
  assert.equal(t.next(fresh),end)
  assert.equal(frames.at(-1),fresh)
  assert.deepEqual(log,events)
  assert.equal(log.length,1)
})
test('既有英灵殿阻止后续风行香投资',()=>{
  const s={round:18,eco:{sites:[{side:0,type:'sanctum',level:2,branch:2}]}}
  const M={v11Orders:{build:assert.fail,craft:assert.fail}}
  assert.equal(provision(M,s,{fund:8,stock:1}),undefined)
})
test('训练增量核验两席、完整前缀、单动作对照、原生证据及同轨迹去重',()=>{
  const {key,body}=archive(true)
  assert.equal(key,'1a54d4084df66ab54a535a252c22a79fd29d01f5f0835928ce6501969a693a14')
  assert.equal(body.previous,previous)
  assert.deepEqual(body.training,{total:1024,before:1014,after:1016})
  assert.deepEqual(body.added.toSorted(),['1-74','7-26'])
  assert.equal(body.attempts.length,23)
  assert.equal(body.extra.length,2)
  const won=body.attempts.filter(t=>t.result.win)
  assert.equal(won.length,3)
  for(const t of won)assert.equal(t.controlled,1)
  const d=join(home,'replay','759f860c3f2793e789e12fadaeead3d30c2950156eedfa8ad50117f827aec570')
  const rows=read(join(d,'rows.json'))
  assert.equal(read(join(d,'summary.json')).hash,digest(rows))
  const a=rows.filter(t=>t.seat===t.winner)
  assert.equal(a.length,3)
  for(const row of a){
    const replay=read(join(d,row.id+'-'+row.label+'.json'))
    assert.equal(digest(replay),row.hash)
    assert.deepEqual(replay.winds,[])
    assert.deepEqual([row.first,row.rounds],row.id==='1-74'?[34,52]:[98,35])
  }
})
