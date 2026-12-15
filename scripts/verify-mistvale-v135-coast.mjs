// Independent, targeted confirmation of the changed opening. Not pooled
// with full rotations. An unchanged budget/fog cell is not an exposure.
import assert from 'node:assert/strict'
import {path,read,policyDigest} from './arena-mistvale-v135.mjs'
import {oldMaps} from './audit-mistvale-v135.mjs'
import {maps} from './mistvale-v131-maps.mjs'
import {workerData} from 'node:worker_threads'
import {batch,sha,src,output} from './mistvale-parallel.mjs'
import {match} from './arena-mistvale-v13.mjs'
import {playFFA} from './mistvale-free-for-all.mjs'
const file=new URL(import.meta.url)
const test=workerData?workerData.startsWith('test135/'):process.argv.includes('--test')
const {M,core}=await import(test?'./mistvale-v135-air.mjs':'./mistvale-v135-candidate.mjs')
const start=test?1650:1610
const jobs=[]
for(const [i,c] of maps('test',4,144,start*12).entries()){
  const seat=(i+Math.floor(i/6))%4
  const races=c.races.map(r=>(r+4-c.races[seat]+6)%6)
  const config={...c,seed:start*1e6+(i*5732957+1824347)%10000000,races,race:races[0]}
  const plan=M.v131Pick(M.v131Inputs({...config,race:4}),M.v131Model.choice)
  if(!['x1','x3'].includes(plan))continue
  for(const rival of ['v131','v124'])for(const mode of ['core','release'])jobs.push({i,config,seat,rival,mode})
  if(jobs.length===192)break
}
assert.equal(jobs.length,192)
function run({i,config,seat,rival,mode}){
  const api=Object.assign(Object.create(M),{
    v12dTurn:s=>rival==='v131'?M.v131Turn(s):M.v12dTurn(s),
    v13Turn:s=>{
      assert.notEqual(M.v135Coast(s),M.v135Model)
      return mode==='core'?core(s):M.v135Turn(s)
    }})
  return {...match({i,config,seat},{M:api,playFFA}),rival,mode}
}
const digest=sha(src(file)+policyDigest('final',test?true:'reserve'))
const summary=process.argv.includes('--summary')
const key=test?'coast/holdout':'coast/confirm'
const games=summary?read(key):await batch(file,(test?'test135/':'coast135/')+digest,jobs,run,process.argv[2])
if(games){
  const old=oldMaps()
  if(test)for(const t of read('coast/confirm')){
    old.seeds.add(t.config.seed)
    old.terrains.add(t.terrainHash)
  }
  for(const k of ['fresh','transfer'])for(const t of read(k+'/v134')){
    old.seeds.add(t.config.seed)
    old.terrains.add(t.terrainHash)
  }
  assert.equal(games.length,jobs.length)
  for(const [i,t] of games.entries()){
    for(const k of Object.keys(jobs[i]))assert.deepEqual(t[k],jobs[i][k])
    if(i%4===0){
      assert.ok(!old.seeds.has(t.config.seed)&&!old.terrains.has(t.terrainHash))
      old.seeds.add(t.config.seed)
      old.terrains.add(t.terrainHash)
    }
    assert.equal(t.openingHash,games[i-i%4].openingHash)
    assert.equal(t.terrainHash,games[i-i%4].terrainHash)
  }
  const won=t=>t.result.winner===t.seat,timed=t=>t.result.reason==='timeout'
  const scores={}
  for(const rival of ['v131','v124']){
    const take=mode=>games.filter(t=>t.mode===mode&&t.rival===rival)
    const a=take('release'),b=take('core')
    scores[rival]={n:a.length,priorWins:b.filter(won).length,wins:a.filter(won).length,
      priorTimeouts:b.filter(timed).length,timeouts:a.filter(timed).length,
      gained:a.filter((t,i)=>won(t)&&!won(b[i])).length,lost:a.filter((t,i)=>!won(t)&&won(b[i])).length}
  }
  const lines=games.map(t=>JSON.stringify(t)+'\n').join('')
  output(path(key+'.jsonl'),lines)
  output(path(key+'.json'),JSON.stringify({digest,sha:sha(lines),scores},null,2)+'\n')
  console.log(scores)
}
