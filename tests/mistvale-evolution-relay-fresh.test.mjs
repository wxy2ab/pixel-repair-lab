import test from 'node:test'
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {digest,read} from '../scripts/mistvale-v13-auto-jobs.mjs'
import {traceHash} from '../scripts/mistvale-evolution-rescue.mjs'
import {groupOf,validateRow,home} from '../scripts/mistvale-evolution-relay-fresh-source.mjs'
import {confirm,inventory,loadIndex,root} from '../scripts/mistvale-evolution-relay-fresh-index.mjs'

test('Only the assigned river search row and its original probe are eligible',()=>{
  for(const n of [0,8,'9','dev',9.5,Infinity])assert.throws(()=>groupOf(n))
  assert.equal(groupOf(9),'river-9')
  const job={config:{seed:123,sides:2},i:3,seat:0,rival:'previous'}
  const trace=[[0,1,{kind:'end'}]]
  const row={...job,trace,rootCost:{actions:1},root:{hash:traceHash(trace),win:false,winner:1},trials:[]}
  validateRow({...row,probe:row},job)
  const dev={...row,split:'dev'}
  assert.throws(()=>validateRow(dev,job))
  assert.throws(()=>validateRow({...row,probe:dev},job))
  assert.throws(()=>validateRow({...row,seat:1},job))
  assert.throws(()=>validateRow({...row,trace:[]},job))
  const wrong={...job,config:{seed:0x80000000}}
  assert.throws(()=>validateRow({...row,...wrong},wrong))
})

function fixture(){
  const tasks=[{stage:9,i:4}]
  const history=[30,32,25].map(rounds=>({program:{base:'shared'},stream:0,win:true,rounds,
    actions:234,losses:4,hash:digest([rounds]),link:digest(['link',rounds])}))
  const round={group:'river-9',step:3,games:[{history}]}
  const chosen=[history[0],history[2]]
  const games=chosen.map(({hash,link,rounds,actions,losses})=>({i:0,stage:9,map:4,hash,link,rounds,actions,losses}))
  const selection=digest(chosen.map(({link,program})=>({i:0,program,link})))
  const report={layer:'focus',group:'river-9',step:3,key:digest(round),verified:2,ids:['9-4'],
    improvements:1,actions:468,games,selection}
  return {report,round,tasks}
}
test('Cumulative confirmations retain the first win and strict improvements only',()=>{
  const {report,round,tasks}=fixture()
  assert.deepEqual(confirm(report,round,tasks),report.games)
  for(const change of [{key:'bad'},{games:report.games.slice(1)},{selection:'bad'},{verified:3},{layer:'search'}])
    assert.throws(()=>confirm({...report,...change},round,tasks))
  round.games[0].history[0].stream=1
  assert.throws(()=>confirm({...report,key:digest(round)},round,tasks))
})

test('A map counts once even after several improvements, exclusions never become wins',()=>{
  const make=i=>({id:'9-'+i,stage:9,i,origin:'source'+i,seed:i+1,terrain:'tile'+i,attempts:0,wins:[]})
  const {games}=fixture().report
  const records=[{...make(4),attempts:3,wins:games},make(5),{...make(6),excluded:true}]
  const page={stage:9,records}
  assert.deepEqual(inventory([page]),{total:{stages:1,tasks:3,excluded:1,attempts:3,solved:1,
    improvements:1,wins:2,actions:468,remaining:1},remaining:['9-5']})
  for(const k of ['seed','origin','terrain']){
    const copy=structuredClone(page)
    copy.records[1][k]=copy.records[0][k]
    assert.throws(()=>inventory([copy]),/Duplicate/)
  }
  for(const k of ['hash','link']){
    const copy=structuredClone(page)
    copy.records[0].wins[1][k]=copy.records[0].wins[0][k]
    assert.throws(()=>inventory([copy]),/Duplicate/)
  }
  assert.throws(()=>inventory([{...page,stage:10}]))
  records[0].excluded=true
  assert.throws(()=>inventory([page]))
})

test('Every published win has an exact archived confirmation and a local trajectory',
  {skip:!existsSync(join(root,'latest.json'))},()=>{
    const {pages,index}=loadIndex()
    const links=new Set()
    for(const page of pages){
      const path=join(home,'confirmed','focus',groupOf(page.stage),'round-'+page.step+'.json')
      const report=read(path)
      assert.equal(digest(report),page.proof)
      const wins=page.records.flatMap((t,i)=>t.wins.map(w=>{
        assert.ok(!links.has(w.link))
        links.add(w.link)
        assert.match(w.path,new RegExp('^games/'+t.id+'/[a-f0-9]{64}\\.json\\.gz$'))
        assert.ok(existsSync(join(home,w.path)))
        const {hash,link,rounds,losses,actions}=w
        return {i,stage:t.stage,map:t.i,hash,link,rounds,losses,actions}
      }))
      assert.deepEqual(wins,report.games)
    }
    assert.equal(links.size,index.total.wins)
  })
