// Controlled single-turn skirmishes for rare lineups. Use different
// procedurally generated terrain and HP for each practice encounter.
import assert from 'node:assert/strict'
import {M} from './mistvale-v1310-runtime.mjs'
import {open} from './mistvale-v138-ffa.mjs'
import {rng,sample} from './mistvale-v138-maps.mjs'
import {branches} from './learn-mistvale-v1310.mjs'
import {hash,save,read} from './mistvale-v1310-data.mjs'
import {sha,src} from './mistvale-parallel.mjs'
import {workerData} from 'node:worker_threads'
import {batch} from './mistvale-parallel.mjs'
const file=new URL(import.meta.url),worker=workerData?.startsWith('school1310/')
const drills=[
  ['crossfire','outrider','rider',-3,2,-1],
  ['pincer','infantry','infantry',-1,2,1],
  ['aura','archer','gryphon',-3,3,-3],
  ['screen','archer','infantry',-3,2,-2],
  ['volley','archer','archer',-3,-4,-4],
  ['heal','infantry','priest',-1,0,-2],
  ['debuff','infantry','archer',-1,0,-2],
  ['focus','archer','mage',-2,2,-1],
  ['buff','archer','sunwing',-3,0,-5]
]
export function drill(i){
  const random=rng(['pair-school-1310',i])
  const [role,attacker,partner,dy,dx,ey]=drills[i%drills.length]
  const {seed}=sample('school1310',i).config
  const config={seed,size:3,races:[0,4],sides:2,fog:'off',mode:'war'}
  const game=open(config),{s}=game
  try{
    const initial=game.view(),m=M.mapOf(initial)
    const openingHash=sha(JSON.stringify([m,initial.units,initial.gold,initial.eco]))
    const terrainHash=sha(JSON.stringify(m.tiles))
    s.round=5+Math.floor(22*random.u())
    s.units=s.units.filter(u=>u.type==='leader')
    const sign=random.pick([-1,1])
    const layout=[[0,0],[0,dy],[dx,ey]]
    const cells=[]
    for(let x=6;x<m.w-6;x+=2)for(let y=6;y<m.h-6;y++){
      if(layout.every(([a,b])=>'.fhr'.includes(m.tiles[y+b*sign][x+a])&&
        !s.units.some(u=>M.distance(u,{x:x+a,y:y+b*sign,z:0})<6)))cells.push({x,y})
    }
    assert.ok(cells.length)
    const {x,y}=random.pick(cells)
    const add=(type,n,side=0)=>{
      const [a,b]=layout[n]
      const u=M.spawn(s,{x:x+a,y:y+b*sign,z:0,type,side})
      assert.ok(M.canStand(s,u,u))
      return Object.assign(u,{ffa:true,mp:0})
    }
    const enemy=role==='screen'?'archer':role==='volley'?'turtle':
      random.pick(['tidelance','mage','archer','infantry','turtle','gryphon'])
    const v=add(enemy,0,1),a=add(attacker,1),b=add(partner,2)
    v.hp=Math.ceil(v.hp*(.5+random.u()*.5))
    a.hp=Math.ceil(a.hp*(.45+random.u()*.55))
    if(role==='heal')a.hp=Math.min(a.hp,M.stats(a).hp-10)
    if(!['heal','debuff','focus','buff'].includes(role))b.mp=M.stats(b).mp
    s.commands[0].points=role==='volley'?3:1
    s.gold[0]=0
    const plans=M.v1310Proposals(game.view())
    const groups=plans.length?[branches(game,{point:game.snapshot(),plans,memory:{},
      choice:M.v1310Pick(plans,null)},random,4,true)]:[]
    return {i,seat:0,config,terrainHash,openingHash,role,attacker,partner,enemy,groups}
  }finally{game.dispose()}
}
if(worker||import.meta.main){
  const key='school',n=432
  const digest=sha([src(file),src(new URL('learn-mistvale-v1310.mjs',file)),hash('pairs','policy')].join('/'))
  const data=process.argv.includes('--summary')?read(key):
    await batch(file,'school1310/'+digest,Array.from({length:n},(_,i)=>i),drill,process.argv[2])
  if(data){
    assert.equal(data.length,n)
    const arms={}
    for(const [i,t] of data.entries()){
      assert.equal(t.i,i)
      assert.equal(t.config.seed,sample('school1310',i).config.seed)
      for(const g of t.groups)for(const r of g.rows.slice(1))arms[r.kind]=(arms[r.kind]??0)+1
    }
    console.log(save(key,data,{digest,maps:n,arms}))
  }
}
