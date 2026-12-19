// Full-seat paired SEARCH rotation. The control and each substitution
// restart every policy's memory and both independent seat RNG streams.
import assert from 'node:assert/strict'
import {readFileSync,existsSync} from 'node:fs'
import {join} from 'node:path'
import {get,digest,save} from './mistvale-evolution-inlet-purse-data.mjs'
import {divergence} from './mistvale-evolution-inlet-ladder-arena-game.mjs'
import {open,play} from './mistvale-v138-ffa.mjs'
import {traceHash} from './mistvale-evolution-rescue.mjs'
import {mapAt,check} from './mistvale-rl-arena.mjs'
import {network} from './mistvale-rl-actor.mjs'
import {tempoPlayer} from './mistvale-rl-tempo.mjs'

const read=path=>JSON.parse(readFileSync(path,'utf8'))
const source=digest(['tempo-match','tempo','actor','menu','observe','town','field','arena'].map(
  name=>readFileSync(new URL('./mistvale-rl-'+name+'.mjs',import.meta.url),'utf8')))

function game({M,mask},m,seat,candidate,opponent,seed){
  const g=open(m.config),trace=[],forced=[]
  try{
    const combat=g.s.rng=g.s.rng>>>0,view=g.view
    const terrain=digest(M.mapOf(view()).tiles)
    assert.equal(terrain,m.terrain)
    g.view=()=>{const v=view();v.config.seed=0;return v}
    const drivers=m.seats.map(k=>{
      const net=k===seat?candidate:opponent
      if(net)return mask.wrap(tempoPlayer(M,net,{
        cap:48,greedy:false,seed:(seed+Math.imul(k+1,0x9e3779b9))>>>0,
        onLimit:r=>forced.push([k,r])
      }))
      const rival={...M.v1312Model,memory:{}}
      return mask.wrap(v=>M.v1312Turn(v,rival))
    })
    const result=play(g,drivers,undefined,(v,k,a)=>{
      assert.deepEqual([v.config.seed,v.seat,v.side],[0,k,0])
      trace.push([k,v.round,a])
    })
    return {terrain,combat,trace,result,forced,repairs:[],hash:traceHash(trace)}
  }finally{g.dispose()}
}

function receipt(rt,m,path,meta,candidate,opponent){
  const key=meta.seat===null?'control':'seat-'+meta.seat
  const exists=existsSync(join(path,key+'.json'))
  let data
  if(exists){
    const item=get(path,key)
    assert.deepEqual(item.meta,meta)
    assert.equal(item.digest,digest([meta,item.data]))
    data=item.data
  }else data=game(rt,m,meta.seat,candidate,opponent,meta.seed)
  assert.equal(data.terrain,m.terrain)
  assert.deepEqual(data.repairs,[])
  check(rt,m,data)
  if(!exists)save(path,key,{meta,data,digest:digest([meta,data])})
  return data
}

export function rotation(rt,{dir,model,initial,maps,seed,rival}){
  assert.ok(['initial','v1312'].includes(rival))
  assert.ok(Number.isSafeInteger(seed)&&Array.isArray(maps)&&maps.length&&new Set(maps).size===maps.length)
  const weights=read(model),fixed=rival==='initial'?read(initial):null
  const candidate=network(weights),opponent=fixed?network(fixed):null
  const plan={source,model:digest(weights),initial:fixed?digest(fixed):null,rival,cap:48,greedy:false}
  const summary={n:0,wins:0,base:0,gains:0,drops:0,timeouts:0,changed:0,
    baseTimeouts:0,repairs:0,limits:0,rows:[]}
  for(const j of maps){
    const m=mapAt(j),path=join(dir,rival,String(j))
    const run=seat=>receipt(rt,m,path,{...plan,j,seed:seed+j,map:digest(m),seat},candidate,opponent)
    const control=run(null)
    for(const k of m.seats){
      const test=run(k),offset=divergence(control,test,k)
      const before=control.result.winner===k,after=test.result.winner===k
      summary.n++
      summary.wins+=+after
      summary.base+=+before
      summary.gains+=+(!before&&after)
      summary.drops+=+(before&&!after)
      summary.timeouts+=+(test.result.reason==='timeout')
      summary.baseTimeouts+=+(control.result.reason==='timeout')
      summary.changed+=+(offset!==null)
      summary.limits+=test.forced.length
      summary.rows.push({j,k,offset,round:offset===null?null:test.trace[offset][1],
        baseline:control.result.winner,winner:test.result.winner,reason:test.result.reason,
        rounds:test.result.rounds,hash:test.hash,control:control.hash})
    }
  }
  assert.equal(summary.wins-summary.base,summary.gains-summary.drops)
  save(join(dir,rival),'rotation-'+digest(maps),{plan,seed,maps,summary})
  return summary
}
