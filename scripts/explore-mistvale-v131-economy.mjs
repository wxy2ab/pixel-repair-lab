// Paired development games. Every arm plays the same seat against V12.4.
// Usage: node scripts/explore-mistvale-v131-economy.mjs block count 3 --write
import './mistvale-v13-fast.mjs'
import {M} from './mistvale-v13-runtime.mjs'
import {maps} from './mistvale-v13-maps.mjs'
import {playFFA} from './mistvale-free-for-all.mjs'
import {batch,output,sha,src} from './mistvale-parallel.mjs'
import {workerData,isMainThread} from 'node:worker_threads'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
const file=new URL(import.meta.url)
const [block,count,workers]=isMainThread?process.argv.slice(2):workerData.split('/')
assert.ok(/^\d$/.test(block)&&Number.isInteger(+count)&&+count>0&&+count<=300)
const folder=new URL('../training/mistvale/q-v131/economy/',file)
const useArchive=process.argv.at(-1)==='--verify'&&isMainThread||!!workerData?.endsWith('/archive')
const code=useArchive?new URL('batch-'+block+'.js',folder):new URL('../games/mistvale/v131-economy.js',file)
await import(code)
const stamp=sha(src(file)+src(code))
const jobs=[]
if(isMainThread)for(let i=0;i<count;i++){
  const n=2+Math.floor(i/6)%3
  const [config]=maps('train',n,1,50000+i+300*block)
  config.seed=550000000+((+block*300+i)*379)%5000000
  const seat=(i+Math.floor(i/18))%n
  const race=(i+2*Math.floor(i/6))%6
  const rotation=(race+6-config.races[seat])%6
  config.races=config.races.map(r=>(r+rotation)%6)
  config.race=config.races[0]
  const cap=[2,3,2,3,1,2][(i+Math.floor(i/18))%6]
  config.townLimits={actions:cap,trade:1,...(cap===3?{train:1,craft:1,build:1}:{})}
  if(cap===1)config.fog='all'
  for(const arm of [-1,0,1])jobs.push({i,config,seat,arm})
}
function run({i,config,seat,arm}){
  const hash=createHash('sha256')
  const stats={draft:0,sales:0,laurel:0,attack:0,early:[]}
  let terrainHash
  const players=config.races.map((_,j)=>s=>{
    terrainHash??=sha(JSON.stringify(M.mapOf(s).tiles))
    if(j!==seat)return M.v12dTurn(s)
    if(s.round===4||s.round===8||s.round===12)stats.early.push([s.round,s.gold[0],M.income(s),s.units.filter(v=>!v.side).length])
    return arm<0?M.v13Turn(s):M.v131Economy(s,arm)
  })
  const result=playFFA(config,players,null,(s,j,a)=>{
    hash.update(JSON.stringify([j,s.round,a])+'\n')
    if(j!==seat)return
    stats.draft+=+(a.kind==='recruit')
    stats.attack+=+(a.kind==='attack')
    stats.laurel+=+(a.item==='laurel')
    stats.sales+=+(a.op==='sell')
    for(const [key,v] of Object.entries(config.townLimits))assert.ok(M.townCounts(s)[key]<=v)
  })
  return {i,config,seat,arm,stats,result,terrainHash,actionsSHA256:hash.digest('hex')}
}
const data=await batch(file,[block,count,stamp,useArchive?'archive':'live'].join('/'),jobs,run,workers)
if(data){
  const rows=data.map(v=>JSON.stringify(v)+'\n').join('')
  const wins=t=>t.filter(g=>g.seat===g.result.winner).length
  const panels=[-1,0,1].map(k=>{
    const part=data.filter(g=>g.arm===k)
    const group=key=>Object.fromEntries(Object.entries(Object.groupBy(part,key)).map(([k,v])=>[k,wins(v)+'/'+v.length]))
    return {k,wins:wins(part),caps:group(t=>t.config.townLimits.actions),sides:group(t=>t.config.sides),
      goal:group(t=>t.config.victory),race:group(t=>t.config.races[t.seat])}
  })
  const stem='batch-'+block
  output(new URL(stem+'.js',folder),src(code))
  output(new URL(stem+'.jsonl',folder),rows)
  output(new URL(stem+'.json',folder),JSON.stringify({stamp,count:+count,sha256:sha(rows),panels},null,2)+'\n')
  console.log(JSON.stringify(panels))
}
