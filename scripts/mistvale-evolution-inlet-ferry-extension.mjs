import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {native,sources} from './mistvale-evolution-toll-eval-control.mjs'
import {home,digest,save} from './mistvale-evolution-inlet-purse-data.mjs'
import {protectedView} from './mistvale-evolution-inlet-sight.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {context} from './mistvale-evolution-inlet-ford-native.mjs'
import {session} from './mistvale-evolution-inlet-ferry-game.mjs'
import {turns} from './mistvale-evolution-inlet-ferry-position.mjs'
import {setup} from './mistvale-evolution-inlet-ferry-panel.mjs'
import {extra,execute} from './mistvale-evolution-inlet-ferry-lineup.mjs'
const revision=version([...sources('mistvale-evolution-inlet-ferry-extension.mjs')])
export const root=join(home,'ferry-extension',revision)
export const schedule=plan=>({revision,extra,key:digest(plan)})
export function run(mode,limit=84){
  assert.ok(['run','audit','verify'].includes(mode))
  assert.ok(Number.isInteger(limit)&&limit>0&&limit<=84)
  const verify=mode!=='run',panel=setup(),plan=schedule(panel),key=digest(plan)
  const unlock=verify?()=>{}:lock(root)
  let mask,undo
  try{
    console.log(root)
    save(root,'plan',plan,verify)
    const M=native()
    undo=installKnownForts(M)
    mask=protectedView(M)
    const all=[]
    for(const [j,map] of panel.maps.slice(0,limit).entries()){
      const {i,seats}=map,label='map-'+j,dir=join(root,String(i)),rows=[]
      const closed=existsSync(join(root,label+'.json'))
      for(const seat of seats){
        const ctx=context(i,seat)
        assert.deepEqual(ctx.map,map)
        const job=session(M,mask,ctx,seat,turns,dir,key,closed&&!verify?'audit':mode)
        try{
          const trials={}
          for(const spec of extra){
            if(!verify&&existsSync(join(root,'STOP')))return
            const {name}=spec,t=job.branch(name,spec,execute(spec),false)
            trials[name]={y:t.y,seal:t.seal,commands:t.commands,offset:t.offset}
            if(!verify&&!closed)console.log(j,i,seat,name)
          }
          rows.push({i,seat,link:ctx.link,trials})
        }finally{job.close()}
      }
      const stamp={key,j,i,rows}
      save(root,label,stamp,verify||closed)
      all.push(digest(stamp))
    }
    if(limit===panel.maps.length)save(root,'summary',{key,all},verify)
  }finally{mask?.close();undo?.();unlock()}
}
if(import.meta.main)run(process.argv[2]?.replace(/^--/,''),Number(process.argv[3]??84))
