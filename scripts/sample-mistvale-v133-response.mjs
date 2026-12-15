// Save observer snapshots before the next activation of each visible opponent.
// Coordinates, ranks and HP are frozen here. Later commands form labels only.
import assert from 'node:assert/strict'
import {isMainThread,workerData} from 'node:worker_threads'
import {M} from './mistvale-v131-runtime.mjs'
import {playFFA} from './mistvale-free-for-all.mjs'
import {maps} from './mistvale-v131-maps.mjs'
import {batch,output,sha,src} from './mistvale-parallel.mjs'

const file=new URL(import.meta.url)
function tasks(split,count){
  const start=split==='train'?920000000:925000000
  const jobs=[]
  for(const sides of [2,3,4]){
    const configs=maps('dev',sides,count,split==='train'?5520:5550)
    for(const [i,config] of configs.entries()){
      const seed=start+((i*3+sides-2)*1301087+731613)%5000000
      const players=config.races.map((_,seat)=>(i+seat)%2?'v12d':'v131')
      jobs.push({config:{...config,seed},players})
    }
  }
  return jobs
}
function play({config,players}){
  const {sides}=config,turns=[],pending=players.map(()=>[])
  let terrain,active
  function begin(s,seat,driver){
    terrain??=sha(JSON.stringify(M.mapOf(s).tiles))
    const alive=new Set(s.units.filter(u=>!u.side).map(u=>u.id))
    active=pending[seat].filter(item=>alive.has(item.id))
    pending[seat]=[]
    for(const item of active)item.orphan=driver.index===-1?1:0
  }
  function record(item,target){
    const {turn,id,x,y,z,orphan}=item
    turn.replies.push([id,target,x,y,z,orphan])
    item.done=true
  }
  function act(s,seat,a){
    if(a.kind==='end'){
      // Only count a move/hold without an attack after a complete activation.
      for(const item of active)if(!item.done)record(item,0)
      const visible=s.units.filter(u=>u.hp>0&&(!s.fog||M.explored(s,u)))
      if(!visible.some(u=>u.side)||!visible.some(u=>!u.side))return
      const units=visible.map(u=>{
        const r=M.stats(u)
        return [u.id,u.side,u.x,u.y,u.z??0,u.type,u.hp,r.hp,r.mp,r.reach]
      })
      const turn={round:s.round,seat,units,replies:[]}
      turns.push(turn)
      for(const [id,side,x,y,z] of units)if(side>0)
        pending[(seat+side)%sides].push({turn,id,x,y,z})
    }else if(a.kind==='move'||a.kind==='attack'||a.kind==='skill'){
      if(a.kind==='skill'&&!s.units.some(u=>u.id===a.target&&u.side>0))return
      for(const item of active)if(item.id===a.id&&!item.done){
        if(a.kind==='move')Object.assign(item,{x:a.x,y:a.y,z:a.z??0})
        else record(item,a.target)
      }
    }
  }
  const result=playFFA(config,players.map(key=>s=>M[key+'Turn'](s)),begin,act)
  return {config,players,terrain,winner:result.winner,rounds:result.rounds,
    turns:turns.filter(t=>t.replies.length)}
}

const [split,n,workers]=isMainThread?process.argv.slice(2):workerData.split('/').slice(1)
const count=+n
assert.ok(['train','validation'].includes(split)&&count>0&&count<=1024&&Number.isInteger(count))
assert.ok(+workers<=4)
const games=await batch(file,[sha(src(file)),split,n,workers].join('/'),isMainThread?tasks(split,count):[],play,workers)
if(isMainThread){
  assert.equal(new Set(games.map(g=>g.terrain)).size,games.length)
  const data=games.map(g=>JSON.stringify(g)+'\n').join('')
  output(new URL('../training/mistvale/q-v133/response/'+split+'.jsonl',file),data)
  console.log(split,games.length,'games',data.length,'bytes',sha(data))
}
