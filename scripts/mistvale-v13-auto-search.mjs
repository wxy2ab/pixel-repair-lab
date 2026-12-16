// Counterfactual policy improvement in the real game. The player sees no
// checkpoint, hidden seat, simulation seed, result or future observation.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {M} from './mistvale-v1312-runtime.mjs'
import {sample,rng} from './mistvale-v138-maps.mjs'
import {open,play} from './mistvale-v138-ffa.mjs'
import {sha} from './mistvale-parallel.mjs'
import {explore} from './mistvale-v13-auto-planner.mjs'
await import('../games/mistvale/v13-auto-policy.js')
export {M}
export const empty=()=>({schema:1,stage:0,heads:{}})
const sum=xs=>xs.reduce((n,x)=>n+x,0)
const round=x=>Math.round(x*1e7)/1e7

// A permutation of nonzero seeds reserves disjoint blocks for every stage
// and split. The map generator independently draws economy, teams and fog.
export function schedule(config,stage,split){
  const count=split==='search'?config.maps:config.evalMaps
  const root=['auto13',config.seed,stage,split]
  const races=rng(root).shuffle([0,1,2,3,4,5])
  return Array.from({length:count},(_,i)=>{
    const index=(stage-1)*32768+(split==='arena'?16384:0)+i
    assert.ok(index<2147483646)
    const random=rng([...root,i])
    const {config:c}=sample(root.join('/'),i)
    const sides=2+((i+stage-1)%3)
    const seat=(Math.floor(i/3)+stage-1)%sides
    const faction=races[(i+Math.floor(i/6))%6]
    const army=random.shuffle(races.filter(r=>r!==faction)).slice(0,sides-1)
    army.splice(seat,0,faction)
    const tight=i%8===7
    // V13's base commander is defined for large and huge games.
    const size=tight?4:random.pick(split==='search'&&stage<=2?[3,3,3,4]:[3,4])
    const seed=1+((Math.imul(config.seed,48271)>>>0)+index*104729)%2147483646
    Object.assign(c,{sides,seed,races:army,race:army[0],size})
    if(tight)Object.assign(c,{fog:'all',victory:'eliminate',townLimits:{actions:1,trade:1,build:1,train:1,craft:1}})
    // Every rival is frozen for both continuations. Include self-play and
    // historical players to avoid specializing in a single recent opponent.
    const rival=random.pick(['champion','champion','previous','v1312','v1311','v1310'])
    return {i,config:c,seat,rival}
  })
}
export function score(r,seat,limit){
  const {hp,winner,losses,reason,rounds,outAt}=r
  const share=hp[seat]/Math.max(1,sum(hp))
  const preservation=1/(1+losses[seat]/8)
  const speed=Math.max(0,1-rounds/limit)
  if(winner===seat)return round(.76+.14*speed+.10*preservation)
  if(reason==='timeout'&&outAt[seat]==null)return round(-.18+.26*share+.04*Number(r.city[seat].complete))
  // Never reward an early collapse for having recruited fewer units.
  return -.85
}
function rivalPlayer(v,kind,pool,memory){
  if(kind==='champion'||kind==='previous')return M.v1313Turn(v,{memory,weights:pool[kind]})
  return M[kind+'Turn'](v,{...M[kind+'Model'],memory})
}
const option=p=>({name:p.name,x:p.x,action:p.plan?.cast??p.plan?.actions??null})
function session(job,pool){
  const {config,seat,rival}=job
  const game=open(config),map=M.mapOf(game.view()),terrain=sha(JSON.stringify(map.tiles))
  function run(weights,parent,force,record=false,compare){
    const origin=parent?.nodes[force.at].origin
    if(origin)game.restore(origin.point)
    const memories=origin?structuredClone(origin.memories):config.races.map(()=>({}))
    const hash=origin?origin.hash.copy():createHash('sha256')
    const orders=origin?parent.orders.slice(0,origin.offset):[]
    const nodes=origin?parent.nodes.slice(0,origin.index):[]
    const stats=origin?{...origin.stats}:{turns:0,attacks:0}
    let start,changed=false,applied=false
    const players=memories.map((memory,k)=>v=>{
      if(k!==seat)return rivalPlayer(v,rival,pool,memory)
      if(record)start={point:game.snapshot(),memories:structuredClone(memories),hash:hash.copy(),
        stats:{...stats},index:nodes.length,offset:orders.length}
      return M.v1313Turn(v,{weights,memory,decide(kind,plans,pick){
        if(compare&&!changed)changed=pick!==M.v13AutoPick(kind,plans,compare)
        if(!record)return pick
        const index=nodes.length,options=plans.map(option)
        // An earlier accepted edit in this same turn must survive replay.
        if(origin&&index<=force.at){
          const ref=parent.nodes[index]
          assert.equal(ref.kind,kind)
          assert.deepEqual(ref.options,options)
          if(index===force.at){
            assert.equal(hash.copy().digest('hex'),ref.prefix)
            pick=force.choice
            applied=true
          }else pick=ref.selected
        }
        assert.ok(options[pick])
        nodes.push({kind,round:v.round,options,selected:pick,origin:start,prefix:hash.copy().digest('hex')})
        return pick
      }})
    })
    const result=play(game,players,(s,k)=>{if(k===seat)stats.turns++},(v,k,a)=>{
      const cmd=JSON.stringify([k,v.round,a])
      hash.update(cmd+'\n')
      if(k===seat&&M.v1311Strike(a))stats.attacks++
      if(record&&k===seat)orders.push(cmd)
    })
    if(origin)assert.ok(applied)
    const outcome={win:result.winner===seat,timeout:result.reason==='timeout',
      score:score(result,seat,map.limit),...stats,rounds:result.rounds,winner:result.winner,
      reason:result.reason,hp:result.hp,losses:result.losses,hash:hash.digest('hex')}
    return {nodes,orders,outcome,changed}
  }
  return {run,terrain,close:game.dispose}
}
function alternatives(best,tried,random,depth){
  const queue=[]
  for(let i=best.nodes.length-1;i>=0;i--){
    const n=best.nodes[i]
    const key=n.prefix+'/'+n.kind
    const indices=n.options.map((_,j)=>j).filter(j=>j!==n.selected&&!tried.has(key+'/'+j))
    if(!indices.length)continue
    // Alternate greed, uniform exploration and the option to wait. The
    // simulator decides which moves help, including passing on a spell.
    const direct=indices.find(j=>n.options[j].name==='direct')
    const choice=random.u()<.45?indices[0]:direct!=null&&random.u()<.4?direct:random.pick(indices)
    queue.push({at:i,key,kind:n.kind,choice})
  }
  if(!queue.length)return
  const kinds=[...new Set(queue.map(q=>q.kind))]
  const family=kinds[depth%kinds.length]
  const same=queue.filter(q=>q.kind===family)
  return depth===0?same[0]:same[Math.min(same.length-1,Math.floor(random.u()*same.length))]
}
export function search(job,pool,budget){
  const row=route(job,pool,budget,pool.planner)
  // Decide the comparison subset before looking at the root result. Only
  // training maps are used here. The arena always tests the player alone.
  if(pool.challenger&&(job.i+pool.challenger.stage)%4===0)
    row.probe=route(job,pool,budget,pool.challenger)
  return row
}
function route(job,pool,budget,planner){
  const sim=session(job,pool)
  try{
    const rng0=rng(['search',job.config.seed])
    let current=sim.run(pool.champion,null,null,true)
    const root=current.outcome,original=current.orders.map(s=>JSON.parse(s).slice(1))
    const trials=[],tried=new Set()
    let parent=-1,depth=0
    for(let i=0;i<budget;i++){
      const move=explore(current,tried,rng0,planner)??alternatives(current,tried,rng0,depth)
      if(!move)break
      const {at,choice,key}=move,node=current.nodes[at]
      tried.add(key+'/'+node.selected)
      tried.add(key+'/'+choice)
      const next=sim.run(pool.champion,current,move,true)
      const before=current.outcome,after=next.outcome
      const gain=round(after.score-before.score),accepted=gain>0
      const a=node.options[choice],b=node.options[node.selected]
      trials.push({parent,at,choice,round:node.round,kind:node.kind,prefix:node.prefix,
        a,b,before:before.score,after,gain,accepted,changed:before.hash!==after.hash})
      if(accepted){current=next;parent=i;depth=0}
      else depth++
    }
    return {...job,terrain:sim.terrain,root,trials,best:parent,original,
      revised:parent<0?null:current.orders.map(s=>JSON.parse(s).slice(1))}
  }finally{sim.close()}
}
export function arena(job,pool,full=false){
  const a=session(job,pool)
  let base,changed
  try{
    const r=a.run(pool.champion,null,null,false,pool.candidate)
    base=r.outcome
    changed=r.changed
  }finally{a.close()}
  // Identical choices at every visited decision imply the same trajectory.
  // A different choice requires a new simulation with responsive opponents.
  let candidate=base
  if(changed||full){
    const b=session(job,pool)
    try{
      assert.equal(b.terrain,a.terrain)
      candidate=b.run(pool.candidate).outcome
      if(!changed)assert.deepEqual(candidate,base)
    }finally{b.close()}
  }
  return {...job,seed:job.config.seed,terrain:a.terrain,changed,base,candidate}
}
