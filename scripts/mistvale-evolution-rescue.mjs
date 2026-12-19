// A replay laboratory for *training* maps only. One live game owns all
// checkpoints. Never give the player a snapshot or any search metadata.
import assert from 'node:assert/strict'
import {open} from './mistvale-v138-ffa.mjs'
import {rng} from './mistvale-v138-maps.mjs'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {session,propose} from './mistvale-evolution-kernel.mjs'
import {rankFrontier} from './mistvale-evolution-frontier.mjs'

export const traceHash=trace=>digest(trace.map(a=>JSON.stringify(a)+'\n').join(''))
const better=(a,b)=>a.win!==b.win?a.win:a.score>b.score
const unique=edits=>edits.map(t=>t.at+':'+t.kind+':'+t.choice).join('|')
export function revise(edits,t){
  const earlier=edits.filter(e=>e.at<t.at)
  return t.choice===t.naturalIndex?earlier:[...earlier,{at:t.at,kind:t.kind,choice:t.choice}]
}
export function signatures(row){
  const seen=new Set(['']),trials=[]
  let best={id:'root',outcome:row.root,edits:[]}
  for(const [arm,path] of [['main',row],['probe',row.probe]])if(path){
    assert.equal(path.root.hash,row.root.hash)
    const chain=[]
    for(const [i,t] of path.trials.entries()){
      assert.ok(t.parent<i&&t.parent>=-1)
      const parent=chain[t.parent]
      const edits=revise(parent?.edits??[],t)
      const item={id:arm+'/'+i,outcome:t.after,edits,arm,index:i}
      chain.push(item)
      const signature=unique(edits)
      if(!seen.has(signature)){trials.push(item);seen.add(signature)}
      if(better(item.outcome,best.outcome))best=item
    }
  }
  return {seen,best,trials}
}
function blocked(parent,seen){
  const tried=new Set()
  for(const [at,n] of parent.path.nodes.entries()){
    for(let choice=0;choice<n.options.length;choice++){
      if(choice===n.selected)continue
      const key=unique(revise(parent.edits,{at,kind:n.kind,choice,naturalIndex:n.natural}))
      if(seen.has(key))tried.add(n.prefix+'/'+n.kind+'/'+choice)
    }
  }
  return tried
}
const clamp=x=>Math.max(-1,Math.min(1,x))
// Losses often all score -0.85. Break ties for expansion only, using the
// controlled side's survival, effective repeat attacks and promotions.
// Do not change the terminal score or count a longer loss as a rescue.
export function progress(path,seat){
  const attackers=new Set(),shots=new Set(),promoted=new Set(),converted=new Set()
  for(const [k,round,a] of path.trace)if(k===seat){
    if(a.kind==='promote')promoted.add(a.id)
    if(a.kind==='attack'){
      attackers.add(a.id)
      shots.add(round+'/'+a.id)
      if(promoted.has(a.id))converted.add(a.id)
    }
  }
  return {turns:path.outcome.turns,repeat:shots.size-attackers.size,developed:converted.size,
    attacks:path.outcome.attacks}
}
function promise(p,root){
  return .13*clamp((p.turns-root.turns)/6)+.13*clamp((p.repeat-root.repeat)/8)+
    .13*clamp((p.developed-root.developed)/3)+.08*clamp((p.attacks-root.attacks)/15)
}
function choose(paths,seen,remaining,step){
  const candidates=[]
  for(const parent of paths){
    const moves=rankFrontier(parent.path,blocked(parent,seen),remaining)
    const last=parent.edits.at(-1)?.at??-1
    for(const move of moves){
      if(move.at<=last)continue
      const n=parent.path.nodes[move.at]
      const left=parent.path.outcome.turns-n.round
      const start=n.round/Math.max(1,parent.path.outcome.turns)
      const opportunity=start<=.55&&left>=5&&(move.kind==='opening'||
        move.kind==='strategy'&&['guard','reserve','battery'].includes(n.options[move.choice].name))
      const merit=move.score+.19*Number(opportunity)+parent.promise-
        .13*Math.max(0,parent.edits.length-1)-.15*Math.log2(1+parent.visits)
      candidates.push({parent,move,merit})
    }
  }
  if(!candidates.length)return
  // Periodically return to the untouched game; several edits can look
  // strong in one continuation while an earlier fork remains unexplored.
  const focus=step%4===0?candidates.filter(t=>!t.parent.edits.length):
    step%4===2?candidates.filter(t=>t.parent.edits.length):[]
  return (focus.length?focus:candidates).sort((a,b)=>b.merit-a.merit)[0]
}
function member(id,path,edits,seat,base){
  const signals=progress(path,seat)
  return {id,path,edits,signals,visits:0,promise:base?promise(signals,base):0}
}
function expand(sim,parent,move,id,seat,base){
  const {at,choice}=move,node=parent.path.nodes[at]
  assert.ok(node&&node.options[choice]&&node.selected!==choice)
  const edits=revise(parent.edits,{at,kind:node.kind,choice,naturalIndex:node.natural})
  const path=sim.run(parent.path,{at,choice})
  return member(id,path,edits,seat,base)
}
function recover(sim,row){
  const {seat}=row,bank=signatures(row)
  const path=sim.run(null)
  assert.equal(sim.terrain,row.terrain)
  assert.deepEqual(path.outcome,row.root,'Frozen root diverged')
  assert.equal(traceHash(path.trace),row.root.hash)
  const root=member('root',path,[],seat)
  const cache=new Map([['',root]])
  const work={root:path.cost.actions,restore:0}
  function restore(record){
    let p=root
    for(const edit of record.edits){
      const key=unique([...p.edits,edit])
      if(!cache.has(key)){
        const next=expand(sim,p,edit,record.id,seat,root.signals)
        work.restore+=next.path.cost.actions
        cache.set(key,next)
      }
      p=cache.get(key)
    }
    assert.deepEqual(p.path.outcome,record.outcome,'Archived continuation changed')
    return {...p,id:record.id}
  }
  const best=restore(bank.best)
  const parents=[root]
  if(best.id!==root.id)parents.push(best)
  // A single shared warm start, disclosed separately from the new trials.
  const neutral=bank.trials.filter(t=>t.edits.length===1&&t.outcome.hash!==root.path.outcome.hash&&
    t.outcome.hash!==best.path.outcome.hash&&t.outcome.turns>=row.root.turns+3)
    .sort((a,b)=>b.outcome.attacks-a.outcome.attacks||b.outcome.turns-a.outcome.turns)[0]
  if(neutral)parents.push(restore(neutral))
  return {parents,best,work,seen:bank.seen}
}

function runArm(sim,row,shared,planner,budget,mode){
  const paths=shared.parents.map(p=>({...p})),seen=new Set(shared.seen)
  const root=paths[0],random=rng(['rescue',row.i]),trials=[]
  const cap=Math.ceil(row.rootCost.actions*budget*.75)
  let incumbent=paths.find(p=>p.id===shared.best.id),spent=0,depth=0
  while(!incumbent.path.outcome.win&&trials.length<budget&&spent<cap){
    const remaining=cap-spent
    let task
    if(mode==='greedy'){
      const move=propose(incumbent.path,blocked(incumbent,seen),random,planner,trials,depth,remaining)
      if(move)task={parent:incumbent,move}
    }else task=choose(paths,seen,remaining,trials.length)??choose(paths,seen,Infinity,trials.length)
    if(!task)break
    const {parent,move}=task
    const n=parent.path.nodes[move.at]
    const child=expand(sim,parent,move,'trial/'+trials.length,row.seat,root.signals)
    const key=unique(child.edits)
    assert.ok(!seen.has(key),'Repeated sequence of interventions')
    seen.add(key)
    const {outcome:after,cost,trace}=child.path
    const before=parent.path.outcome,prior=incumbent.path.outcome
    spent+=cost.actions
    const eligible=spent<=cap
    const accepted=eligible&&better(after,prior)
    assert.equal(trace.length-n.origin.offset,cost.actions)
    const record={parent:parent.id,incumbentBefore:incumbent.id,edits:child.edits,
      at:move.at,round:n.round,choice:move.choice,kind:n.kind,prefix:n.prefix,
      naturalIndex:n.natural,a:n.options[move.choice],b:n.options[n.selected],
      natural:n.options[n.natural],before:before.score,gain:after.score-before.score,
      after,eligible,accepted,changed:after.hash!==before.hash,signals:child.signals,
      replayFrom:n.origin.offset,offset:n.offset,suffix:trace.slice(n.offset),cost,spent}
    trials.push(record)
    parent.visits++
    if(!eligible)break
    if(accepted){incumbent=child;depth=0}else depth++
    if(accepted||mode==='beam'&&record.changed&&child.edits.length<=3)paths.push(child)
  }
  return {cap,spent,trials,best:incumbent.id,outcome:incumbent.path.outcome,edits:incumbent.edits}
}
export function rescue(row,pool,planner,budget=12){
  assert.ok(Number.isSafeInteger(budget)&&budget>=1&&budget<=64)
  assert.ok(row.config.seed>0&&row.config.seed<0x80000000&&(!row.split||row.split==='search'))
  assert.ok(!row.root.win)
  const game=open(row.config)
  try{
    const sim=session(game,row,pool),shared=recover(sim,row)
    assert.ok(!shared.best.path.outcome.win,'Already solved')
    const result={i:row.i,seed:row.config.seed,seat:row.seat,rival:row.rival,sides:row.config.sides,
      root:row.root,initial:shared.best.path.outcome,incumbent:shared.best.id,work:shared.work,
      prior:shared.seen.size-1,parents:shared.parents.map(p=>({id:p.id,edits:p.edits,signals:p.signals}))}
    for(const mode of ['greedy','beam'])result[mode]=runArm(sim,row,shared,planner,budget,mode)
    return result
  }finally{game.dispose()}
}
