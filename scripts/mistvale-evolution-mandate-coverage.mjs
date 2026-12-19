// Coverage ledger for training. Roll up the five full continuations and
// the targeted retries without counting duplicate solutions as new seats.
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {parseArgs} from 'node:util'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {preferred} from './mistvale-evolution-joint-compare.mjs'
import {panel,columns,dir as home} from './mistvale-evolution-mandate-data.mjs'
import {reopen} from './mistvale-evolution-mandate-reopen.mjs'
import {run as runStalled} from './mistvale-evolution-mandate-stalled.mjs'

const revision=version([import.meta.url,...['mandate-data','mandate-reopen','mandate-stalled','joint-compare']
  .map(t=>'mistvale-evolution-'+t+'.mjs')])
export function fold(base,retries){
  const logs=new Map(base.map(t=>[t.i+'-'+t.seat,{i:t.i,seat:t.seat,key:t.key,index:t.index,
    j:t.j,players:t.players,history:t.games.map((result,i)=>({source:columns[i],result}))}]))
  assert.equal(logs.size,base.length)
  const stages=[]
  function tally(source,attempts){
    const rows=[...logs.values()]
    const solved=rows.filter(t=>t.history.some(u=>u.result.win))
    const maps=Map.groupBy(rows,t=>t.key)
    const counts=[...maps.values()].map(g=>g.filter(t=>t.history.some(u=>u.result.win)).length)
    const unplayed=rows.filter(t=>!t.history.some(u=>u.result.win)&&
      new Set(t.history.map(u=>u.result.hash)).size===1)
    stages.push({source,attempts,solved:solved.length,any:counts.filter(k=>k).length,
      all:[...maps.values()].filter((g,k)=>counts[k]===g.length).length,unchanged:unplayed.length})
  }
  tally('initial',null)
  for(const {name,sets} of retries){
    let attempts=0
    assert.equal(new Set(sets.map(t=>t.id)).size,sets.length)
    for(const {id,steps,best} of sets){
      const t=logs.get(id)
      assert.ok(t)
      let parent=t.history[3].result
      for(const [i,a] of steps.entries()){
        assert.equal(a.parent,parent.hash)
        assert.ok(!a.result.win||a.result.winner===t.seat)
        assert.equal(a.accept??a.accepted,preferred(parent,a.result)===a.result)
        t.history.push({source:name,step:i,link:a.link,result:a.result})
        parent=preferred(parent,a.result)
        attempts++
      }
      assert.deepEqual(parent,best)
    }
    tally(name,attempts)
  }
  const rows=[...logs.values()].map(t=>{
    const pick=t.history.reduce((a,b)=>preferred(a.result,b.result)===a.result?a:b)
    return {...t,best:pick.result.win?pick:null}
  })
  const remaining=rows.filter(t=>!t.best).map(t=>[t.i,t.seat])
  const summary={stages,maps:new Set(rows.map(t=>t.key)).size,seats:rows.length,
    remaining:remaining.length,hash:digest(rows),todo:digest(remaining)}
  return {rows,remaining,summary}
}
export async function coverage({through=4,verify=false}={}){
  const opened=reopen({through,verify:true})
  const stalled=await runStalled({through,verify:true})
  const panels=Array.from({length:through+1},(_,k)=>panel(k))
  const plan={revision,through,panels:panels.map(t=>t.summary.hash),opened:opened.summary,stalled:stalled.summary}
  const key=digest(plan),dir=join(home,'coverage',key)
  const out=fold(panels.flatMap(t=>t.rows),[
    {name:'reopen',sets:opened.sets.map(t=>({id:t.id,steps:t.rows,best:t.result}))},
    {name:'stalled',sets:stalled.rows.map(t=>({id:t.id,steps:t.attempts,best:t.best}))}
  ])
  const sealed=verify||existsSync(join(dir,'summary.json'))
  for(const [name,data] of Object.entries({plan,rows:out.rows,remaining:out.remaining,summary:{key,...out.summary}}))
    write(dir,name,data,sealed)
  console.log(JSON.stringify({key,...out.summary}))
  return {dir,key,...out}
}
if(import.meta.main){
  const {values:v}=parseArgs({options:{through:{type:'string'},verify:{type:'boolean'}}})
  await coverage({...v,through:Number(v.through??4)})
}
