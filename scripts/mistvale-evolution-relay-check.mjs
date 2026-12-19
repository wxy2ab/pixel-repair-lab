import assert from 'node:assert/strict'
import {parseArgs} from 'node:util'
import {join,dirname} from 'node:path'
import {existsSync} from 'node:fs'
import {digest,read} from './mistvale-v13-auto-jobs.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {label} from './mistvale-evolution-reactive-source.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {home} from './mistvale-evolution-relay-games.mjs'
import {better} from './mistvale-evolution-relay-learn.mjs'
import {replay} from './mistvale-evolution-relay-replay.mjs'
import {solve} from './mistvale-evolution-relay-solve.mjs'
import {search} from './mistvale-evolution-relay-driver.mjs'

export function selectWins({db,rows}){
  const selected=[]
  for(const [i,list] of rows.entries()){
    let old
    for(const t of list){
      if(!t.win||!better(t,old))continue
      assert.equal(t.stream,0)
      selected.push({i,program:t.program,link:t.link})
      old=t
    }
  }
  return selected
}
function expected(db,selection){
  return selection.map(({i,program,link})=>{
    const {win,hash,link:key,rounds,losses,actions}=db.load(db.job(i,program))
    assert.equal(win,true)
    assert.equal(link,key)
    return {i,stage:db.tasks[i].stage,map:db.tasks[i].i,hash,link,rounds,losses,actions}
  })
}
export async function check(bundle,{threads=4,verify=false,layer='focus'}={}){
  const {db,last,key}=bundle,{group,step}=last
  assert.ok(['search','focus'].includes(layer))
  const path=join(home,'confirmed',layer,group)
  const unlock=verify?()=>{}:lock(path)
  try{
    const selection=selectWins(bundle),all=expected(db,selection)
    // A match carried over to a later round is checked against its original
    // uncached replay. Keep proofs per game so a restart can reuse them.
    const file=t=>join(home,'confirmed','games',t.link+'.json')
    const pending=selection.filter(t=>!existsSync(file(t)))
    if(pending.length){
      assert.ok(!verify,'Missing uncached confirmation')
      const results=await replay(db,pending,threads)
      assert.deepEqual(results,expected(db,pending))
      for(const t of results)write(dirname(file(t)),t.link,t)
    }
    for(const t of all)assert.deepEqual(read(file(t)),t)
    const ids=[...new Set(all.map(t=>label(db.tasks[t.i])))]
    const summary={layer,group,step,key,verified:all.length,ids,improvements:all.length-ids.length,
      actions:all.reduce((s,g)=>s+g.actions,0)}
    const report={...summary,games:all,selection:digest(selection)}
    write(path,'round-'+step,report,verify)
    console.log(JSON.stringify(summary))
    return report
  }finally{unlock()}
}
if(import.meta.main){
  const {values:v}=parseArgs({options:{group:{type:'string'},until:{type:'string'},
    layer:{type:'string'},threads:{type:'string'},verify:{type:'boolean'}}})
  const load=v.layer==='search'?solve:search
  for(const group of v.group.split(',')){
    const bundle=await load({group,until:Number(v.until),verify:true})
    await check(bundle,{...v,threads:Number(v.threads??4)})
  }
}
