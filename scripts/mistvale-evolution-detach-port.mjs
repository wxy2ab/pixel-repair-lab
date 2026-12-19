// Detached optional page. Verify only the predeclared source and model
// hashes. No arena result, reference command or sample is an input.
import assert from 'node:assert/strict'
import {mkdirSync,readFileSync} from 'node:fs'
import {join} from 'node:path'
import {parseArgs} from 'node:util'
import {Script} from 'node:vm'
import {digest,read} from './mistvale-v13-auto-jobs.mjs'
import {root,version} from './mistvale-evolution-jobs.mjs'
import {core} from './mistvale-evolution-campaign-trials.mjs'
import {candidate,kernel as staged,validate} from './mistvale-evolution-maneuver-export.mjs'
import {frozen} from './mistvale-evolution-maneuver-intent-fit.mjs'
import {render as shell,kernel as previous} from './mistvale-evolution-sentry-export.mjs'
import {checked} from './mistvale-evolution-beacon-orders.mjs'
import {masked} from './mistvale-evolution-relief-mask.mjs'
import {store} from './mistvale-evolution-relief-port.mjs'
import {sources} from './mistvale-evolution-detach-eval-trial.mjs'

export const file='Mistvale-Detach.html'
export const key='bb1a92ea8c7b9b776fdd5543a55091da23c20299d750a318f5485d35623afbc1'
const revision=version([import.meta.url,...['detach-policy','detach-lanes','relief-mask','beacon-orders',
  'sentry-export','maneuver-export','maneuver-intent-fit','frontier-export','campaign-export',
  'march-ffa','detach-eval-trial','relief-port'].map(n=>'mistvale-evolution-'+n+'.mjs')])
const clean=s=>s.replaceAll('\r\n','\n')
function change(s,a,b){
  const i=s.indexOf(a)
  assert.ok(i>=0&&s.lastIndexOf(a)===i,'Expected one adapter marker '+a.slice(0,36))
  return s.slice(0,i)+b+s.slice(i+a.length)
}
function source(name){
  const text=readFileSync(new URL('./mistvale-evolution-detach-'+name+'.mjs',import.meta.url),'utf8')
  return clean(text).replace(/^import .+$/gm,'').replace(/^export /gm,'').replace(/^ *\/\/.*$/gm,'').trim()
}
export function kernel(){
  const base=staged(),n=base.indexOf('return (M,ctx,x)=>staged(M,ctx,x,"both")')
  assert.ok(n>0)
  const code=[change(base.slice(0,n),'const startManeuver=','const startSentry='),
    'return (()=>{',clean(checked.toString()),clean(masked.toString()),source('lanes'),source('policy'),
    'return (M,ctx,model,observe)=>checked(M,ctx,detach(M,ctx,model,observe))','})()','})()'].join('\n')
  assert.doesNotMatch(code,/<\/script|\b(import|export|require|process|workerData|globalThis|document|fetch|traceHash|checkpoint|readFileSync|maneuverProbe|constrained|simulate|outcomes)\b/i)
  return code
}
export function parameters(){
  const pin=read(join(root,'training/mistvale/evolution/detach-eval/candidate.json'))
  assert.equal(pin.key,key)
  assert.equal(digest(pin.plan),key)
  assert.deepEqual(sources(),pin.plan.source)
  const {model:{x:intent},seal}=frozen(),{shared}=core()
  assert.equal(seal.key,candidate)
  assert.equal(digest({intent}),pin.plan.model)
  validate(intent)
  return {intent,shared}
}
export function render(shared,intent){
  validate(intent)
  const prior={intent,rule:'armed'},base=shell(shared,prior),model={intent}
  const hash=digest({shared,gate:true,detach:model})
  let s=change(base.html,previous(),kernel())
  s=change(s,'model.sentry='+JSON.stringify(prior),'model.detach='+JSON.stringify(model))
  s=change(s,'spec.sentry,e=>','spec.detach,e=>')
  s=change(s,'weights.campaign.sentry,observe','weights.campaign.detach,observe')
  s=change(s,"T('输出与护卫实验','Fire and cover')","T('协同集火实验','Coordinated fire')")
  s=change(s,'name="mistvale-sentry-model" content="'+base.hash+'"','name="mistvale-detach-model" content="'+hash+'"')
  const at=s.indexOf('const startSentry=')
  assert.ok(at>0)
  const script=s.slice(s.lastIndexOf('<script>',at)+8,s.indexOf('</script>',at))
  assert.doesNotMatch(script,/spec\.sentry|campaign\.sentry|\b(constrained|traceHash|workerData|checkpoint|trainingRows|readIntentFit|simulate|outcomes)\b/i)
  new Script(script,{filename:file})
  return {html:s,hash}
}
export function exportTrial({verify=false}={}){
  const {intent,shared}=parameters(),{html,hash}=render(shared,intent)
  const receipt={revision,key,intent:candidate,shared:digest(shared),hash,file,kernel:digest(kernel()),html:digest(clean(html))}
  const folder=join(root,'training/mistvale/evolution/detach-browser',digest(receipt))
  if(!verify)mkdirSync(folder,{recursive:true})
  store(folder,file,html,verify)
  store(folder,'detach-portable.json',JSON.stringify(receipt,null,2)+'\n',verify)
  return {folder,receipt,intent}
}
if(import.meta.main){
  const {folder,receipt}=exportTrial(parseArgs({options:{verify:{type:'boolean'}}}).values)
  console.log({folder,receipt})
}
