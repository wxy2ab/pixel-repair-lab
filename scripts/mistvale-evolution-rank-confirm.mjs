// Reconstruct and verify all assignments and trajectories, then replay each
// unique winning job without the trajectory cache or the search rank cache.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {parseArgs} from 'node:util'
import {lock} from './train-mistvale-v13-auto.mjs'
import {digest,read} from './mistvale-v13-auto-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {home} from './mistvale-evolution-relay-games.mjs'
import {replay} from './mistvale-evolution-relay-replay.mjs'
import {dir} from './mistvale-evolution-rank-games.mjs'
import {cohorts,pair,compact} from './mistvale-evolution-rank-panel.mjs'
import {freeze,planFor} from './mistvale-evolution-rank-guided.mjs'
import {arms,merge,summarize} from './mistvale-evolution-rank-results.mjs'

const folder=join(dir,'confirmed')
export function winners(rows){
  const seen=new Set(),list=[]
  for(const t of rows)for(const arm of arms){
    const {win,hash,link,rounds,losses,actions,program}=t[arm][0]
    if(!win||seen.has(link))continue
    seen.add(link)
    const {stage,i,id,origin,index}=t
    list.push({index,game:{stage,i,id,origin,arm,hash,link,rounds,losses,actions,program}})
  }
  return list
}
async function audit(pack,group,{threads,verify}){
  const {db,report,plan}=await pair(pack.inputs[group],{verify:true})
  const history=read(join(home,'focus',group,'round-4.json'))
  const guided=planFor(pack,group),target=join(dir,'guided',group)
  write(target,'plan',guided,true)
  const results={key:digest(guided),games:guided.schedule.map(t=>compact(db.load(db.job(t.index,t.program))))}
  write(target,'outcomes',results,true)
  const data=merge(group,plan,report,guided,results)
  for(const t of data){
    const original=history.games[t.index]
    assert.equal(original.id,t.id)
    const round=original.history.filter(h=>h.generation===4)
    assert.equal(round.length,1)
    assert.equal(round[0].link,t.ranked[0].link)
    assert.equal(round[0].hash,t.ranked[0].hash)
  }
  const selected=winners(data)
  const missing=selected.filter(({game})=>{
    const path=join(folder,'games',game.link+'.json')
    if(!existsSync(path))return true
    assert.deepEqual(read(path),game)
    return false
  })
  if(missing.length){
    assert.ok(!verify,'Missing replay')
    const checked=await replay(db,missing.map(({index:i,game})=>({i,link:game.link,program:game.program})),threads)
    assert.equal(checked.length,missing.length)
    for(const {game,index} of missing){
      const {hash,link,rounds,losses,actions,stage,i:map}=game
      assert.deepEqual(checked.find(t=>t.link===link),{hash,link,rounds,losses,actions,stage,map,i:index})
      write(join(folder,'games'),link,game)
    }
  }
  console.log(JSON.stringify({group,verified:selected.length,replayed:missing.length}))
  return selected.map(t=>t.game)
}
export async function confirm({threads=4,verify=false}={}){
  const unlock=verify?()=>{}:lock(folder)
  try{
    const pack=await freeze()
    const games=[]
    for(const group of cohorts)games.push(...await audit(pack,group,{threads,verify}))
    const study=summarize(verify)
    assert.deepEqual(games,winners(study.rows).map(t=>t.game))
    const result={source:digest(study),games}
    write(folder,'summary',result,verify)
    console.log(JSON.stringify({source:result.source,confirmed:games.length,covered:study.union.won.length}))
    return result
  }finally{unlock()}
}
if(import.meta.main){
  const {values:v}=parseArgs({options:{threads:{type:'string'},verify:{type:'boolean'}}})
  if(v.threads)v.threads=Number(v.threads)
  await confirm(v)
}
