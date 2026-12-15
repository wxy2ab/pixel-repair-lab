import './mistvale-v13-fast.mjs'
import {M} from './mistvale-v12d-runtime.mjs'
import {playFFA} from './mistvale-free-for-all.mjs'
import {batch,output,src,sha} from './mistvale-parallel.mjs'
import {workerData} from 'node:worker_threads'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
const file=new URL(import.meta.url),policy=new URL('../games/mistvale/v13-siege.js',file)
await import(policy)
const block=Number(workerData?.split('/')[0]??process.argv[2])
assert.ok(Number.isInteger(block)&&block>=0&&block<=9)
const jobs=[]
for(let j=0;j<12;j++){
  const i=block*12+j,n=3+j%2
  const seed=410000000+28319*i
  const races=Array.from({length:n},(_,k)=>(Math.floor(i/2)+k*(block%2?5:1))%6)
  const city=(Math.floor(i/2)+block)%2
  const config={seed,races,sides:n,size:3+(Math.floor(i/4)+block)%2,
    richness:1+((Math.floor(i/2)+i+block+j)%3),fog:['all','partial','off','all'][(Math.floor(i/2)+block)%4],
    victory:'leaders',mode:city?'city':'war',...(city?{buildings:6,project:['trade','beacon','either'][(Math.floor(i/2)+block)%3]}:{})}
  for(let seat=0;seat<n;seat++)jobs.push({config,seat})
}
const stamp=block+'/'+sha(src(file)+src(policy))
const run=({config,seat})=>{
  const trace=createHash('sha256'),stats={first:null,horn:0,elixir:0,attacks:0}
  const result=playFFA(config,config.races.map((_,i)=>s=>i===seat?M.v13Siege(s):M.v12dTurn(s)),null,(s,i,a)=>{
    trace.update(JSON.stringify([i,s.round,a])+'\n')
    if(i!==seat)return
    if(a.kind==='attack'){stats.attacks++;stats.first??=s.round}
    stats.horn+=+(a.item==='skyhorn')
    stats.elixir+=+(a.item==='elixir')
  })
  return {config,seat,stats,result,actionsSHA256:trace.digest('hex')}
}
const data=await batch(file,stamp,jobs,run,process.argv[3])
if(data){
  const wins=g=>g.filter(r=>r.result.winner===r.seat).length
  const rows=data.map(t=>JSON.stringify(t)+'\n').join('')
  const base=new URL('../training/mistvale/q-v13/siege/',file)
  const key='block-'+block+'-v13-siege'
  output(new URL(key+'.jsonl',base),rows)
  output(new URL(key+'.json',base),JSON.stringify({stamp,sha256:sha(rows),count:data.length,wins:wins(data)},null,2)+'\n')
  console.log('Total',wins(data),data.length)
  for(const [k,g] of Object.entries(Object.groupBy(data,r=>r.config.mode+r.config.sides)))console.log(k,wins(g),g.length)
}
