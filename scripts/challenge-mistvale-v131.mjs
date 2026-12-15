// Secondary experiment. Reuse the same 24 boards in all nine conditions.
// Never pool repeated versions of a board with the held-out arena.
import assert from 'node:assert/strict'
import {M,dir} from './mistvale-v131-runtime.mjs'
import {playFFA} from './mistvale-free-for-all.mjs'
import {match} from './arena-mistvale-v131.mjs'
import {batch,output,rows,sha,src} from './mistvale-parallel.mjs'

const [cmd='play',threads]=process.argv.slice(2)
const file=new URL(import.meta.url)
const dest=ext=>new URL('arena/duel-challenge.'+ext,dir)
const model=sha(src(new URL('../games/mistvale/v131-weights.js',file)))
const jobs=[]
for(let i=0;i<24;i++){
  const block=Math.floor(i/6),race=i%6
  const map={seed:750000001+357197*i,sides:2,race,races:[race,(race+1+block)%6],
    mode:'war',victory:'leaders',size:3+(i+block)%2,richness:1+(race+block)%3}
  for(const fog of ['all','partial','off'])for(const actions of [1,2,3]){
    const config={...map,fog,townLimits:{actions,trade:1,...(actions===3?{train:1,build:1,craft:1}:{})}}
    for(const seat of [0,1])jobs.push({i,config,seat})
  }
}
function summarize(data){
  const terrain=new Map()
  assert.equal(data.length,jobs.length)
  for(const [j,t] of data.entries()){
    const {i,config,seat,terrainHash,result}=t
    assert.deepEqual({i,config,seat},jobs[j])
    assert.equal(t.openingHash,data[j-seat].openingHash)
    assert.match(t.actionsSHA256,/^[0-9a-f]{64}$/)
    if(!terrain.has(i))terrain.set(i,terrainHash)
    assert.equal(terrain.get(i),terrainHash)
    assert.ok(result.winner===null?['timeout','draw'].includes(result.reason):
      [0,1].includes(result.winner)&&result.reason==='expedition')
  }
  assert.equal(new Set(terrain.values()).size,24)
  const tally=a=>({games:a.length,wins:a.filter(g=>g.result.winner===g.seat).length,
    losses:a.filter(t=>t.result.winner===1-t.seat).length,timeouts:a.filter(g=>g.result.reason==='timeout').length})
  const cells=Object.groupBy(data,t=>t.config.fog+'/'+t.config.townLimits.actions)
  const report=Object.fromEntries(Object.entries(cells).map(([key,a])=>{
    assert.equal(a.length,48)
    return [key,{...tally(a),first:tally(a.filter(g=>g.seat===0)),second:tally(a.filter(g=>g.seat===1))}]
  }))
  return {maps:terrain.size,model,all:tally(data),report}
}
const lines=data=>data.map(g=>JSON.stringify(g)+'\n').join('')
if(cmd==='summary')assert.equal(process.argv.at(-1),'--verify')
else assert.equal(cmd,'play')
const data=cmd==='summary'?rows(dest('jsonl')):
  await batch(file,'duel-challenge/'+model,jobs,job=>match(job,{M,playFFA}),threads)
if(data){
  const summary=summarize(data),text=lines(data)
  output(dest('jsonl'),text)
  output(dest('json'),JSON.stringify({...summary,sha:sha(text)},null,2)+'\n')
  console.log(summary.all)
  for(const [k,t] of Object.entries(summary.report))console.log(k,t.wins,t.losses,t.timeouts)
}
