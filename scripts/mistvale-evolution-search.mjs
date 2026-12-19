// Counterfactual training only. A pair of searchers shares one unedited
// match and its checkpoints. The playing policy never sees the search log.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {M,score} from './mistvale-v13-auto-search.mjs'
import {explore} from './mistvale-v13-auto-planner.mjs'
import {rng} from './mistvale-v138-maps.mjs'
import {open,play} from './mistvale-v138-ffa.mjs'
import {sha} from './mistvale-parallel.mjs'
import {affordable,allowance} from './mistvale-evolution-budget.mjs'
import './mistvale-evolution-limit.mjs'

const round=x=>Math.round(x*1e7)/1e7
const option=p=>({name:p.name,x:p.x,action:p.plan?.cast??p.plan?.actions??null})
const own=(trace,seat)=>trace.filter(([k])=>k===seat).map(([,r,a])=>[r,a])

// A fixed (i+stage)%4 selection aliases the schedule's seat rotations and
// its every-eighth-map stress test. Allocate before seeing any game results.
export function selectProbes(jobs,stage){
  const random=rng(['evolution-probe',stage])
  const selected=new Set()
  function allocate(rows,count,strata){
    if(!count)return
    if(!strata.length){
      for(const job of random.shuffle(rows).slice(0,count))selected.add(job.i)
      return
    }
    const groups=random.shuffle([...Map.groupBy(rows,strata[0]).values()]).map(a=>{
      const share=count*a.length/rows.length,n=Math.floor(share)
      return {a,n,fraction:share-n}
    }).sort((a,b)=>b.fraction-a.fraction)
    const extra=count-groups.reduce((n,g)=>n+g.n,0)
    groups.forEach(({a,n},i)=>allocate(a,n+Number(i<extra),strata.slice(1)))
  }
  const tight=({config:c})=>c.fog==='all'&&c.victory==='eliminate'&&
    ['actions','trade','build','train','craft'].every(k=>c.townLimits?.[k]===1)
  const count=Math.ceil(jobs.length/4)
  allocate(jobs.toSorted((a,b)=>a.i-b.i),count,[tight,t=>t.config.sides,t=>t.seat])
  assert.equal(selected.size,count)
  return selected
}

const pair=(a,b)=>[a.name,b.name].sort().join('/')
function reference(trials,parent,at,root,b){
  let previous=trials[parent],natural=b
  while(previous&&previous.at>=at){
    if(previous.at===at)natural=previous.b
    previous=trials[previous.parent]
  }
  return {baseline:previous?.after??root,natural}
}
// Estimate how often two strategic options issue identical orders. Count
// each observed edit once, even if both searchers independently tried it.
export function learnRedundancy(rows){
  const seen=new Set(),counts=new Map()
  for(const t of rows.flat())for(const path of [t,t.probe])if(path){
    for(const r of path.trials){
      if(r.kind!=='strategy')continue
      const {baseline,natural}=reference(path.trials,r.parent,r.at,path.root,r.b)
      const id=[path.config.seed,path.seat,baseline.hash,r.prefix,r.choice].join('/')
      if(seen.has(id))continue
      seen.add(id)
      const key=pair(r.a,natural)
      if(!counts.has(key))counts.set(key,{n:0,same:0})
      const count=counts.get(key)
      count.n++
      if(baseline.hash===r.after.hash)count.same++
    }
  }
  // Shrink small samples towards a conservative prior of one in ten.
  return Object.fromEntries([...counts].map(([key,c])=>[key,round((1+c.same)/(10+c.n))]))
}

function session(game,{config,seat,rival},pool){
  const map=M.mapOf(game.view()),terrain=sha(JSON.stringify(map.tiles))
  function run(parent,force){
    const origin=parent?.nodes[force.at].origin
    if(origin)game.restore(origin.point)
    const memories=origin?structuredClone(origin.memories):config.races.map(()=>({}))
    const hash=origin?origin.hash.copy():createHash('sha256')
    const trace=origin?parent.trace.slice(0,origin.offset):[]
    const nodes=origin?parent.nodes.slice(0,origin.index):[]
    const stats=origin?{...origin.stats}:{turns:0,attacks:0}
    const cost={actions:0,turns:0,rounds:0}
    let start,lastRound,applied=false
    const players=memories.map((memory,k)=>v=>{
      if(k!==seat){
        if(rival==='champion'||rival==='previous')return M.v1313Turn(v,{memory,weights:pool[rival]})
        assert.ok(['v1312','v1311','v1310'].includes(rival))
        return M[rival+'Turn'](v,{...M[rival+'Model'],memory})
      }
      start={point:game.snapshot(),memories:structuredClone(memories),hash:hash.copy(),
        stats:{...stats},index:nodes.length,offset:trace.length}
      return M.v1313Turn(v,{weights:pool.champion,memory,decide(kind,plans,pick){
        const index=nodes.length,options=plans.map(option),natural=pick
        const prefix=hash.copy().digest('hex')
        // Some decisions share a turn. Replay every earlier decision up to
        // the branch, including accepted interventions in this same turn.
        if(origin&&index<=force.at){
          const ref=parent.nodes[index]
          assert.equal(ref.kind,kind)
          assert.equal(ref.prefix,prefix)
          assert.equal(ref.natural,natural)
          assert.deepEqual(ref.options,options)
          if(index===force.at){pick=force.choice;applied=true}
          else pick=ref.selected
        }
        assert.ok(options[pick])
        nodes.push({kind,round:v.round,options,natural,selected:pick,origin:start,prefix,offset:trace.length})
        return pick
      }})
    })
    const result=play(game,players,(v,k)=>{
      if(k===seat)stats.turns++
      cost.turns++
      if(v.round!==lastRound){lastRound=v.round;cost.rounds++}
    },(v,k,a)=>{
      const entry=[k,v.round,a]
      trace.push(entry)
      hash.update(JSON.stringify(entry)+'\n')
      cost.actions++
      if(k===seat&&M.v1311Strike(a))stats.attacks++
    })
    if(origin)assert.ok(applied)
    const outcome={win:result.winner===seat,timeout:result.reason==='timeout',
      score:score(result,seat,map.limit),...stats,rounds:result.rounds,winner:result.winner,
      reason:result.reason,hp:result.hp,losses:result.losses,hash:hash.digest('hex')}
    return {nodes,trace,outcome,cost}
  }
  return {run,terrain}
}

// Keep the original untrained baseline and its random draw order intact.
function original(best,tried,random,depth){
  const queue=[]
  for(let i=best.nodes.length-1;i>=0;i--){
    const n=best.nodes[i]
    const key=n.prefix+'/'+n.kind
    const indices=n.options.map((_,j)=>j).filter(j=>j!==n.selected&&!tried.has(key+'/'+j))
    if(!indices.length)continue
    const direct=indices.find(j=>n.options[j].name==='direct')
    const choice=random.u()<.45?indices[0]:direct!=null&&random.u()<.4?direct:random.pick(indices)
    queue.push({at:i,key,kind:n.kind,choice})
  }
  if(!queue.length)return
  const kinds=[...new Set(queue.map(q=>q.kind))]
  const family=kinds[depth%kinds.length]
  const same=queue.filter(q=>q.kind===family)
  return depth===0?same[0]:random.pick(same)
}

// A loss with one move left is rarely repairable. Preserve exploration of
// late moves while giving the learned scorer a choice of earlier decisions.
// All masks are preferences. If the short list is empty, keep the full set.
function propose(best,tried,random,model,trials,depth,remaining){
  if(!model?.profile)return explore(best,tried,random,model)??original(best,tried,random,depth)
  assert.ok(['diverse','focused'].includes(model.profile))
  const all=[]
  for(const [at,n] of best.nodes.entries()){
    const key=n.prefix+'/'+n.kind
    for(const [choice,a] of n.options.entries()){
      if(choice===n.selected||tried.has(key+'/'+choice))continue
      const b=n.options[n.selected]
      const redundant=n.kind==='strategy'?(model.redundancy?.[pair(a,b)]??0)>.33:
        a.action&&JSON.stringify(a.action)===JSON.stringify(b.action)
      all.push({at,choice,key,kind:n.kind,round:n.round,redundant})
    }
  }
  if(!all.length)return
  let pool=model.budgetAware?affordable(all,best,remaining):all
  function prefer(predicate){
    const group=pool.filter(predicate)
    if(group.length)pool=group
  }
  if(random.u()>=.12){
    prefer(q=>!q.redundant)
    if(!best.outcome.win)prefer(q=>q.round<=best.outcome.turns*.7)
    if(model.profile==='diverse'){
      const counts=Map.groupBy(trials,t=>t.kind)
      const visits=q=>counts.get(q.kind)?.length??0
      const least=Math.min(...pool.map(visits))
      prefer(q=>visits(q)===least)
      prefer(q=>!trials.some(t=>t.round===q.round))
    }
  }
  if(model.trees?.length){
    const blocked=new Set(tried),allowed=new Set(pool)
    for(const q of all)if(!allowed.has(q))blocked.add(q.key+'/'+q.choice)
    const learned=explore(best,blocked,random,model)
    if(learned)return learned
  }
  // Select a decision first so a large menu cannot monopolise exploration.
  const positions=[...Map.groupBy(pool,q=>q.at).values()]
  return random.pick(random.pick(positions))
}

function arm(job,sim,root,planner,budget){
  const random=rng(['search',job.config.seed]),trials=[],tried=new Set()
  const cost={branches:0,actions:0,turns:0,rounds:0}
  let current=root,parent=-1,depth=0
  function step(move){
    const {at,choice,key}=move,node=current.nodes[at]
    tried.add(key+'/'+node.selected)
    tried.add(key+'/'+choice)
    const next=sim.run(current,move)
    const before=current.outcome,after=next.outcome
    const gain=round(after.score-before.score),accepted=gain>0
    // Rewinding past an accepted change removes it. The searcher must
    // beat the incumbent path, but the player needs a comparison against
    // its natural continuation from this exact prefix.
    const {options,selected,natural,offset}=node
    const {baseline}=reference(trials,parent,at,root.outcome,options[selected])
    trials.push({parent,at,choice,round:node.round,kind:node.kind,prefix:node.prefix,
      a:options[choice],b:options[selected],default:options[0],natural:options[natural],
      naturalIndex:natural,before:before.score,after,gain,accepted,changed:before.hash!==after.hash,
      baseline,effect:round(after.score-baseline.score),offset,suffix:next.trace.slice(offset),
      replayFrom:node.origin.offset,cost:next.cost})
    cost.branches++
    for(const k of Object.keys(next.cost))cost[k]+=next.cost[k]
    if(accepted){current=next;parent=trials.length-1;depth=0}
    else depth++
  }
  return {next:()=>propose(current,tried,random,planner,trials,depth,allowance(root,budget,cost)),step,
    result:()=>({...job,terrain:sim.terrain,root:root.outcome,trace:root.trace,rootCost:root.cost,
      cost,trials,best:parent,original:own(root.trace,job.seat),
      revised:parent<0?null:own(current.trace,job.seat)})}
}

export function search({probe,...job},pool,budget){
  assert.ok(Number.isSafeInteger(budget)&&budget>0)
  const paired=pool.challenger&&(probe??(job.i%4===rng([
    'evolution-probe',pool.challenger.stage,Math.floor(job.i/4)]).pick([0,1,2,3])))
  const game=open(job.config)
  try{
    const sim=session(game,job,pool),root=sim.run()
    const arms=[arm(job,sim,root,pool.planner,budget)]
    if(paired)arms.push(arm(job,sim,root,pool.challenger,budget))
    // Neither arm can inspect the other's branches. Stop both on exhaustion
    // and record all-seat work separately from the common branch budget.
    for(let i=0;i<budget;i++){
      const moves=arms.map(a=>a.next())
      if(moves.some(m=>!m))break
      arms.forEach((a,j)=>a.step(moves[j]))
    }
    const row=arms[0].result()
    if(paired)row.probe=arms[1].result()
    return row
  }finally{game.dispose()}
}
