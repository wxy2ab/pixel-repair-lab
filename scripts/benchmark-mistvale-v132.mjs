// Focused forecast test. Three defenders have spare movement, but no
// immediate shot. Compare holding, greedy placement and a two-unit beam.
// Resolve attacks, time of day and counters using the actual engine.
import {M,dir} from './mistvale-v132-runtime.mjs'
import {output,sha} from './mistvale-parallel.mjs'
import assert from 'node:assert/strict'
const validation=process.argv.includes('--validation')
const file=k=>new URL('drills/'+(validation?'other-':'')+k,dir)
const original=M.scenarioMap
const d=M.distance
const kinds=['pass','fork','wood','open']
function setup(i){
  const s=M.newGame(0),base=M.mapOf(s),w=13,h=9,kind=kinds[i%4]
  const seed=872000003+i*10061
  let rng=seed
  const rnd=()=>((rng=(Math.imul(rng,1664525)+1013904223)>>>0)/4294967296)
  const tiles=Array.from({length:h},(_,y)=>Array.from({length:w},(_,x)=>{
    if(x===5&&(kind==='pass'||kind==='fork'))return (kind==='pass'?y===4:y===2||y===6)?'b':'m'
    if(x<3||x>9)return '.'
    return rnd()<(kind==='wood'?.5:.12)?'f':rnd()<(validation?.29:.18)?'h':'.'
  }).join(''))
  const race=Math.floor(i/4)%6,enemy=(race+1+Math.floor(i/24))%6
  const line=M.rosterFor(race),front=M.rosterFor(enemy)
  const spawns=[['leader',0,12,4],[line[1],0,10,2],[line[4],0,10,5],[line[0],0,9,6],
    ['leader',1,0,0],[front[0],1,1,4],[front[1],1,1,6],[front[3],1,1,2]]
    .map(([type,side,x,y])=>({type,side,x,y,z:0}))
  const map={...base,w,h,limit:32,tiles,spawns,mission:'commander',rules:{victory:'leaders'},
    layers:[{...base.layers[0],w,h,tiles,spawns}],loot:[],treasure:[],landmarks:[],wards:[],economy:null}
  delete s.eco
  Object.assign(s,{drill:map,wild:[],units:[],nextId:1,round:10+Math.floor(i/24),villages:{},gold:[0,0],rng:seed})
  for(const p of spawns){
    const u=M.spawn(s,p)
    if(((p.side?enemy:race)===1)!==!!p.side&&M.twilightType(u.type))u.twilight=true
    else delete u.twilight
    const rank=M.stats(u)
    u.hp=rank.hp
    u.mp=p.type==='leader'?0:Math.min(rank.mp,4)
  }
  return {seed,race,enemy,kind,s}
}
const hp=s=>s.units.reduce((v,u)=>v+(u.side?-u.hp:u.hp),0)
function act(s,a){assert.ok(M.act(s,a),'Illegal drill order '+JSON.stringify(a))}
function exchange(s,side){
  const team=s.units.filter(u=>u.side===side&&u.type!=='leader')
  // A second panel attacks with the flank first and prioritizes kills
  // over trading safely. The planner is unaware of the different policy.
  if(validation&&side)team.reverse()
  const goal=s.units.find(u=>u.side!==side&&u.type==='leader')
  for(const u of team){
    if(!u.hp||s.phase!=='playing')continue
    const score=e=>validation&&side?e.dealt+e.kill*32:e.value
    const best=M.v13Search.lanes(s,s,side,false,u.id).sort((a,b)=>score(b)-score(a))[0]
    if(best){
      if(best.p!==u)act(s,M.v11Orders.move(u,best.p))
      if(u.hp>0&&s.phase==='playing')act(s,{kind:'attack',id:u.id,target:best.v.id,attack:best.index})
    }else if(side){
      const dist=M.distanceTo(s,u,[goal])
      const p=M.moves(s,u.id,true).sort((a,b)=>dist(a)-dist(b)||d(a,goal)-d(b,goal))[0]
      if(p&&dist(p)<dist(u))act(s,M.v11Orders.move(u,p))
    }
  }
}
function outcome(s,moves,seed){
  const v=structuredClone(s)
  v.rng=seed
  for(const a of moves)act(v,a)
  act(v,{kind:'end'})
  if(v.phase==='playing')exchange(v,1)
  if(v.phase==='playing')act(v,{kind:'end'})
  if(v.phase==='playing')exchange(v,0)
  return hp(v)-hp(s)
}
function trial(i){
  const {s,...setupInfo}=setup(i)
  assert.equal(M.v13Search.lanes(s,s).length,0)
  const items={}
  const seen=new Map()
  for(const key of ['hold','greedy','beam','response']){
    const plan=key==='hold'?null:key==='response'?M.v132Prepare(s,true,true):M.v132Plan(s,{search:key==='beam'})
    const moves=plan?.q>=2?plan.moves:[]
    const id=JSON.stringify(moves)
    if(!seen.has(id))seen.set(id,Array.from({length:6},(_,n)=>outcome(s,moves,(s.rng+n*2654435761)>>>0)))
    items[key]={moves,q:plan?.q??0,margin:seen.get(id)}
  }
  return {...setupInfo,tiles:s.drill.tiles,items}
}
const data=[]
try{
  M.scenarioMap=s=>s.drill??original(s)
  for(let i=0;i<96;i++)data.push(trial(i+(validation?96:0)))
}finally{M.scenarioMap=original}
const avg=a=>a.reduce((n,t)=>n+t,0)/a.length
const summarize=a=>Object.fromEntries(['hold','greedy','beam','response'].map(k=>{
  const delta=a.map(t=>avg(t.items[k].margin)-avg(t.items.hold.margin))
  return [k,{maps:a.length,changed:a.filter(t=>t.items[k].moves.length).length,
    better:delta.filter(x=>x>0).length,worse:delta.filter(x=>x<0).length,
    meanHP:avg(a.map(t=>avg(t.items[k].margin))),deltaHP:avg(delta)}]
}))
const text=data.map(t=>JSON.stringify(t)+'\n').join('')
const meta={sha:sha(text),all:summarize(data),byTerrain:Object.fromEntries(kinds.map(k=>[k,summarize(data.filter(t=>t.kind===k))]))}
output(file('positions.jsonl'),text)
output(file('summary.json'),JSON.stringify(meta,null,2)+'\n')
console.log(meta.all)
