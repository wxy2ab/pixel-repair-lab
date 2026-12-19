// No result files, policy or evaluation seeds. Use full terrain ONLY to
// select additional training games. Never expose the features to a player.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {open} from './mistvale-v138-ffa.mjs'
import {M} from './mistvale-v136-forks.mjs'
import {economy} from './mistvale-evolution-inlet-maps.mjs'

const digest=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex')
export function terrain(tiles){
  const total=tiles.length*tiles[0].length
  const count=re=>tiles.join('').match(re)?.length??0
  const bridges=count(/b/g),barriers=count(/[wm]/g)/total,cover=count(/[hf]/g)/total
  return [bridges===0?'dry':bridges<=2?'few':'many',barriers<.09?'low':barriers<.15?'mid':'high',
    cover<.3?'sparse':cover<.45?'mixed':'dense'].join('/')
}
export function profile(m,shape){
  const {config:c,index,i,players}=m
  const budget=economy(c)
  const rules=[players,c.victory,budget,c.mode,c.size,c.fog,c.richness].join('/')
  const domain=[players,c.victory,budget].join('/')
  const team=[...c.races].sort((a,b)=>a-b).join('-')
  const keys=[rules,domain+'/'+shape,domain+'/'+c.fog+'/'+team,domain+'/'+c.mode+'/'+c.size+'/'+c.richness,
    [players,c.victory,c.townLimits?.actions??0,c.fog,c.richness].join('/')]
  return {index,i,players,domain,shape,keys}
}
export function profiles(maps){
  return maps.map(m=>{
    const game=open(m.config)
    try{
      const {tiles}=M.mapOf(game.view())
      assert.equal(digest(tiles),m.terrain)
      return profile(m,terrain(tiles))
    }finally{game.dispose()}
  })
}
const counts=()=>Array.from({length:5},()=>new Map())
function increment(hist,profile){
  profile.keys.forEach((k,j)=>hist[j].set(k,(hist[j].get(k)??0)+1))
}
const support=(hist,t)=>t.keys.map((k,j)=>hist[j].get(k)??0)
const weights=[7,4,2,1,1]
function priority(seen,reserved){
  return seen.reduce((score,n,j)=>score+weights[j]*(1/(1+n)+.65/(1+reserved[j])),0)
}
export function select(past,candidates){
  const seen=counts(),reserved=counts()
  const ids=new Set()
  for(const t of [...past,...candidates]){
    assert.ok(!ids.has(t.i))
    ids.add(t.i)
  }
  for(const t of past){
    increment(reserved,t)
    if(t.index>=184&&t.index<=197)increment(seen,t)
  }
  const inventory=seen.map(t=>t.size),planned=reserved.map(t=>t.size)
  const queue=[],checkpoints=[]
  const groups=Map.groupBy(candidates,t=>t.domain)
  assert.equal(groups.size,18)
  const depth=candidates.length/groups.size
  for(const list of groups.values())assert.equal(list.length,depth)
  // Each three-map wave has a duel, a three-way game and a four-way
  // game. Each six waves use both victory rules and all three economies.
  for(let j=0;j<depth;j++)for(let slot=0;slot<6;slot++){
    for(const n of [2,3,4]){
      const rule=(slot+n)%2?'eliminate':'leaders'
      const economic=['open','mixed','strict'][(slot+n-2)%3]
      const group=[n,rule,economic].join('/'),list=groups.get(group)
      let best
      for(const [k,t] of list.entries()){
        const previous=support(seen,t),allocated=support(reserved,t)
        const score=priority(previous,allocated)
        if(!best||score>best.score||score===best.score&&t.i<best.t.i)best={k,t,previous,allocated,score}
      }
      const {k,t,previous,allocated}=best
      list.splice(k,1)
      queue.push({...t,previous,allocated})
      increment(seen,t)
      increment(reserved,t)
    }
    if(queue.length%18===0)checkpoints.push({maps:queue.length,coverage:seen.map(a=>a.size),planned:reserved.map(a=>a.size)})
  }
  assert.equal(queue.length,candidates.length)
  return {inventory,planned,checkpoints,queue}
}
