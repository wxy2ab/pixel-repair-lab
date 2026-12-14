// Read-only integrity checks on results. No learning or action selection.
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {gunzipSync} from 'node:zlib'
import {M,dir} from './mistvale-v4-runtime.mjs'
await import('../games/mistvale/v4-weights.js')
await import('../games/mistvale/v4-fog-weights.js')
const digest=value=>createHash('sha256').update(JSON.stringify(value)).digest('hex')
const json=name=>JSON.parse(readFileSync(new URL(name+'.json',dir)))
const seen=new Set(),seeds=new Set()
function isolate(row){
  assert.equal(row.meta.seed,561000000+row.index)
  assert.ok(!seen.has(row.index)&&!seeds.has(row.meta.seed))
  seen.add(row.index)
  seeds.add(row.meta.seed)
}
const training={maps:0,attempts:0,turns:0,commands:0,solved:0,bestDecisive:0,improvedWin:0,betterSuffix:0}
for(const [name,start,dev,select,model] of [['',0,2000,4000,M.v4Model],['fog-',6000,8000,9000,M.v4Fog]]){
  const fit=json(name+'fit'),selection=json(name+'selection'),hash=createHash('sha256')
  assert.equal(fit.modelSHA256,digest(model))
  for(const key of Object.keys(training))training[key]+=fit.train[key]
  for(const [offset,group] of [[start,fit.train],[dev,fit.dev]]){
    let attempts=0,solved=0,bestDecisive=0
    for(let i=0;i<group.maps;i++){
      const data=gunzipSync(readFileSync(new URL('lesson-'+(offset+i)+'.json.gz',dir)))
      hash.update(data)
      const row=JSON.parse(data)
      assert.equal(row.index,offset+i)
      isolate(row)
      const best=row.trials[row.best]
      assert.equal(best.score,Math.max(...row.trials.map(t=>t.score)))
      attempts+=row.trials.length
      solved+=best.won
      bestDecisive+=best.decisive
    }
    assert.deepEqual([attempts,solved,bestDecisive],[group.attempts,group.solved,group.bestDecisive])
  }
  assert.equal(hash.digest('hex'),fit.dataSHA256)
  for(const [i,row] of selection.rows.entries()){assert.equal(row.index,select+i);isolate(row)}
  for(const [key,sums] of Object.entries(selection.scores)){
    const games=selection.rows.map(r=>r[key])
    assert.equal(games.filter(t=>t.won).length,sums.wins)
    assert.equal(games.filter(t=>t.decisive).length,sums.decisive)
  }
}
const test=json('benchmark')
assert.ok(!seeds.has(test.seed))
assert.equal(test.difficulty,1)
assert.equal(test.modelSHA256,digest([M.v4Model,M.v4Fog]))
const hash=createHash('sha256')
for(const name of ['engine','v4-command','v4-policy','v4-weights','v4-fog-weights']){
  hash.update(readFileSync(new URL('../games/mistvale/'+name+'.js',import.meta.url),'utf8').replaceAll('\r\n','\n'))
}
assert.equal(test.policySHA256,hash.digest('hex'))
assert.equal(test.rows.length,72)
const books=['classic','tide','grove','forge','sky','dusk']
const report={training,totalGenerated:seen.size,decisions:0,simulations:0,simulatedCommands:0,
  campaigns:{},losses:[],rescued:[],regressions:[]}
function check(row,g){
  assert.ok(g.rounds>=1&&g.rounds<=row.limit&&g.commands>=1)
  assert.equal(g.decisive,g.won&&g.rounds*5<=row.limit*2&&g.casualties<=1&&g.lordHP>=.75)
}
for(const id of [...books,'total']){
  const rows=id==='total'?test.rows:test.rows.filter(r=>r.suite===id)
  const record=id==='total'?test:test.groups[id]
  assert.equal(rows.length,id==='total'?72:12)
  for(const name of ['ordinary','super','v4']){
    const games=rows.map(r=>r[name]),r=record.scores[name]
    for(const [i,g] of games.entries())check(rows[i],g)
    assert.equal(r.wins,games.filter(g=>g.won).length)
    assert.equal(r.decisive,games.filter(g=>g.decisive).length)
    assert.equal(r.casualties,games.reduce((n,g)=>n+g.casualties,0))
  }
  if(id==='total')continue
  const route=test.routes.find(r=>r.suite===id)
  assert.equal(route.cleared,route.games.filter(g=>g.won).length)
  assert.equal(route.games.length,route.cleared+Number(!route.won))
  assert.equal(route.won,route.cleared===12)
  for(const [i,g] of route.games.entries()){
    assert.equal(g.chapter,i+1)
    assert.equal(g.won,i<route.cleared)
    check(g,g)
  }
  report.campaigns[id]={won:record.scores.v4.wins,decisive:record.scores.v4.decisive,
    streak:route.cleared,routeDecisive:route.games.filter(g=>g.decisive).length}
  for(const [i,row] of rows.entries()){
    assert.equal(row.chapter,i+1)
    const g=row.v4,title=row.title?.zh??row.title
    const mission={suite:id,chapter:i+1,title}
    assert.ok(g.decisions.length>0&&g.decisions.length<=g.rounds)
    for(const [mode,variant,n,c] of g.decisions){
      assert.ok(M.v4Names[mode]&&Number.isInteger(variant)&&n>=0&&c>=n)
      report.decisions++
      report.simulations+=n
      report.simulatedCommands+=c
    }
    if(!g.won)report.losses.push({...mission,reason:g.reason,round:g.rounds,progress:g.progress})
    if(!g.won&&row.super.won)report.regressions.push(mission)
    if(g.won&&!row.super.won)report.rescued.push(mission)
  }
}
const stability=json('stability'),regression=json('public-hints')
for(const extra of [stability,regression]){
  assert.equal(extra.difficulty,test.difficulty)
  assert.equal(extra.modelSHA256,test.modelSHA256)
  assert.equal(extra.policySHA256,test.policySHA256)
}
const attempts=[test,...stability.trials]
assert.equal(attempts.length,3)
assert.equal(new Set(attempts.map(r=>r.seed)).size,3)
const hist={won:[0,0,0,0],decisive:[0,0,0,0]}
for(const [i,r] of test.rows.entries()){
  const a=attempts.map(t=>t.rows[i])
  for(const row of a){
    assert.equal(row.suite,r.suite)
    assert.equal(row.chapter,r.chapter)
    check(row,row.v4)
  }
  for(const key of Object.keys(hist))hist[key][a.filter(g=>g.v4[key]).length]++
}
const weighted=count=>count.reduce((n,num,i)=>n+num*i,0)
assert.deepEqual(stability.scores,{attempts:216,wins:weighted(hist.won),decisive:weighted(hist.decisive),
  alwaysWon:hist.won[3],alwaysDecisive:hist.decisive[3],neverWon:hist.won[0]})
report.frequency=hist
const rerun=regression.rows.filter(r=>r.stream===test.seed)
assert.equal(rerun.length,72)
const changed=[]
for(const [i,r] of rerun.entries()){
  check(r,r.v4)
  const prior=test.rows[i]
  assert.equal(prior.chapter,r.chapter)
  assert.equal(prior.suite,r.suite)
  if(JSON.stringify(prior.v4)!==JSON.stringify(r.v4)){
    const s=M.startBook(r.suite,r.chapter-1,test.difficulty,test.seed)
    assert.equal(M.bookOf(s)?.copyHints?.(s,{}),true)
    changed.push({suite:r.suite,chapter:r.chapter})
  }
}
assert.equal(regression.scores.wins,rerun.filter(r=>r.v4.won).length)
assert.equal(regression.scores.decisive,rerun.filter(r=>r.v4.decisive).length)
report.regression={...regression.scores,changed}
const file=new URL('audit.json',dir),text=JSON.stringify(report,null,2)+'\n'
if(process.argv.includes('--verify'))assert.equal(readFileSync(file,'utf8').replaceAll('\r\n','\n'),text)
else if(process.argv.includes('--write'))writeFileSync(file,text)
console.log('V4',report.training.attempts,'training games;',report.totalGenerated,'distinct generated maps')
console.log('Frozen test',test.n,'chapters',report.decisions,'turns',report.simulations,'simulations')
console.log(test.scores.v4.wins,'wins',test.scores.v4.decisive,'decisive wins')
