import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {setTimeout as sleep} from 'node:timers/promises'
import {setup} from './mistvale-evolution-truce-games.mjs'
import {cycle} from './mistvale-evolution-truce-cycle.mjs'
if(import.meta.main){
  const stop=Number(process.argv[2]||42)
  for(let n=33;n<=stop;n++){
    const {dir}=setup(n)
    const start=Date.now()
    while(!existsSync(join(dir,'summary.json'))){
      if(Date.now()-start>3600000)throw Error('No sealed game panel '+n)
      await sleep(5000)
    }
    const {key,summary}=cycle(n)
    console.log(JSON.stringify({n,key,arms:summary.play.all.arms,search:summary.search}))
  }
}
