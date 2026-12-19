// Public entry point for the 12-way comparison. Use the original game
// producer so that a restart can reuse any sealed individual trajectory.
// Restore the control's combat stream before combining the two series.
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {lock} from './train-mistvale-v13-auto.mjs'
import {batch} from './mistvale-parallel.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {setup} from './mistvale-evolution-harbor-family.mjs'
import {run as combine} from './mistvale-evolution-harbor-recover.mjs'

export async function collect(verify=false){
  const {key,dir,plan,weights,jobs}=setup()
  const closed=verify||existsSync(join(dir,'summary.json'))
  const release=closed?()=>{}:lock(dir)
  try{
    write(dir,'plan',plan,closed)
    write(dir,'weights',weights,closed)
    if(!closed){
      const missing=jobs.filter(({name,map,seat})=>!existsSync(join(dir,name,map.i+'-'+seat+'.json.gz')))
      if(missing.length){
        const url=new URL('./mistvale-evolution-harbor-family.mjs',import.meta.url)
        await batch(url,'harbor-family/'+plan.revision,
          missing.map(job=>({dir,key,job,verify:false})),null,Number(process.env.HARBOR_WORKERS||3))
      }
    }
    await combine(closed)
  }finally{release()}
}
if(import.meta.main)await collect(process.argv.includes('--verify'))
