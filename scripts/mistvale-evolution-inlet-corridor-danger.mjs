import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {lock} from './train-mistvale-v13-auto.mjs'
import {native,sources} from './mistvale-evolution-toll-eval-control.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {protectedView} from './mistvale-evolution-inlet-sight.mjs'
import {artifact} from './mistvale-evolution-inlet-grid-snap.mjs'
import {home,get,grid,stage,digest,save} from './mistvale-evolution-inlet-purse-data.mjs'
import {replayEnds} from './mistvale-evolution-inlet-corridor-round.mjs'
import {observe} from './mistvale-evolution-inlet-corridor-view.mjs'
const revision=version([...sources('mistvale-evolution-inlet-corridor-danger.mjs')])
export const root=join(home,'corridor-danger',revision)
function batch(index,M,mask,input){
  const dir=join(grid,String(index),input.stamp.grid)
  const current={plan:get(dir,'plan'),rows:get(dir,'rows'),dir,grid:input.stamp.grid}
  const out=[]
  for(const [i,group] of Map.groupBy(input.data,t=>t.i)){
    const map=input.maps.get(i),j=current.rows.findIndex(t=>t.i===i)
    if(map.config.victory!=='leaders')continue
    const item=artifact(current,j,'base')
    for(const t of group)assert.deepEqual(t.results.base,terminal(item.one.data,t.seat))
    out.push({i,terrain:map.terrain,players:map.players,points:replayEnds(M,mask,map,item.one.data,observe,7,14)})
  }
  assert.ok(out.length>0)
  return out
}
export function run(last,verify){
  assert.ok(Number.isInteger(last)&&last>=184&&last<=210)
  const release=lock(root),M=native(),undo=installKnownForts(M),mask=protectedView(M)
  try{
    const plan={revision,split:'search',from:184,to:210,trainEnd:204,window:[7,14]}
    save(root,'plan',plan,verify)
    const pages=[]
    console.log(root)
    for(let index=184;index<=last;index++){
      const name='batch-'+index,input=stage(index),done=existsSync(join(root,name+'.json'))
      const rows=done&&!verify?get(root,name).rows:batch(index,M,mask,input)
      const page={revision,index,grid:input.stamp,paired:input.seal,hash:digest(rows),rows}
      save(root,name,page,done||verify)
      pages.push(digest(page))
      console.log(JSON.stringify({index,n:rows.length,points:rows.reduce((n,t)=>n+t.points.length,0)}))
    }
    if(last===210)save(root,'summary',{plan:digest(plan),pages},verify)
  }finally{mask.close();undo();release()}
}
if(import.meta.main)run(Number(process.argv[2]??210),process.argv[3]==='--verify')
