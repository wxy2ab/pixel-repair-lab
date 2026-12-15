// Same terrain, army and physical place in the turn order for every candidate.
// Only matched outcomes on training maps are visible to the fitter.
import './mistvale-v13-fast.mjs'
import {M} from './mistvale-v13-runtime.mjs'
import {playFFA} from './mistvale-free-for-all.mjs'
import {maps} from './mistvale-v13-maps.mjs'
import {batch,sha,src,output} from './mistvale-parallel.mjs'
import {isMainThread,workerData} from 'node:worker_threads'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
const [b,n,strategies,workers,preset='limited']=isMainThread?process.argv.slice(2):workerData.split('/')
const arms=strategies.split(',')
const root=new URL('../training/mistvale/q-v131/league/',import.meta.url)
const files={c:'cohort',e:'economy',a:'air',s:'screen',d:'rally',f:'flow',x:'muster'}
const codes={c:'Cohort',e:'Economy',a:'Air',s:'Screen',d:'Rally',f:'Flow',x:'Muster'}
const names=[...new Set(arms.map(x=>files[x[0]]).filter(Boolean))]
if(names.some(x=>['screen','rally','flow'].includes(x))&&!names.includes('cohort'))names.unshift('cohort')
if(names.includes('muster'))for(const k of ['cohort','flow','economy','air'])if(!names.includes(k))names.push(k)
let hash=''
for(const f of names){
  const url=new URL('../games/mistvale/v131-'+f+'.js',import.meta.url)
  await import(url.href)
  hash+=src(url)
}
const stamp=sha(hash)
const jobs=[]
if(isMainThread){
  assert.ok(Number.isInteger(+b)&&b>=0&&b<80&&n>0&&n<=5000)
  assert.ok(['limited','full','mixed','leaders','elite','adapt','weather','duel'].includes(preset))
  for(let i=0;i<n;i++){
    const sides=preset==='duel'?2:2+i%3,t=preset==='duel'?i:Math.floor(i/3)
    const [c]=maps('train',sides,1,30000+b*6000+t)
    const seed=560000000+b*1000000+i*7919%1000000
    const seat=(Math.floor(t/6)+t)%sides
    const rank=(Math.floor(t/2)+i)%4
    const config={...c,seed}
    if(preset==='full')delete config.townLimits
    else if(preset!=='mixed'||rank!==0){
      config.townLimits=rank===1?{actions:2,trade:1}:rank===2?{actions:3,trade:1,build:1,train:1,craft:1}:{actions:1,trade:1}
      if(rank===0||rank===3)config.fog='all'
      if(config.mode==='city'&&rank!==1)config.buildings=6
    }else delete config.townLimits
    if(preset==='leaders')config.victory='leaders'
    if(preset==='duel'){
      config.mode='war'
      config.victory='leaders'
      delete config.project
      delete config.buildings
      const j=(i+Math.floor(i/6))%6
      config.townLimits=j<3?{actions:1,trade:1}:j===4?{actions:2,trade:1}:
        {actions:3,trade:1,craft:1,train:1,build:1}
      config.fog=j<3?'all':['off','partial','all'][(i+Math.floor(i/12))%3]
      const shift=(i+Math.floor(i/12)-config.races[seat]+6)%6
      config.races=config.races.map(r=>(r+shift)%6)
      config.race=config.races[0]
    }
    if(['adapt','weather'].includes(preset)){
      // Rotate operating restrictions independently of the side count
      // and of the even/odd ordering of the original map generator.
      const j=(t+sides)%6
      config.fog=['all','partial','off','all','all','all'][(t+Math.floor(t/6)+sides)%6]
      config.townLimits=[{actions:2,trade:1},{actions:1,trade:1},{actions:3,trade:1,craft:1,train:1,build:1},
        {actions:2,trade:1,build:1},{actions:1,trade:1},{actions:3,trade:1,project:1}][j]
    }
    if(preset==='elite'||preset==='adapt'){
      const r=preset==='elite'?4+(t%2):4+((t+Math.floor(t/6)+sides)%2)
      const shift=(r-config.races[seat]+6)%6
      config.races=config.races.map(v=>(v+shift)%6)
      config.race=config.races[0]
    }
    for(const arm of arms)jobs.push({i,config,seat,arm})
  }
}
function run({i,config,seat,arm}){
  const hash=createHash('sha256'),turns=[],counts={}
  let terrainHash
  const players=config.races.map((_,j)=>s=>{
    terrainHash??=sha(JSON.stringify(M.mapOf(s).tiles))
    if(j!==seat)return M.v12dTurn(s)
    const v=arm==='prior'?M.v13Turn(s):arm==='same'?M.v12dTurn(s):
      arm==='p0'?M.v13SupplyTurn(s):arm==='p1'?M.v12Fortress(s,1):M['v131'+codes[arm[0]]](s,Number(arm.slice(1)))
    turns.push([s.round,s.gold[0],M.income(s,0),s.units.filter(u=>!u.side).length,s.units.filter(u=>!u.side&&u.branch).length,s.units.filter(u=>u.side).length,v.index])
    return v
  })
  const result=playFFA(config,players,null,(s,j,a)=>{
    hash.update(JSON.stringify([j,s.round,a])+'\n')
    if(j===seat){
      const k=a.kind==='economy'?a.op+'-'+a.type:a.kind
      counts[k]=(counts[k]||0)+1
    }
  })
  return {i,config,seat,arm,terrainHash,turns,counts,result,actionsSHA256:hash.digest('hex')}
}
const rows=await batch(new URL(import.meta.url),[b,n,strategies,workers,preset,stamp].join('/'),jobs,run,workers)
if(rows){
  const text=rows.map(r=>JSON.stringify(r)).join('\n')+'\n'
  const meta={b,n,strategies,preset,stamp,sha:sha(text)}
  output(new URL(b+'.jsonl',root),text)
  output(new URL(b+'.json',root),JSON.stringify(meta,null,2)+'\n')
  for(const arm of arms){
    const gs=rows.filter(t=>t.arm===arm),wins=g=>g.result.winner===g.seat
    const score=sel=>{const g=gs.filter(sel);return g.filter(wins).length+'/'+g.length}
    console.log(arm,score(()=>true),[2,3,4].map(k=>score(g=>g.config.sides===k)),['leaders','eliminate'].map(k=>score(g=>g.config.victory===k)),[1,2,3].map(k=>score(g=>g.config.townLimits?.actions===k)))
  }
}
