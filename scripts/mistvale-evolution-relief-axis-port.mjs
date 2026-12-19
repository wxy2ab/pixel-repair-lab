// One opt-in page with the same three entry points as relief-trial.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {mkdirSync} from 'node:fs'
import {Script} from 'node:vm'
import {parseArgs} from 'node:util'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {root,version} from './mistvale-evolution-jobs.mjs'
import {core} from './mistvale-evolution-campaign-trials.mjs'
import {candidate,validate} from './mistvale-evolution-maneuver-export.mjs'
import {frozen} from './mistvale-evolution-maneuver-intent-fit.mjs'
import {render as shell,kernel as old} from './mistvale-evolution-sentry-export.mjs'
import {kernel as muster,store} from './mistvale-evolution-relief-port.mjs'
import {options,strategy,axis} from './mistvale-evolution-relief-axis.mjs'
import {budget} from './mistvale-evolution-relief-budget.mjs'
import {staged} from './mistvale-evolution-maneuver-stage.mjs'
import {policy} from './mistvale-evolution-relief-trial.mjs'

export const file='Mistvale-Relief-Axis.html'
const revision=version([import.meta.url,...['relief-trial','relief-axis','relief-port','relief-budget',
  'relief-muster','relief-watch','relief-mask','outrider-column','outrider-wing','maneuver-stage',
  'maneuver-export','beacon-orders','sentry-export','campaign-export'].map(n=>'mistvale-evolution-'+n+'.mjs')])
const clean=s=>s.replaceAll('\r\n','\n')
function change(s,a,b){
  const i=s.indexOf(a)
  assert.ok(i>=0&&s.lastIndexOf(a)===i,'Expected one adapter marker '+a.slice(0,36))
  return s.slice(0,i)+b+s.slice(i+a.length)
}
// Only public match rules can select a controller, once per match.
export function route(n,victory){
  if(![2,3,4].includes(n)||!['leaders','eliminate'].includes(victory))return 'shared'
  return victory==='eliminate'?'staged':n===2?'muster':'flank'
}
export function pilot(M,ctx,intent,observe=()=>{}){
  let start
  const log=[]
  return live=>{
    if(!start){
      const key=route(live.config?.sides,live.config?.victory)
      start=key==='staged'?staged(M,ctx,intent,'both'):
        key==='flank'?axis(M,ctx,intent,'flank',log):
        key==='muster'?budget(M,ctx,intent,{intent:true},log):v=>ctx.fallback(v)
    }
    const mark=log.length,driver=start(live)
    let picked=log.slice(mark).find(t=>t.assignment!=null)
    if(!picked)return driver
    // One-way diagnostic, including the same pre-move bids as the archive.
    return {next(v=live){
      if(picked){observe(picked);picked=null}
      return driver.next(v)
    }}
  }
}
export function kernel(){
  const src=[options,strategy,axis,route,pilot].map(f=>clean(f.toString())).join('\n')
  const body=change(muster(),
    'return (M,ctx,x)=>checked(M,ctx,(x.budget?budget:muster)(M,ctx,x.intent,x.mode,[]))',
    src+'\nreturn (M,ctx,x,observe)=>checked(M,ctx,pilot(M,ctx,x.intent,observe))')
  assert.doesNotMatch(body,/<\/script|\b(import|export|require|process|workerData|globalThis|document|fetch|traceHash|checkpoint|readFileSync|maneuverProbe|constrained|simulate|outcomes)\b/i)
  return body
}
export function render(shared,intent){
  validate(intent)
  for(const n of [2,3,4])for(const victory of ['leaders','eliminate'])assert.equal(route(n,victory),policy(n,victory))
  const prior={intent,rule:'armed'},base=shell(shared,prior),model={intent}
  const hash=digest({shared,gate:true,axis:model})
  let s=change(base.html,old(),kernel())
  s=change(s,'model.sentry='+JSON.stringify(prior),'model.axis='+JSON.stringify(model))
  s=change(s,'spec.sentry,e=>','spec.axis,e=>')
  s=change(s,'weights.campaign.sentry,observe','weights.campaign.axis,observe')
  s=change(s,"T('输出与护卫实验','Fire and cover')","T('集结与选向实验','Rally and flank')")
  s=change(s,'name="mistvale-sentry-model" content="'+base.hash+'"','name="mistvale-relief-axis-model" content="'+hash+'"')
  const at=s.indexOf('const startSentry=')
  assert.ok(at>0)
  const script=s.slice(s.lastIndexOf('<script>',at)+8,s.indexOf('</script>',at))
  assert.doesNotMatch(script,/spec\.sentry|campaign\.sentry|\b(constrained|traceHash|workerData|checkpoint|trainingRows|readIntentFit|simulate|outcomes)\b/i)
  new Script(script,{filename:file})
  return {html:s,hash}
}
export function exportTrial({verify=false}={}){
  const {model:{x:intent},seal}=frozen(),{shared}=core()
  assert.equal(seal.key,candidate)
  const {html,hash}=render(shared,intent)
  const receipt={revision,intent:candidate,shared:digest(shared),hash,file,kernel:digest(kernel()),html:digest(clean(html))}
  const folder=join(root,'training/mistvale/evolution/relief-axis-browser',digest(receipt))
  if(!verify)mkdirSync(folder,{recursive:true})
  store(folder,file,html,verify)
  store(folder,'relief-axis-portable.json',JSON.stringify(receipt,null,2)+'\n',verify)
  return {folder,receipt,intent}
}
if(import.meta.main){
  const {folder,receipt}=exportTrial(parseArgs({options:{verify:{type:'boolean'}}}).values)
  console.log({folder,receipt})
}
