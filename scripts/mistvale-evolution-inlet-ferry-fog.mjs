import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {constants,setPriority} from 'node:os'
import {lock} from './train-mistvale-v13-auto.mjs'
import {version,environment,packed} from './mistvale-evolution-jobs.mjs'
import {native,sources} from './mistvale-evolution-toll-eval-control.mjs'
import {home,digest,save} from './mistvale-evolution-inlet-purse-data.mjs'
import {protectedView} from './mistvale-evolution-inlet-sight.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {context} from './mistvale-evolution-inlet-ford-native.mjs'
import {session} from './mistvale-evolution-inlet-ferry-game.mjs'
import {policy} from './mistvale-evolution-inlet-ferry-fog-policy.mjs'
const revision=version([...sources('mistvale-evolution-inlet-ferry-fog.mjs')])
export const root=join(home,'ferry-fog',revision)
export const specs=[
  [5,8,15,8,0,3],[6,9,14,7,4,3],[4,8,16,9,-5,2],[5,9,16,8,5,3],
  [4,7,13,6,0,2],[6,8,18,10,-4,3],[5,8,15,0,0,3],[4,9,13,5,0,3],
  [7,9,18,10,0,3],[3,7,15,7,-5,2],[5,9,14,9,-6,3],[4,8,12,6,5,2],
  [6,10,16,8,0,3],[3,8,16,6,6,3],[4,8,15,0,0,3],[5,7,15,7,4,2],
  [5,9,18,8,0,0],[5,10,17,5,-5,3],[4,8,12,6,-4,3],[4,9,14,8,6,3],
  [3,6,12,6,0,1],[6,8,15,0,6,0],[7,10,18,8,-6,3],[5,8,10,5,0,3]
].map(([start,launch,ring,probe,wing,wind])=>({start,launch,ring,probe,wing,wind}))
export function run(mode){
  assert.ok(['run','audit','verify'].includes(mode))
  const verify=mode!=='run',i=7236,seat=1,source=context(i,seat)
  assert.equal(source.link,'116be938a587a56832d3677c7fd4abeb5e3bfb6936c349d23054a5e6bcbd38b5')
  const plan={revision,environment:environment(),split:'search',map:source.map,seat,origin:source.link,specs,
    stop:'After first win and at least four attempts or exhausted. Targeted failure only.'}
  const unlock=verify?()=>{}:lock(root)
  let undo,mask,job
  try{
    console.log(root)
    save(root,'plan',plan,verify)
    const M=native(),key=digest(plan)
    undo=installKnownForts(M)
    mask=protectedView(M)
    job=session(M,mask,source,seat,[...new Set(specs.map(t=>t.start))],root,key,mode)
    const rows=[]
    for(const [j,spec]of specs.entries()){
      if(!verify&&existsSync(join(root,'STOP')))return
      const name='fog-'+j,row=job.branch(name,spec,policy(spec))
      assert.ok(!row.b.win&&(!row.y.win||row.full))
      const {one}=packed(join(root,'forks',[i,seat,name].join('-')+'.json.gz'))
      const seen=one.observations.map(t=>t.value)
      const shots=one.orders[seat].filter(t=>t.action.kind==='attack').length
      const stats={first:seen.find(t=>t.visible)?.round??null,lord:seen.find(t=>t.lord)?.round??null,shots}
      const item={...row,stats}
      save(root,'case-'+j,item,verify)
      rows.push(item)
      console.log(j,row.commands,row.y.win,row.y.rounds,row.y.losses,stats)
      if(rows.length>=4&&rows.some(t=>t.y.win))break
    }
    save(root,'summary',{key,rows},verify)
  }finally{job?.close();mask?.close();undo?.();unlock()}
}
if(import.meta.main){
  setPriority(0,constants.priority.PRIORITY_BELOW_NORMAL)
  run(process.argv[2]?.replace(/^--/,''))
}
