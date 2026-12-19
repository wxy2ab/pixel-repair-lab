import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {parseArgs} from 'node:util'
import {lock} from './train-mistvale-v13-auto.mjs'
import {read,digest} from './mistvale-v13-auto-jobs.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {label} from './mistvale-evolution-reactive-source.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {trials,home} from './mistvale-evolution-campaign-trials.mjs'
import {starters,distinct} from './mistvale-evolution-campaign-variants.mjs'

export function history(study){
  const origin=read(join(home,'anchors.json'))
  assert.equal(origin.key,study.key)
  const rows=study.tasks.map((task,i)=>{
    const g=study.load({task,program:{base:'shared'}})
    assert.equal(g.link,origin.games[i].link)
    return [g]
  })
  return rows
}
export function startJobs(study,rows){
  return study.tasks.map((task,i)=>({task,program:starters.find(p=>distinct(rows[i],p))}))
}
if(import.meta.main){
  const {values}=parseArgs({options:{threads:{type:'string',default:'10'}}})
  const study=trials({threads:Number(values.threads)})
  const unlock=lock(home)
  try{
    const jobs=startJobs(study,history(study))
    const r=await study.run(jobs)
    console.log('Evaluated',r.length,'wins',r.filter(g=>g.win).length)
  }finally{unlock()}
}
