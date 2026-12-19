import test from 'node:test'
import assert from 'node:assert/strict'
import {selectWinners,schedule,summarize} from '../scripts/mistvale-evolution-rank-robust.mjs'

const map={id:'2-7',stage:2,i:7,index:0,group:'123',players:3,origin:'synthetic'}
function win(base,overrides={}){
  return {stage:2,i:7,players:3,seat:1,stream:0,combat:0xfffffffa,link:'proof-'+base,hash:'hash-'+base,
    program:{base},rounds:30,losses:2,actions:200,win:true,...overrides}
}
function fixture(a=win('flank'),b=win('shared',{rounds:20})){
  const row={...map,ranked:[a],random:[b],guided:[a]}
  const cert=[a,b].map(({hash,link,program,rounds,losses,actions},i)=>({
    stage:2,i:7,id:'2-7',origin:'synthetic',arm:i?'random':'ranked',hash,link,rounds,losses,actions,program
  }))
  return {row,cert}
}
function selected(...args){
  const {row,cert}=fixture(...args)
  return selectWinners([row],cert)
}
function database(){
  const task={stage:2,i:7,origin:map.origin}
  return {123:{tasks:[task],job:(i,program,stream)=>({task,program,stream})}}
}
function outcomes(maps){
  return schedule(maps,database()).map(({job:{stream,program},role,original})=>{
    const win=role==='primary'?stream<=52:role==='base'?stream===51||stream===53:true
    return {stage:2,i:7,players:3,seat:1,combat:(maps[0].combat+Math.imul(stream,0x9e3779b9))>>>0,
      stream,program,role,original,hash:role+'-'+stream,edits:role==='base'?0:1,
      win,timeout:!win&&stream===54,actions:10}
  })
}

test('choose the primary on source costs only and collapse repeated certified programs',()=>{
  for(const [a,b] of [
    [{rounds:31},{losses:90,actions:500}],
    [{losses:4},{actions:500}],
    [{actions:220},{}]
  ]){
    const [board]=selected(win('flank',a),win('shared',b))
    assert.deepEqual(board.winners.map(g=>g.arm),['random','ranked'])
  }
  assert.equal(selected(win('flank'),win('shared'))[0].winners[0].arm,'ranked')
  const {row,cert}=fixture()
  row.random[0].win=false
  assert.equal(selectWinners([row],cert.slice(0,1))[0].winners.length,1)
  assert.throws(()=>selectWinners([row],cert),/Unconfirmed/)
  row.ranked[0].stream=1
  assert.throws(()=>selectWinners([row],cert.slice(0,1)))
})

test('fixed fresh streams share a single paired baseline and never include stream zero',()=>{
  const maps=selected(),before=structuredClone(maps)
  const db=database(),jobs=schedule(maps,db)
  assert.deepEqual(jobs,schedule(maps,db))
  assert.deepEqual(maps,before)
  assert.equal(jobs.length,12)
  assert.deepEqual([...new Set(jobs.map(t=>t.job.stream))],[51,52,53,54])
  for(const group of Map.groupBy(jobs,t=>t.job.stream).values()){
    assert.deepEqual(group.map(t=>t.role),['base','primary','secondary'])
    assert.deepEqual(group.map(t=>t.job.program.base),['base','shared','flank'])
  }
  db[123].tasks[0].origin='another'
  assert.throws(()=>schedule(maps,db))
})

test('secondary victories cannot replace paired primary results or double-count the baseline',()=>{
  const maps=selected(),games=outcomes(maps)
  const r=summarize(maps,games)
  assert.equal(r.maps,1)
  assert.equal(r.games,12)
  assert.equal(r.actions,120)
  assert.deepEqual(r.primary,{pairs:4,baseWins:2,wins:2,gained:1,lost:1,net:0,sharedWins:1,neither:1,
    changed:4,baseTimeouts:1,timeouts:1})
  assert.equal(r.secondary.wins,4)
  assert.equal(r.secondary.gained,2)
  assert.equal(r.tied,1)
  assert.deepEqual(r.repeats,[0,0,1,0,0])
  assert.deepEqual(r.byPlayers[3],r.primary)
  maps[0].winners.pop()
  const solo=summarize(maps,outcomes(maps))
  assert.equal(solo.games,8)
  assert.equal(solo.secondary.pairs,0)
  assert.deepEqual(solo.primary,r.primary)
})

test('detect any missing, extra, mismatched or reassigned combat run',()=>{
  const maps=selected(),games=outcomes(maps)
  for(const patch of [{seat:2},{stream:0},{combat:0},{original:'wrong'},{role:'secondary'},
    {program:{base:'base'}},{timeout:true}]){
    const changed=structuredClone(games)
    Object.assign(changed[1],patch)
    assert.throws(()=>summarize(maps,changed))
  }
  assert.throws(()=>summarize(maps,games.slice(1)))
  assert.throws(()=>summarize(maps,[...games,games[0]]))
  games[0].edits=1
  assert.throws(()=>summarize(maps,games))
})
