// First seal all challengers, then generate that panel. Completed files
// are immutable. An interrupted job can be resumed with the same command.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {parseArgs} from 'node:util'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {cycle} from './mistvale-evolution-entry-cycle.mjs'
import {review} from './mistvale-evolution-entry-review.mjs'
import {trials} from './mistvale-evolution-mandate-games.mjs'
import {dir as home,panel,assemble} from './mistvale-evolution-mandate-data.mjs'
import {league} from './mistvale-evolution-mandate-league.mjs'
import {rehearse} from './mistvale-evolution-mandate-rehearse.mjs'
import {second} from './mistvale-evolution-mandate-second.mjs'

const revision=version([import.meta.url,...['entry-cycle','entry-review','mandate-games','mandate-data',
  'mandate-league','mandate-rehearse','mandate-second'].map(t=>'mistvale-evolution-'+t+'.mjs')])
export const dir=join(home,'forward',revision)
function controllers(through,prepare,verify){
  const settings={through,prepare,verify}
  const full=league(settings),feedback=rehearse(settings),late=second(settings)
  if(!prepare)return [full.parent,feedback.parent,late.parent]
}
export async function forward({until=6,threads=3,verify=false}={}){
  assert.ok(Number.isSafeInteger(until)&&until>=4&&until<16384)
  assert.ok(Number.isSafeInteger(threads)&&threads>=1&&threads<=8)
  const release=verify?()=>{}:lock(dir)
  try{
    await cycle({until:4,threads,verify:true})
    let parent=digest(controllers(4,false,true))
    for(let k=5;k<=until;k++){
      const group='search-'+k,folder=join(dir,group)
      const locked=verify||existsSync(join(folder,'summary.json'))
      if(!locked){
        controllers(k,true,false)
        write(folder,'plan',{revision,k,parent})
        await cycle({until:k,threads})
        if(!existsSync(join(home,group,'summary.json'))){
          review(group)
          await trials.run({group,mode:'swap',threads})
          assemble(k)
        }
      }else{
        write(folder,'plan',{revision,k,parent},true)
        if(verify)await cycle({until:k,threads,verify:true})
      }
      const incoming=panel(k)
      const models=controllers(k,false,locked)
      const record={revision,k,parent,source:incoming.summary.hash,models}
      write(folder,'summary',record,locked)
      parent=digest(record)
      console.log(JSON.stringify({closed:k,parent}))
    }
    return {dir,parent}
  }finally{release()}
}
if(import.meta.main){
  const {values:v}=parseArgs({options:{until:{type:'string'},threads:{type:'string'},verify:{type:'boolean'}}})
  await forward({...v,until:Number(v.until??6),threads:Number(v.threads??3)})
}
