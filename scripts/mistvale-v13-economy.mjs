// Development rollouts against V12.4. This stratum is never a blind test.
import {M} from './mistvale-v12d-runtime.mjs'
import {batch,output,sha,src} from './mistvale-parallel.mjs'
import {workerData} from 'node:worker_threads'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
const file=new URL(import.meta.url),policy=new URL('../games/mistvale/v13-economy.js',file)
await import(policy)
const [mode,block]=(workerData??process.argv.slice(2,4).join('/')).split('/')
const solo=mode==='duel'
assert.ok(['duel','multi'].includes(mode))
assert.ok(/^[0-9]$/.test(block))
const arena=await import(solo?'./mistvale-league.mjs':'./mistvale-free-for-all.mjs')
const play=arena.playLeague??arena.playFFA
const jobs=[]
for(let i=0;i<(solo?48:12);i++){
  const j=i+Number(block)*(solo?48:12)
  const seed=400000000+(solo?0:500000)+j*379
  const race=j%6
  const sides=solo?2:3+j%2
  const races=Array.from({length:sides},(_,k)=>(race+k*(Math.floor(j/6)%2?5:1))%6)
  const caps=[null,{actions:1,trade:1},{actions:2,trade:1},{actions:1,trade:1}]
  const cap=caps[(j+Math.floor(j/6))%4]
  if(solo&&Number(block)>=2&&cap)continue
  const city=!solo&&j%4<2
  const config={seed,size:3+Math.floor(j/3)%2,fog:['all','all','off','all','partial'][j%5],
    richness:1+(j+Math.floor(j/6))%3,...(cap?{townLimits:cap}:{}),
    ...(solo?{race,opponent:(race+1+Math.floor(j/6)%5)%6}:
      {races,sides,victory:Math.floor(j/2)%2?'leaders':'eliminate',mode:city?'city':'war',
        ...(city?{project:j%3?'trade':'beacon',buildings:4}:{})})}
  for(let seat=0;seat<sides;seat++)jobs.push({config,seat})
}
function run({config,seat}){
  const players=Array.from({length:config.sides??2},(_,i)=>s=>i===seat?M.v13SupplyTurn(s):M.v12dTurn(s))
  const trace=createHash('sha256'),stats={draft:0,wind:0,horn:0,trade:0,firstHit:null}
  const result=play(config,players,null,(s,i,a)=>{
    trace.update(JSON.stringify([s.round,i,a])+'\n')
    if(i!==seat)return
    stats.draft+=+(a.kind==='recruit')
    stats.wind+=+(a.item==='tailwind')
    stats.horn+=+(a.item==='skyhorn')
    stats.trade+=+(['buy','sell'].includes(a.op))
    if(a.kind==='attack')stats.firstHit??=s.round
  })
  return {config,seat,stats,result,actionsSHA256:trace.digest('hex')}
}
const stamp=mode+'/'+block+'/'+sha(src(file)+src(policy))
const data=await batch(file,stamp,jobs,run,process.argv[4])
if(data){
  const dir=new URL('../training/mistvale/q-v13/economy/',file)
  const wins=t=>t.filter(r=>r.result.winner===r.seat).length
  const report=groups=>Object.fromEntries(Object.entries(groups).map(([g,t])=>[g,wins(t)+'/'+t.length]))
  console.log('V13',wins(data),'/',data.length,'draw',data.filter(r=>r.result.winner===null).length)
  console.log('caps',report(Object.groupBy(data,r=>r.config.townLimits?.actions??0)))
  console.log('sides',report(Object.groupBy(data,r=>r.config.sides??2)))
  console.log('races',report(Object.groupBy(data,({config:c,seat})=>(c.races??[c.race,c.opponent])[seat])))
  const name=mode+'-'+block
  const records=data.map(t=>JSON.stringify(t)+'\n').join('')
  if(process.argv.at(-1)!=='--dev'){
    output(new URL(name+'.jsonl',dir),records)
    output(new URL(name+'.json',dir),JSON.stringify({stamp,sha256:sha(records),count:data.length,wins:wins(data)},null,2)+'\n')
  }
}
