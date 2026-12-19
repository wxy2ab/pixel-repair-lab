// Follow the existing, independent training producer. This consumer never
// starts a second map producer and cannot consume a development population.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {parseArgs} from 'node:util'
import {setTimeout as wait} from 'node:timers/promises'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {version,root} from './mistvale-evolution-jobs.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {dir as panels} from './mistvale-evolution-mandate-data.mjs'
import {trials} from './mistvale-evolution-vanguard-games.mjs'
import {dir as home,assemble} from './mistvale-evolution-vanguard-data.mjs'
import {cycle} from './mistvale-evolution-vanguard-cycle.mjs'

const revision=version([import.meta.url,...['vanguard-cycle','vanguard-games','vanguard-data',
  'mandate-data','duty-trial','routing-games'].map(k=>'mistvale-evolution-'+k+'.mjs')])
export const dir=join(home,'forward',revision)
export async function ready(path,producer=0){
  while(!existsSync(path)){
    assert.ok(producer>0,'Missing training input '+path)
    try{process.kill(producer,0)}catch{throw Error('Training producer ended before publishing '+path)}
    await wait(15000)
  }
}
export async function advance({until=5,threads=2,producer=0,verify=false}={}){
  assert.ok(Number.isSafeInteger(until)&&until>=5&&until<16384)
  assert.ok(Number.isSafeInteger(threads)&&threads>=1&&threads<=5)
  assert.ok(Number.isSafeInteger(producer)&&producer>=0)
  const release=verify?()=>{}:lock(dir)
  try{
    let previous=revision
    for(let k=5;k<=until;k++){
      const group='search-'+k,folder=join(dir,group),sealed=verify||existsSync(join(folder,'summary.json'))
      const frozen=cycle({until:k,prepare:true,verify:sealed})
      const plan={revision,group,previous,key:frozen.key}
      write(folder,'plan',plan,sealed)
      const pid=sealed?0:producer
      await ready(join(root,'training/mistvale/evolution/routing/search/batch-'+k,'outcomes.json'),pid)
      // Buy alternatives independently from the timing control. The
      // rollout policy was fixed before scoring any of the later panels.
      const trained=await trials.run({group,mode:'draft',threads,verify:sealed})
      await ready(join(panels,group,'summary.json'),pid)
      const set=assemble(k,sealed)
      assert.equal(set.plan.trial,trained.summary.hash)
      const {parent}=cycle({until:k,verify:sealed})
      const receipt={plan:digest(plan),source:set.summary.hash,parent}
      write(folder,'summary',receipt,sealed)
      previous=digest(receipt)
      console.log(JSON.stringify({closed:k,previous}))
    }
    return {dir,previous}
  }finally{release()}
}
if(import.meta.main){
  const {values:v}=parseArgs({options:{until:{type:'string'},threads:{type:'string'},
    producer:{type:'string'},verify:{type:'boolean'}}})
  console.log(JSON.stringify(await advance({...v,until:Number(v.until??5),threads:Number(v.threads??2),
    producer:Number(v.producer??0)})))
}
