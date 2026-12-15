// Counterfactual tactical rollouts. One synthetic map per row, all six
// factions. The public decision never observes the rollout streams.
import './mistvale-v13-fast.mjs'
import {M} from './mistvale-v12d-runtime.mjs'
await import('../games/mistvale/v13-search.js')
import {batch,output,sha,src} from './mistvale-parallel.mjs'
import {isMainThread,workerData} from 'node:worker_threads'
import {gzipSync,gunzipSync} from 'node:zlib'
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import assert from 'node:assert/strict'
const root=new URL('../training/mistvale/q-v13/micro/',import.meta.url)
const [stage,count,n,mode]=isMainThread?process.argv.slice(2):workerData.split('/')
const level=['plain','terrain','squad'].indexOf(stage),{lanes,encode}=M.v13Search
assert.ok(level>=0&&Number.isInteger(+count)&&+count>0&&+count<1000000)
const roll=seed=>m=>Math.floor(((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)*m)
const gear=['prism','cloak','boots','keenlens','lamellar','unityseal','moonquartz']
const scenario=M.scenarioMap
let map
M.scenarioMap=s=>s.chapter===999?map:scenario(s)
function board(seed){
  const r=roll(Math.imul(seed,2654435761)),w=[7,10,15][level],h=[6,8,11][level]
  const palette=level?['...fhhr.','..vfffhr','..hfbwwr','..rccvfh'][r(4)]:'........'
  const grid=Array.from({length:h},()=>Array.from({length:w},()=>palette[r(palette.length)]))
  const spawns=[],races=[r(6),r(6)]
  for(const side of [0,1]){
    const army=M.rosterFor(races[side]),n=level===2?4+r(3):2+level
    for(let i=0;i<n;i++){
      const type=i?army[r(army.length)]:'leader'
      const col=1+(i?1+r(1+level*2):0)
      const x=side?w-1-col:col,y=i===0?Math.floor(h/2):i===1?Math.floor(h/2)-1:i===2?Math.floor(h/2)+1:i===3?2:i===4?h-3:1
      grid[y][x]=i?'.':'k'
      spawns.push({type,side,x,y,z:0,branch:level&&i&&r(4)===0?1+r(2):0})
    }
  }
  const tiles=grid.map(row=>row.join(''))
  map={w,h,tiles,layers:[{w,h,tiles,z:0}],mission:'commander',limit:8,spawns,
    loot:[],veterans:[],recruits:[],gold:[0,0],portals:[],treasure:{x:0,y:0,z:0,item:'crown'}}
  const s={chapter:999,atlas:3,units:[],gold:[0,0],villages:{},nextId:1,phase:'playing',
    reason:'',round:1+r(4),side:0,bag:{},taken:[]}
  for(const p of spawns){
    const u=M.spawn(s,p)
    if(M.twilightType(u.type)&&(races[u.side]===1)!==!!u.side)u.twilight=true
    if(level&&r(3)===0)u.gear=gear[r(gear.length)]
    if(level===2&&r(3)===0)u.training={skill:r(2)?'flurry':'focus'}
    const rank=M.stats(u)
    u.hp=Math.ceil(rank.hp*(30+r(71))/100)
    u.mp=rank.mp
  }
  return {s,races}
}
const lord=u=>u.type==='leader'
function value(s){
  let result=s.phase==='won'?115:s.phase==='lost'?-115:0
  for(const u of s.units){
    const t=M.stats(u),hp=u.hp/(1-M.evasion(s,u)/160)
    result+=(u.side?-1:1)*(hp+(lord(u)?13:8)+t.reach*2+Math.min(5,u.xp*.25))
  }
  return result
}
function hit(s,e){
  const u=s.units.find(u=>u.id===e.u.id),v=s.units.find(u=>u.id===e.v.id)
  if(!u||!v||u.acted||s.units.some(q=>q!==u&&!M.distance(q,e.p)))return false
  u.x=e.p.x;u.y=e.p.y
  M.fight(s,u,v,M.forecast(s,u,v,M.stats(u).attacks[e.index]),[])
  return true
}
// Shared first-ply lane graph. A follow-up cannot take an occupied cell.
// Both players' follow-ups use the actual surviving units, rolls and HP.
function trial(s,first,friendly,seed){
  const b={...s,rng:seed,units:s.units.map(u=>({...u})),bag:{}}
  hit(b,first)
  if(level&&b.phase==='playing')for(const e of friendly)if(hit(b,e))break
  if(b.phase==='playing'){
    b.side=1
    const choices=lanes(b,b,1,true)
    choices.sort((a,b)=>b.value-a.value)
    if(choices.length)hit(b,choices[0])
  }
  return value(b)
}
function sample(seed){
  const {s,races}=board(seed)
  const all=encode(s,lanes(s,s,0,true),0,level>0).sort((a,b)=>b.value-a.value)
  if(all.length<2)return null
  const first=all.slice(0,5)
  if(all.length>5)first.push(all[5+seed%(all.length-5)])
  const base=value(s),k=level===2?3:4,rows=[]
  for(const e of first){
    let gain=0
    for(let j=0;j<k;j++)gain+=trial(s,e,all,Math.imul(seed*5+j,2246822519)>>>0)-base
    assert.ok(e.x.every(Number.isFinite)&&Number.isFinite(gain))
    rows.push([e.u.id,e.v.id,e.p.x,e.p.y,e.index,Math.round(gain*100/k),e.x])
  }
  return [seed,races,rows]
}
const stamp=sha(src(new URL(import.meta.url))+src(new URL('../games/mistvale/v13-search.js',import.meta.url)))
const batches=Array.from({length:Math.ceil(count/30)},(_,j)=>Array.from({length:Math.min(30,count-j*30)},(_,k)=>380000000+level*1000000+j*30+k))
const data=await batch(new URL(import.meta.url),[stage,count,stamp].join('/'),isMainThread?batches:[],seeds=>seeds.map(sample).filter(Boolean),n)
if(isMainThread){
  const rows=data.flat(),file=new URL(stage+'.jsonl.gz',root)
  const text=rows.map(row=>JSON.stringify(row)).join('\n')+'\n'
  if(mode==='--write'){
    mkdirSync(root,{recursive:true})
    writeFileSync(file,gzipSync(text))
  }else assert.equal(sha(gunzipSync(readFileSync(file))),sha(text))
  const summary={stage,stamp,attempted:+count,positions:rows.length,actions:rows.reduce((a,b)=>a+b[2].length,0),
    dimensions:rows[0][2][0][6].length,sha:sha(text)}
  output(new URL(stage+'.json',root),JSON.stringify(summary,null,2)+'\n')
  console.log(summary)
}
