// A resumable training-only consumer. Freeze a new decision pair on the
// past before opening the next block. Earlier running workers can hand
// off immutable results, never a partial game or an evaluation trace.
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {parseArgs} from 'node:util'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {version,root} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {dir as panels} from './mistvale-evolution-mandate-data.mjs'
import {ready} from './mistvale-evolution-vanguard-forward.mjs'
import {dir as data,run as replay} from './mistvale-evolution-pressure-data.mjs'
import {dir as fit,evaluate} from './mistvale-evolution-pressure-fit.mjs'
import {trials} from './mistvale-evolution-pressure-games.mjs'
import {dir as replies,audit,snapshot} from './mistvale-evolution-pressure-audit.mjs'
import {dir as home,cycle} from './mistvale-evolution-pressure-cycle.mjs'

const revision=version([import.meta.url,...['pressure-cycle','pressure-data','pressure-audit','pressure-games',
  'pressure-fit','vanguard-forward','mandate-data','duty-trial'].map(k=>'mistvale-evolution-'+k+'.mjs')])
export const dir=join(home,'forward',revision)
export async function advance({until=6,threads=2,producer=0,consumer=0,through=0,verify=false}={}){
  assert.ok(Number.isInteger(until)&&until>=5&&until<16384)
  assert.ok(Number.isInteger(threads)&&threads>=1&&threads<=4)
  assert.ok([producer,consumer,through].every(n=>Number.isInteger(n)&&n>=0))
  const release=verify?()=>{}:lock(dir)
  try{
    let previous=revision
    for(let k=3;k<=until;k++){
      const group='search-'+k,folder=join(dir,group)
      const sealed=verify||existsSync(join(folder,'summary.json'))
      const key=k<5?null:cycle({until:k,prepare:true,verify:sealed}).key
      const plan={revision,k,key,previous}
      write(folder,'plan',plan,sealed)
      console.log(JSON.stringify({prepared:k,key}))
      const done=base=>join(base,group,'summary.json')
      await ready(join(root,'training/mistvale/evolution/routing/search/batch-'+k,'outcomes.json'),sealed?0:producer)
      if(!existsSync(done(data))||verify)await replay(k,{threads,verify:sealed})
      if(!existsSync(done(fit))||verify)evaluate(k,sealed)
      if(k<=through)await ready(done(replies),sealed?0:consumer)
      if(!existsSync(done(join(trials.dir,'divert')))||verify)
        await trials.run({group,mode:'divert',threads,verify:sealed})
      if(!existsSync(done(replies))||verify)audit(k,sealed)
      const sample=snapshot(k),db=trials.readTrial(group,'divert')
      assert.equal(sample.summary.source,db.summary.hash)
      await ready(done(panels),sealed?0:producer)
      const result=k<5?null:cycle({until:k,verify:sealed}).parent
      const receipt={plan:digest(plan),source:sample.summary.hash,result}
      write(folder,'summary',receipt,sealed)
      previous=digest(receipt)
      console.log(JSON.stringify({closed:k,previous}))
    }
    return {dir,previous}
  }finally{release()}
}
if(import.meta.main){
  const {values:v}=parseArgs({options:{until:{type:'string'},threads:{type:'string'},producer:{type:'string'},
    consumer:{type:'string'},through:{type:'string'},verify:{type:'boolean'}}})
  console.log(JSON.stringify(await advance({verify:v.verify,until:Number(v.until??6),threads:Number(v.threads??2),
    producer:Number(v.producer??0),consumer:Number(v.consumer??0),through:Number(v.through??0)})))
}
