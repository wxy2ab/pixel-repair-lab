// Small, mixed-unit practice lanes cover all eight common support skills.
// Start at a declared attack. No movement, purchases, new turn or free cast.
// If the caster does not assist it can still attack or heal. The other
// archer (when present) can exploit the same debuff in either branch.
import assert from 'node:assert/strict'
import {workerData} from 'node:worker_threads'
import {M} from './mistvale-v1311-runtime.mjs'
import {open} from './mistvale-v138-ffa.mjs'
import {rng,sample} from './mistvale-v138-maps.mjs'
import {save,read,hash} from './mistvale-v1311-data.mjs'
import {batch,sha,src} from './mistvale-parallel.mjs'
import {resolve} from './learn-mistvale-v1311.mjs'
const file=new URL(import.meta.url),worker=workerData?.startsWith('lane1311/')
const curriculum=[
  ['rally','ironwall',2],['aim','sunwing',0],['ward','lamplancer',0],['veil','briarbow',0],
  ['fracture','mage',1],['mark','rider',1],['haze','mage',0],['weaken','tempest',0]
]
export const sizes={school:1024,exam:384}
function best(s,u,v){
  let high=0,action
  for(const attack of M.stats(u).attacks.keys()){
    const a={kind:'attack',id:u.id,target:v.id,attack}
    const f=M.v1311Exchange(s,a)
    if(f&&f.score>high){high=f.score;action=a}
  }
  for(const skill of M.abilities(u))if(M.skills[skill].kind==='heal'){
    for(const b of s.units)if(!b.side&&b.id!==u.id){
      const p=M.skillPreview(s,u.id,skill,b.id)
      if(p&&p.amount-.55*p.spCost>high){high=p.amount-.55*p.spCost;action={kind:'skill',id:u.id,target:b.id,skill}}
    }
  }
  return action
}
function grade(game,point,plan,ids,random,cast){
  game.restore(point)
  const {s}=game
  if(random.rng!==null)s.rng=random.rng
  let noise=0,spent=0
  const act=a=>{
    if(a.kind==='skill')spent+=M.skillCost(a.skill)
    noise+=resolve(game,game.view(),a,random.salt)
  }
  if(cast)act(plan.cast)
  act(plan.attack)
  for(const id of ids){
    const u=s.units.find(b=>b.id===id),v=s.units.find(b=>b.id===plan.attack.target)
    if(!u||u.acted||!v)continue
    const action=best(game.view(),u,v)
    if(action)act(action)
  }
  let score=-.55*spent
  for(const u of point.s.units){
    const v=s.units.find(b=>b.id===u.id)
    score+=(u.side?1:-1)*(u.hp-(v?.hp??0)+(v?0:u.side?13:16))
  }
  return {score:Math.round(score*100)/100,noise:Math.round(noise*1000)/1000}
}
export function drill(set,i){
  const [skill,type,branch]=curriculum[i%8],random=rng(['lane1311',set,i])
  const seed=sample('lane1311/'+set,i).config.seed
  const config={seed,size:3,races:[0,4],sides:2,fog:'off',mode:'war'}
  const game=open(config),{s}=game
  try{
    const map=M.mapOf(game.view()),terrainHash=sha(JSON.stringify(map.tiles))
    s.round=4+Math.floor(random.u()*23)
    s.units=s.units.filter(u=>u.type==='leader')
    Object.assign(s.units.find(u=>!u.side),{acted:true,mp:0})
    s.gold.fill(0)
    const sign=random.pick([-1,1]),dist=random.pick([1,2,3])
    const pos=M.skills[skill].enemy?random.pick([1,2]):-dist-random.pick([1,2])
    const helper=random.u()<.42
    const places=[]
    for(let x=6;x<map.w-6;x+=2)for(let y=6;y<map.h-6;y++){
      if([0,-dist,pos,3].every(k=>'.fhr'.includes(map.tiles[y+sign*k][x])&&
        !s.units.some(u=>M.distance(u,{x,y:y+sign*k,z:0})<5)))places.push({x,y})
    }
    const {x,y}=random.pick(places)
    const add=(type,k,side=0,branch=0)=>{
      const u=Object.assign(M.spawn(s,{type,x,y:y+sign*k,z:0,side}),{mp:0,branch,ffa:true})
      u.hp=Math.ceil(M.stats(u).hp*(.35+random.u()*.65))
      assert.ok(M.canStand(s,u,u))
      return u
    }
    const v=add(random.pick(dist===1?['ironwall','infantry','archer','tidelance']:['archer','skybow','briarbow','reefbow']),0,1)
    const u=add(random.pick(dist===1?['infantry','rider','gravepike','turtle']:['archer','briarbow','skybow','thornbow']),-dist)
    const c=add(type,pos,0,branch)
    assert.ok(M.abilities(c).includes(skill))
    const ids=[c.id]
    if(helper)ids.push(add('archer',3).id)
    const attack={id:u.id,target:v.id,kind:'attack',attack:M.stats(u).attacks.findIndex(w=>w.reach>=dist)}
    const entry={i,config,terrainHash,skill,attacker:u.type,defender:v.type,dist,helper,turns:[]}
    const plan=M.v1311Options(game.view(),attack).find(r=>r.cast.id===c.id&&r.cast.skill===skill)
    if(!plan)return entry
    const point=game.snapshot()
    const draws=Array.from({length:set==='school'?4:10},(_,j)=>({rng:j?Math.floor(random.u()*4294967296):null,salt:0}))
    const rows=[false,true].map(cast=>({...cast?plan:{},results:draws.map(d=>grade(game,point,plan,ids,d,cast))}))
    entry.turns.push({round:s.round,seat:0,slots:[{draws,rows}]})
    return entry
  }finally{game.dispose()}
}
if(worker||import.meta.main){
  const [set,n]=worker?workerData.split('/').slice(1):process.argv.slice(2)
  const digest=sha([src(file),src(new URL('learn-mistvale-v1311.mjs',file)),hash('pairs')].join('/'))
  const jobs=Array.from({length:sizes[set]},(_,i)=>i)
  const data=process.argv.includes('--summary')?read(set):
    await batch(file,['lane1311',set,n,digest].join('/'),jobs,i=>drill(set,i),n)
  if(data){
    assert.equal(data.length,sizes[set])
    const bySkill={}
    for(const [i,t] of data.entries()){
      assert.equal(t.i,i)
      assert.equal(t.config.seed,sample('lane1311/'+set,i).config.seed)
      bySkill[t.skill]=(bySkill[t.skill]??0)+t.turns.length
    }
    assert.equal(Object.values(bySkill).filter(n=>n>0).length,8)
    console.log(save(set,data,{digest,maps:data.length,bySkill}))
  }
}
