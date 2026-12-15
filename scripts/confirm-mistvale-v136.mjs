// Safety confirmation on an independent rotation of 144 boards.
// Run base, safe and direct with 6 --write, then audit --write.
// --summary --verify reads all three panels and the audit without simulation.
import assert from 'node:assert/strict'
import {workerData} from 'node:worker_threads'
import {maps} from './mistvale-v131-maps.mjs'
import {match} from './arena-mistvale-v13.mjs'
import {playFFA} from './mistvale-free-for-all.mjs'
import {evaluate} from './mistvale-v13-arena-metrics.mjs'
import {oldMaps,compare} from './audit-mistvale-v136.mjs'
import {verifyGames} from './audit-mistvale-v135.mjs'
import {path,read,json,write,lines,digest,schedule,won,timeout} from './arena-mistvale-v136.mjs'
import {batch,output,sha,src} from './mistvale-parallel.mjs'
const file=new URL(import.meta.url)
const windowPolicy=new URL('../games/mistvale/v136-window.js',file)
const safety=new URL('../games/mistvale/v136-safety.js',file)
const worker=workerData?.startsWith('safety136/')
const names=['base','safe','direct']
const key=name=>'safety/'+name
const hash=name=>name==='base'?digest('base'):sha(digest('final')+src(windowPolicy)+src(safety))

// Match fresh's size, budget and fog rules with an unused test offset and
// a separate seed interval, including all seats of all six races.
export function jobs(){
  const start=1980,tasks=[]
  for(const n of [2,3,4]){
    for(const [i,c] of maps('test',n,48,start*12).entries()){
      const config={...c,seed:start*1e6+(n-2)*1e7+(i*5474291+3749297)%1e7}
      if(c.townLimits?.actions===1&&i>=12&&i%6!==2)config.fog=i%6===0?'off':'partial'
      for(let seat=0;seat<n;seat++)tasks.push({config,i,seat})
    }
  }
  assert.equal(tasks.length,432)
  return tasks
}
function inventory(){
  const seen=oldMaps()
  // The V13.6 historical, search and refinement records draw from panels
  // already in oldMaps. Add the two unseen sets and the direct test.
  for(const k of ['fresh','transfer'])verifyGames(read(k+'/base'),schedule(k),seen)
  verifyGames(read('direct/versus135'),schedule('check'),seen)
  return seen
}
function metadata(name,data,seen){
  const maps=verifyGames(data,jobs(),seen)
  assert.equal(maps,144)
  const direct=name==='direct'
  const active=data.filter(t=>Object.keys(t.actions).length).length
  if(name==='base')assert.equal(active,0)
  for(const t of data)assert.ok(Object.values(t.actions).every(n=>Number.isSafeInteger(n)&&n>0))
  return {id:key(name),challenger:name==='base'?'v135':'v136b',rival:direct?'v135':'v131',
    digest:hash(name),...(direct?{opponentDigest:digest('base')}:{}),sha:sha(lines(data)),maps,
    games:data.length,wins:data.filter(won).length,timeouts:data.filter(timeout).length,active}
}
function directReport(data){
  const report=evaluate(data)
  report.dusk2=evaluate(data.filter(t=>t.config.sides===2)).race1
  return Object.fromEntries(Object.entries(report).map(([k,v])=>{
    const {v124Wins:rivalWins,v124Seats:rivalSeats,v124Rate:rivalRate,...metrics}=v
    return [k,{...metrics,rivalWins,rivalSeats,rivalRate}]
  }))
}
export function audit(){
  const seen=inventory(),oldCount=seen.seeds.size,oldTerrains=seen.terrains.size
  const files={},panels={}
  for(const name of names){
    const k=key(name),data=read(k),meta=metadata(name,data,name==='base'?seen:null)
    assert.deepEqual(json(k),meta)
    assert.equal(sha(src(path(k+'.jsonl'))),meta.sha)
    files[name]=meta
    panels[name]=data
    if(name!=='base')for(const [i,t] of data.entries()){
      assert.equal(t.terrainHash,panels.base[i].terrainHash)
      assert.equal(t.openingHash,panels.base[i].openingHash)
    }
  }
  // Only the first two arms face the same opponent. Direct results have
  // their own matched-seat baseline from the other rotations of each board.
  return {oldCount,oldTerrains,files,control:compare(panels.safe,panels.base,'v131'),
    direct:{rival:'v135',report:directReport(panels.direct)}}
}
async function main(){
  const summary=process.argv.includes('--summary')
  const [name='audit',n]=worker?workerData.split('/').slice(1):process.argv.slice(2).filter(x=>!x.startsWith('--'))
  if(summary)assert.equal(process.argv.at(-1),'--verify')
  if(name==='audit'){
    const result=audit()
    write('safety/audit',result)
    console.log('Control',result.control.paired.all,'Direct',result.direct.report.all)
    return
  }
  assert.ok(names.includes(name))
  const {M}=await import('./mistvale-v136-runtime.mjs')
  if(name!=='base'){
    await import(windowPolicy)
    await import(safety)
  }
  const k=key(name),version=hash(name)
  function play(job){
    const actions={},track=tag=>actions[tag]=(actions[tag]??0)+1
    const api=Object.assign(Object.create(M),{
      v12dTurn:s=>name==='direct'?M.v135Turn(s):M.v131Turn(s),
      v13Turn:s=>name==='base'?M.v135Turn(s):M.v136bTurn(s,{...M.v136Model,track})
    })
    return {...match(job,{M:api,playFFA}),actions}
  }
  const data=summary?read(k):await batch(file,['safety136',name,n,version].join('/'),jobs(),play,n)
  if(!data)return
  const meta=metadata(name,data,inventory())
  assert.equal(meta.digest,version)
  output(path(k+'.jsonl'),lines(data))
  write(k,meta)
  console.log(meta)
}
if(import.meta.main||worker)await main()
