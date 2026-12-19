// Open-ended, resumable, best-first search over an expanding action set.
// Keep the frontier of losing branches. The last confirmed win is terminal.
// Store only choices and public features on disk; checkpoints stay in RAM.
import assert from 'node:assert/strict'
import {open} from './mistvale-v138-ffa.mjs'
import {session} from './mistvale-evolution-kernel.mjs'
import {withOrders} from './mistvale-evolution-openings.mjs'
import {rankFrontier} from './mistvale-evolution-frontier.mjs'
import {progress,traceHash} from './mistvale-evolution-rescue.mjs'
import {confirm} from './mistvale-evolution-confirm.mjs'

const clip=t=>Math.max(-1,Math.min(1,t))
function priority(a,round,turns){
  const x=a.x,phase=round/turns,ready=x.ready,threat=x.danger
  const timing=1-Math.min(1,Math.abs(phase-.45)*2)
  const resources=clip(x.funds/130)
  switch(a.name){
    case 'rally':return 1.1+.4*timing+.25*ready+.18*resources-.18*threat
    case 'rush':return .65+.43*ready+.38*resources+.44*timing-.13*threat
    case 'save':return .75+.27*timing+.23*ready+.26*resources
    case 'shelter':case 'counter':return 1.15+.34*clip(threat/2)+.22*timing
    case 'advance':return .87+.32*timing+.14*x.contact
    case 'range':case 'speed':return .78+.25*timing+.18*clip(threat)
    default:return .96+.3*x.base+.16*timing
  }
}
function frontier(path,last){
  const options=[]
  // A first edit must use the additional grammar. Descendants can freely
  // compose it with the original strategy, opening and assist decisions.
  for(const [at,n] of path.nodes.entries())if(at>last&&n.kind==='order'){
    for(const [choice,a] of n.options.entries())if(choice!==n.selected){
      const score=priority(a,n.round,path.outcome.turns)
      options.push({at,choice,score,kind:n.kind,name:a.name,round:n.round})
    }
  }
  if(last>=0)for(const q of rankFrontier(path)){
    if(q.at<=last||q.kind==='order')continue
    const n=path.nodes[q.at],a=n.options[q.choice]
    options.push({at:q.at,choice:q.choice,kind:q.kind,round:n.round,name:a.name,score:.58+q.score})
  }
  return options
}
function improvement(item,root){
  const a=item.signals,b=root.signals
  return .38*clip((a.turns-b.turns)/6)+.27*clip((a.attacks-b.attacks)/8)+
    .24*clip((a.repeat-b.repeat)/5)+.12*clip((a.developed-b.developed)/2)+
    .12*clip((item.outcome.score-root.outcome.score)/.5)
}
// Allocate regular turns to the unmodified game, a promising continuation,
// and less visited branches. A child can retain a worse immediate score.
export function nextBranch(records){
  const n=records.length-1,visits=records.map(()=>0),seen=new Set(),names=new Map()
  const key=(i,q)=>i+'/'+q.at+'/'+q.choice
  for(const t of records.slice(1)){
    visits[t.parent]++
    seen.add(key(t.parent,t.move))
    names.set(t.move.name,(names.get(t.move.name)??0)+1)
  }
  let best,top=-Infinity
  for(const [parent,t] of records.entries()){
    if(t.outcome.win)return
    const focus=n%4===0||n%4===1
    const bonus=Number(focus===(parent===0))*3
    const potential=improvement(t,records[0])
    for(const q of t.options){
      if(seen.has(key(parent,q)))continue
      const age=Math.log2(1+visits[parent])
      const novelty=Math.log2(1+(names.get(q.name)??0))
      const score=bonus+potential+q.score-.18*age-.2*novelty-.15*t.depth
      if(score>top){best={parent,move:q};top=score}
    }
  }
  return best
}
export function lineage(records,i){
  const edits=[]
  while(i>0){
    const {move,parent}=records[i]
    assert.ok(parent>=0&&parent<i)
    edits.push({at:move.at,kind:move.kind,choice:move.choice})
    i=parent
  }
  return edits.reverse()
}

function extend(row,pool,archive,until,save){
  const game=open(row.config)
  try{
    const sim=session(game,row,pool)
    assert.equal(sim.terrain,row.terrain)
    const cache=new Map(),records=archive.records,seen=new Set(records.map(t=>t.outcome.hash))
    function replay(i){
      if(!cache.has(i)){
        const t=records[i]
        const p=i?sim.run(replay(t.parent),t.move):sim.run(null)
        assert.deepEqual(p.outcome,t.outcome,'Restored branch diverged')
        assert.deepEqual(p.cost,t.cost)
        assert.deepEqual(t.options,t.duplicate?[]:frontier(p,t.move?.at??-1))
        cache.set(i,p)
        archive.restored+=p.cost.actions
      }
      return cache.get(i)
    }
    function append(path,parent,move){
      const {cost,outcome,trace}=path
      const duplicate=seen.has(outcome.hash)
      const t={parent,move,depth:parent<0?0:records[parent].depth+1,outcome,cost,
        signals:progress(path,row.seat),duplicate,options:duplicate?[]:frontier(path,move?.at??-1)}
      assert.equal(outcome.hash,traceHash(trace))
      if(move){
        const n=cache.get(parent).nodes[move.at]
        assert.equal(n.kind,move.kind)
        assert.equal(n.options[move.choice].name,move.name)
        assert.equal(trace.length-n.origin.offset,cost.actions)
        Object.assign(t,{prefix:n.prefix,option:n.options[move.choice],from:n.origin.offset,
          offset:n.offset,suffix:trace.slice(n.offset)})
      }
      seen.add(outcome.hash)
      cache.set(records.length,path)
      records.push(t)
      if(outcome.win){
        const edits=lineage(records,records.length-1)
        const replayed=confirm(row,pool,edits,outcome)
        assert.deepEqual(replayed.trace,trace)
        archive.win={edits,points:replayed.points,actions:trace.length}
      }
      save(archive)
    }
    if(!records.length){
      const p=sim.run(null)
      assert.deepEqual(p.outcome,row.root)
      assert.equal(traceHash(p.trace),traceHash(row.trace))
      append(p,-1,null)
    }
    while(!archive.win&&records.length<=until){
      const q=nextBranch(records)
      if(!q)break
      const parent=replay(q.parent)
      append(sim.run(parent,q.move),q.parent,q.move)
    }
    return archive
  }finally{game.dispose()}
}
export function explore(row,pool,until,archive={records:[],restored:0},save=()=>{}){
  assert.ok(row.config.seed>0&&row.config.seed<0x80000000&&(!row.split||row.split==='search'))
  assert.ok(!row.root.win&&Number.isSafeInteger(until)&&until>0)
  return withOrders(()=>extend(row,pool,archive,until,save))
}
