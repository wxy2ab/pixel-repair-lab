// Terrain is a grouping key only. Full terminal and other seats' parent wins
// are legal inputs exclusively for post-game repair, never for live play.
import assert from 'node:assert/strict'
import {better,arms} from './mistvale-evolution-beacon-search.mjs'
import {verifyResult} from './mistvale-evolution-beacon-adapt.mjs'
import {signals,conditional,forecast,point} from './mistvale-evolution-tempo-signals.mjs'

const allowed=[...arms,'joint','solo']
export function start(rows){
  const groups=Map.groupBy(rows,t=>t.terrain)
  const out=[]
  for(const [map,group] of groups){
    const covered=group.some(t=>t.request.base.win)
    const size=group[0].request.players
    assert.ok(map&&size===group.length&&group.every(t=>t.request.players===size))
    const mean=group.reduce((n,t)=>n+t.request.base.actions,0)/size
    for(const {request:s} of group){
      assert.ok(new Set(s.options).size===s.options.length&&s.options.every(a=>allowed.includes(a)))
      assert.ok(s.options.every(k=>point(s,k)))
      out.push({s,map,covered,mean})
    }
  }
  assert.equal(new Set(out.map(t=>t.s.id)).size,out.length)
  return out
}
function context({s,covered,mean},arm,mode){
  const b=s.base,left=b.rounds-s.turns[arm]
  const size='players/'+s.players
  const keys=[size,'time/'+Number(b.timeout),'type/'+s.eliminate,
    'duration/'+(left<10?0:left<20?1:2),
    'length/'+Math.min(7,Math.floor(b.actions/700)),'choices/'+s.options.length]
  if(mode!=='noMap')keys.push('covered/'+Number(covered),'relative/'+(b.actions<mean*.8?-1:b.actions>mean*1.2?1:0),
    size+'/covered/'+Number(covered))
  if(mode!=='noSignal')keys.push(...signals(arm,point(s,arm)).slice(1))
  return keys
}
const partition=(s,k)=>k+'/'+Number(s.base.win)
function record(table,keys,values){
  for(const key of ['all',...keys]){
    const t=table[key]??={n:0}
    t.n++
    for(const [name,v] of Object.entries(values))t[name]=(t[name]??0)+v
  }
}
export function update(model,rows,paid=null,mode='tempo'){
  const log=paid&&new Map(paid.flatMap(t=>t.log.filter(o=>o.result).map(o=>[o.id+'/'+o.arm,o.result])))
  const outcomes=new Map(rows.map(t=>[t.request.id,t.results]))
  for(const t of start(rows)){
    const {s}=t
    for(const k of s.options){
      const pub=model.policy[k]??={offers:{},loss:{},win:{}}
      const keys=signals(k,point(s,k))
      record(pub.offers,keys,{won:Number(s.base.win)})
      const reply=log?log.get(s.id+'/'+k):outcomes.get(s.id)[k]
      if(!reply){assert.ok(log);continue}
      verifyResult(reply)
      record(s.base.win?pub.win:pub.loss,keys,{flip:Number(reply.win!==s.base.win)})
      const table=model.tables[partition(s,k)]??={}
      record(table,context(t,k,mode),{success:+better(s.base,reply),price:reply.actions})
      model.trials++
    }
  }
  return model
}
export const empty=()=>({policy:{},tables:{},trials:0})
function predict(model,t,k,mode){
  const {s}=t,b=s.base,keys=context(t,k,mode)
  const table=model.tables[partition(s,k)]??{}
  let probability=conditional(table,keys,'success',.18,6)
  if(mode!=='noSignal'&&!b.win){
    probability=.7*probability+.3*forecast(model.policy,k,point(s,k)).save
  }
  // A late change in deployment may have too little time to take effect.
  // Use each arm's own timing record, including different odds for a late attack.
  const window=table[keys.find(k=>k.startsWith('duration/'))]
  if(window)probability=(probability*7+window.success)/(7+window.n)
  const typical=conditional(table,keys,'price',1500,4)
  const price=Math.max(300,.52*b.actions+.48*typical)
  return {probability,price}
}
const paired=(a,b)=>[ ['joint','solo'],['march','group'] ].some(pair=>pair.includes(a)&&pair.includes(b))
export async function search(starts,model,mode,budget,refine,execute){
  assert.ok(['tempo','fixed','full','noMap','noSignal'].includes(mode))
  assert.ok(Number.isSafeInteger(budget)&&budget>0&&typeof refine==='boolean')
  const pool=[],won=new Set(),best=new Map(),log=[],attempts=new Map(),failed=new Map()
  let spent=0
  for(const t of starts)if(t.s.base.win===refine)for(const arm of t.s.options){
    pool.push({...t,arm,...predict(model,t,arm,mode)})
  }
  while(pool.length&&spent<budget){
    for(const item of pool){
      const {s,map,arm,covered,probability,price}=item
      const missing=mode!=='noMap'&&!refine&&!covered&&!won.has(map)
      const failures=failed.get(s.id)??[]
      // Failed near-duplicates cost a slot. Do not prune a route outright.
      const redundancy=failures.some(k=>paired(k,arm))?.45:1
      const breadth=missing?1+2.5/(1+.4*(attempts.get(map)??0)):1
      item.score=probability/price*breadth*redundancy/(1+.18*failures.length)
    }
    pool.sort((a,b)=>b.score-a.score||a.s.base.actions-b.s.base.actions)
    const {s,arm,map,probability,price,score}=pool.shift(),{id}=s
    const {actions,result}=await execute(id,arm,budget-spent)
    assert.ok(Number.isSafeInteger(actions)&&actions>0&&spent+actions<=budget)
    spent+=actions
    const entry={id,arm,spent,actions,probability,price,score,retry:failed.has(id)||best.has(id)}
    if(!result){
      assert.equal(spent,budget)
      log.push(entry)
      break
    }
    verifyResult(result)
    assert.equal(result.actions,actions)
    const improved=better(best.get(id)?.result??s.base,result)
    log.push({...entry,result,improved})
    if(improved)best.set(id,{id,arm,base:s.base,result})
    else failed.set(id,[...failed.get(id)??[],arm])
    if(!refine){
      attempts.set(map,(attempts.get(map)??0)+1)
      if(improved){
        won.add(map)
        for(let j=pool.length-1;j>=0;j--)if(pool[j].s.id===id)pool.splice(j,1)
      }
    }
  }
  return {mode,budget,refine,spent,log,winners:[...best.values()]}
}
