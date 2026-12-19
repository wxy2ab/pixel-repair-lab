// Fill every missing seven-axis cell twice, using independent routing
// seeds and teams, with actual native maps. This is a targeted SEARCH set.
import assert from 'node:assert/strict'
import {existsSync,mkdirSync,readFileSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {createHash} from 'node:crypto'
import {open} from './mistvale-v138-ffa.mjs'
import {M} from './mistvale-v136-forks.mjs'
import {economy} from './mistvale-evolution-inlet-maps.mjs'
import {training as earlier} from './mistvale-evolution-inlet-training.mjs'
import {home as bank,training,history} from './mistvale-evolution-inlet-continuation-bank.mjs'
import {terrain} from './mistvale-evolution-inlet-variety-plan.mjs'

export const home=join(bank,'..','inlet-gap-bank')
const digest=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex')
const read=f=>JSON.parse(readFileSync(join(home,f+'.json')))
const cell=c=>[c.sides,c.victory,economy(c),c.mode,c.size,c.fog,c.richness].join('/')
export function absent(maps){
  const used=new Set(maps.map(t=>cell(t.config))),rows=[]
  for(const victory of ['leaders','eliminate'])for(const fog of ['all','partial','off'])
    for(const mode of ['war','city'])for(const size of [3,4])for(const richness of [1,2,3])
      for(const kind of ['open','mixed','strict'])for(const sides of [2,3,4]){
        const id=[sides,victory,kind,mode,size,fog,richness].join('/')
        if(!used.has(id))rows.push({id,kind,settings:{sides,victory,mode,size,fog,richness}})
      }
  assert.equal(used.size+rows.length,648)
  return rows
}
export function check(p){
  const past=earlier(),next=training(),prior=history(),all=[...past.maps,...next.maps]
  const holes=absent(all)
  assert.deepEqual([p.split,p.previous,p.source,p.holes,holes.length,p.maps.length],['search',past.key,next.key,holes,40,80])
  const seen=new Set(prior.excluded),seeds=new Set(prior.seeds),ids=new Set()
  for(const [j,m] of p.maps.entries()){
    const {config:c,players,index,i,seats}=m
    assert.deepEqual([m.cell,cell(c),players,c.races.length,c.race],[holes[j%40].id,m.cell,c.sides,c.sides,c.races[0]])
    assert.deepEqual(seats,c.races.map((_,k)=>k))
    assert.ok(!seeds.has(c.seed)&&!seen.has(m.terrain)&&!ids.has(i)&&c.seed>0&&c.seed<0x80000000)
    assert.ok(index>=12000&&index<16384&&Math.floor(i/36)===index)
    assert.equal(new Set(c.races).size,players)
    if(j>=40)assert.notDeepEqual(c.races,p.maps[j-40].config.races)
    seeds.add(c.seed);seen.add(m.terrain);ids.add(i)
  }
  assert.deepEqual(absent([...all,...p.maps]),[])
  return {key:digest(p),from:608,to:648,maps:80,seats:p.maps.reduce((s,m)=>s+m.players,0),
    first:12000,last:Math.max(...p.maps.map(m=>m.index)),shapes:p.maps.slice(40).filter((m,j)=>m.shape!==p.maps[j].shape).length}
}
export function queue(){
  const p=read('manifest'),proof=check(p)
  assert.deepEqual(read('verified'),proof)
  return {key:proof.key,maps:p.maps}
}
export async function reserve(verify){
  const {trainingBoards}=await import('./mistvale-evolution-routing-boards.mjs')
  const prev=earlier(),next=training(),past=history(),all=[...prev.maps,...next.maps],holes=absent(all)
  const seen=new Set(past.excluded),seeds=new Set(past.seeds),pool=[[],[],[],[],[]]
  const inputs=[],maps=[]
  for(let rep=0;rep<2;rep++)for(const [j,{settings,kind,id}] of holes.entries()){
    const {sides}=settings
    const limits=all.filter(t=>t.players===sides&&economy(t.config)===kind)
    const rule=limits[(j+rep*31)%limits.length].config.townLimits
    for(let tries=0;;tries++){
      if(!pool[sides].length){
        const index=12000+inputs.length
        assert.ok(index<16384&&!existsSync(join(bank,'../routing/search/batch-'+index)))
        const b=trainingBoards(index,{worker:true})
        inputs.push([index,b.hash])
        for(const task of b.tasks)if(!task.seat)pool[task.players].push({index,b,task})
      }
      const {b,task,index}=pool[sides].shift(),{config:{seed,races},split}=b.load(task).row
      assert.equal(split,'search')
      if(seeds.has(seed)||rep&&digest(races)===digest(maps[j].config.races))continue
      const config={seed,...settings,races,race:races[0],...(rule?{townLimits:rule}:{})}
      const game=open(config)
      try{
        const tiles=M.mapOf(game.view()).tiles,hash=digest(tiles),shape=terrain(tiles)
        if(seen.has(hash)||rep&&tries<4&&shape===maps[j].shape)continue
        const seats=races.map((_,k)=>k)
        const commanders=game.s.units.filter(u=>u.type==='leader'&&u.hp>0)
        assert.deepEqual(commanders.map(u=>u.side).sort(),seats)
        assert.equal(new Set(commanders.map(u=>u.x+'/'+u.y)).size,sides)
        maps.push({index,i:task.i,config,terrain:hash,players:sides,seats,cell:id,shape})
        seeds.add(seed);seen.add(hash)
        break
      }finally{game.dispose()}
    }
  }
  const manifest={split:'search',source:next.key,previous:prev.key,holes,inputs,maps}
  const proof=check(manifest)
  if(!verify)mkdirSync(home,{recursive:true})
  for(const [name,v] of Object.entries({manifest,verified:proof})){
    const path=join(home,name+'.json')
    if(!verify&&!existsSync(path))writeFileSync(path,JSON.stringify(v)+'\n',{flag:'wx'})
    assert.deepEqual(read(name),v)
  }
  return proof
}
if(import.meta.main){
  assert.ok(['--reserve','--verify'].includes(process.argv[2]))
  console.log(await reserve(process.argv[2]==='--verify'))
}
