// Search one affordable opening construction. If it is not available,
// continue the original policy unchanged. No free purchases or forced path.
import {version} from './mistvale-evolution-jobs.mjs'
import {trials,previousDriver,choices} from './mistvale-evolution-bastion-hard-source.mjs'
const revision=version([import.meta.url,'mistvale-evolution-bastion-hard-source.mjs'])
export function intervention(M,ctx,original,start,spec,log){
  return v=>{
    if(v.round!==start)return original(v)
    const s=M.v4Visible(v)
    const a=s.eco&&M.v11Orders.build(s,spec.site,1)
    if(a?.op!=='build'||a.type!==spec.site||a.kind!=='economy')return original(v)
    let issued=false,driver
    return {next(live=v){
      if(!issued){
        const event={stage:'sentry',round:v.round,reason:'build',action:a}
        issued=true
        ctx.notify(event);log.push(event)
        return a
      }
      driver??=original(live)
      return driver.next(live)
    }}
  }
}
export function build(M,ctx,model,{controller,start,spec},log){
  return intervention(M,ctx,previousDriver(M,ctx,model,controller),start,spec,log)
}
export function run(opts={}){
  const jobs=[['1-74','single',2,'sanctum'],['1-74','mill',2,'mill'],['1-74','earlier',1,'sanctum'],
    ['1-74','later',3,'sanctum'],['1-74','forge',2,'forge']]
  return trials(build,jobs.map(([id,arm,start,site])=>({id,start,arm,spec:{site}})),revision,opts)
}
if(import.meta.main)run(choices())
