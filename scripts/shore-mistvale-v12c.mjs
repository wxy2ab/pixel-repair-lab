// Controlled mirror study. Training and holdout matches use native terrain only.
// Each fixture swaps the sea army, without changing map, seed or commander.
import {M} from './mistvale-v12b-runtime.mjs'
import {workerData} from 'node:worker_threads'
import {playLeague} from './mistvale-league.mjs'
import {batch,output,sha,src} from './mistvale-parallel.mjs'
import assert from 'node:assert/strict'
const file=new URL(import.meta.url)
const dir=new URL('../training/mistvale/q-v12c/',file)
const panel=workerData?.split('/')[0]??process.argv[2]
const ranks=[0,1,2].map(branch=>M.baseRank({type:'reefbow',side:0,branch}))
const base=structuredClone(ranks)
function variant(name){
  for(const [i,r] of ranks.entries()){
    // Trials on a worker must be independent, including removed fields.
    for(const prop of Object.keys(r))if(!Object.hasOwn(base[i],prop))delete r[prop]
    Object.assign(r,structuredClone(base[i]))
    if(name==='old')continue
    r.cost=name==='tempo'?14:15
    if(name==='price')continue
    if(i===1)r.attacks[0].reach=r.reach=4
    if(name==='range')continue
    if(name==='cover'||name==='reef'){
      if(i===0){r.attacks[0].damage=8;r.physicalDefense+=4}
      if(name==='cover'){r.mobility.hills=2;r.evade=5}
      continue
    }
    r.mobility.hills=2
    if(['fleet','storm','tempo','dart'].includes(name)&&i<2)r.mp=7
    if(i===0){
      if(name==='storm'||name==='power')r.attacks[0].damage=8
      if(['volley','dart','salvo'].includes(name)){
        r.attacks[0].damage=name==='salvo'?7:6
        r.attacks[0].strikes=4
      }
    }
  }
}
// A terrain ablation. Only exchange ordinary plains and water in the
// central belt, leaving all roads, bridges, keeps and objectives intact.
const original=M.scenarioMap
let land
const memo=new WeakMap()
M.scenarioMap=s=>{
  const map=original(s)
  if(!s.leagueId||land==='native')return map
  if(memo.has(map))return memo.get(map)
  const tiles=map.tiles.map((row,y)=>Array.from(row,(ch,x)=>{
    if(ch==='w'&&land==='dry')return '.'
    if(ch!=='.'||land!=='inlet'||x<6||x>=map.w-6||y<2||y>=map.h-2)return ch
    return (x+2*Math.floor(y/4))%6<2&&y%4!==0?'w':ch
  }).join(''))
  const m={...map,tiles,layers:map.layers.map((l,i)=>i?l:{...l,tiles})}
  memo.set(map,m)
  return m
}
const panels={study:[['old','native'],['old','dry'],['old','inlet'],['price','native'],
  ['range','native'],['field','native'],['power','native']],
  extra:['fleet','storm','tempo','volley','dart','salvo'].map(t=>[t,'native']),
  transfer:['native','dry','inlet'].map(terrain=>['reef',terrain]),
  mirror:['old','range','reef','cover'].map(t=>[t,'native'])}
const experiments=panels[panel]
assert.ok(Array.isArray(experiments))
const jobs=[]
for(let i=0;i<30;i++){
  const other=[0,1,2,3,5][i%5]
  for(const [treatment,terrain] of experiments)for(const seat of [0,1]){
    const config={seed:(panel==='mirror'?144000000:143000000)+i,size:3+i%2,race:seat?other:4,opponent:seat?4:other,
      fog:i%3===0?'off':'all',richness:1+Math.floor(i/2)%3,townLimits:{actions:1,trade:1}}
    jobs.push({i,treatment,terrain,seat,config})
  }
}
function run(job){
  const {config,seat,treatment,terrain}=job
  variant(treatment)
  land=terrain
  const act=panel==='mirror'?s=>M.v11Turn(s):s=>M.v12Fortress(s,2)
  let terrainHash,water,attacks=0,fromWater=0,fromHill=0,hires=0
  const result=playLeague(config,[act,act],s=>{
    if(terrainHash)return
    const tiles=M.mapOf(s).tiles
    terrainHash=sha(JSON.stringify(tiles))
    water=tiles.join('').split('w').length-1
  },(s,j,a)=>{
    if(j!==seat)return
    if(a.kind==='recruit')hires++
    if(a.kind!=='attack')return
    attacks++
    const u=s.units.find(u=>u.id===a.id),code=M.mapOf(s).tiles[u.y][u.x]
    fromWater+=+(code==='w')
    fromHill+=+(code==='h')
  })
  return {...job,terrainHash,water,attacks,fromWater,fromHill,hires,result}
}
const games=await batch(file,panel+'/'+sha(src(file)),jobs,run,process.argv[3])
if(games){
  const stats=experiments.map(([treatment,terrain])=>{
    const set=games.filter(r=>r.treatment===treatment&&r.terrain===terrain)
    const sum=k=>set.reduce((n,r)=>n+r[k],0)
    for(const r of set)assert.equal(r.terrainHash,set[2*r.i].terrainHash)
    return {treatment,terrain,wins:set.filter(r=>r.result.winner===r.seat).length,
      draws:set.filter(r=>r.result.winner===null).length,water:sum('water'),attacks:sum('attacks'),
      fromWater:sum('fromWater'),fromHill:sum('fromHill'),hires:sum('hires')}
  })
  console.table(stats)
  output(new URL('shore-'+panel+'.json',dir),JSON.stringify({stats,games})+'\n')
}
