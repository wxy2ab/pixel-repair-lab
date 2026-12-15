// Independent parameter search on training terrain only.
import {M} from './mistvale-v13-runtime.mjs'
import {maps} from './mistvale-v13-maps.mjs'
import {playFFA} from './mistvale-free-for-all.mjs'
import {batch,output,sha,src} from './mistvale-parallel.mjs'
import {isMainThread,workerData} from 'node:worker_threads'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'

const [part,count,arms,n]=isMainThread?process.argv.slice(2):workerData.split('/')
assert.ok(+part>=0&&+part<50&&+count>0&&+count<=10000)
const file=new URL('../training/mistvale/q-v131/air/',import.meta.url)
const archive=isMainThread?process.argv.at(-1)==='--verify':workerData.endsWith('/saved')
const snapshot=new URL(part+'.js',file)
const code=archive?snapshot:new URL('../games/mistvale/v131-air.js',import.meta.url)
await import(code)
const source=src(code),stamp=sha(source)
const rows=[]
if(isMainThread){
  for(let i=0;i<+count;i++){
    const sides=2+Math.floor(i/2)%3,seat=Math.floor(i/6)%sides
    const [config]=maps('train',sides,1,7000+Number(part)*200+Math.floor(i/6)*2+i%2)
    config.seed=555000000+100000*part+i*7
    const race=+part>=3?(Math.floor(i/6)+i%2+Math.floor(i/2)%3)%6:(Math.floor(i/6)+i)%2?4:5
    const x=config.races.indexOf(race)
    if(x>=0)config.races[x]=config.races[seat]
    config.races[seat]=race
    config.race=config.races[0]
    if(i%2)config.townLimits=Math.floor(i/6)%2?{actions:2,trade:1}:{actions:3,trade:1,train:1,build:1,craft:1}
    for(const k of arms.split(','))rows.push({i,config,seat,k:+k})
  }
}
function run({config,seat,k,i}){
  const h=createHash('sha256')
  let terrainHash,graduations=0,wreaths=0,hires=0
  const result=playFFA(config,config.races.map((_,j)=>s=>{
    terrainHash??=sha(JSON.stringify(M.mapOf(s).tiles))
    return seat!==j?M.v12dTurn(s):k<0?M.v13Turn(s):M.v131Air(s,k)
  }),null,(s,j,a)=>{
    h.update(JSON.stringify([j,s.round,a])+'\n')
    if(j!==seat)return
    graduations+=+(a.kind==='promote')
    wreaths+=+(a.kind==='use'&&a.item==='laurel')
    hires+=+(a.kind==='recruit')
  })
  return {i,config,seat,k,terrainHash,graduations,wreaths,hires,result,actionsSHA256:h.digest('hex')}
}
const data=await batch(new URL(import.meta.url),[part,count,arms,n,stamp,archive?'saved':'live'].join('/'),rows,run,n)
if(data){
  const text=data.map(a=>JSON.stringify(a)).join('\n')+'\n'
  const meta={part,count,arms,stamp,sha:sha(text)}
  output(snapshot,source)
  output(new URL(part+'.jsonl',file),text)
  output(new URL(part+'.json',file),JSON.stringify(meta,null,2)+'\n')
  for(const arm of arms.split(',')){
    const f=data.filter(v=>v.k===+arm),wins=f.filter(v=>v.result.winner===v.seat)
    console.log(arm,wins.length+'/'+f.length,'won by race',wins.map(v=>v.config.races[v.seat]).join(''),'promotions',f.reduce((a,b)=>a+b.graduations,0),'wreaths',f.reduce((a,b)=>a+b.wreaths,0))
  }
}
