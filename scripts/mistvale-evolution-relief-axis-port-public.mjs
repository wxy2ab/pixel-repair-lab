// Supersedes the archived pre-fix experiment. Keep old pages immutable.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {mkdirSync} from 'node:fs'
import {Script} from 'node:vm'
import {parseArgs} from 'node:util'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {root,version} from './mistvale-evolution-jobs.mjs'
import {core} from './mistvale-evolution-campaign-trials.mjs'
import {candidate} from './mistvale-evolution-maneuver-export.mjs'
import {frozen} from './mistvale-evolution-maneuver-intent-fit.mjs'
import {kernel as prior,pilot,render as shell} from './mistvale-evolution-relief-axis-port.mjs'
import {publicAPI,publicVolley,publicAxis,publicBudget} from './mistvale-evolution-relief-public.mjs'
import {store} from './mistvale-evolution-relief-port.mjs'
export const file='Mistvale-Relief-Axis-Public.html'
const revision=version([import.meta.url,...['relief-public','relief-axis-port','relief-trial','relief-axis',
  'relief-port','relief-budget','relief-muster','relief-watch','relief-mask','outrider-column','outrider-wing',
  'maneuver-stage','maneuver-export','beacon-orders','sentry-export','campaign-export'].map(n=>'mistvale-evolution-'+n+'.mjs')])
const clean=s=>s.replaceAll('\r\n','\n')
function change(s,a,b){
  const i=s.indexOf(a)
  assert.ok(i>=0&&s.lastIndexOf(a)===i,'Expected one adapter marker '+a.slice(0,36))
  return s.slice(0,i)+b+s.slice(i+a.length)
}
export function kernel(){
  const body=[publicVolley,publicAPI,publicAxis,publicBudget].map(f=>clean(f.toString())).join('\n')
  // Keep the exact frozen pilot including its staged branch. Bind only the
  // two functions whose volley calculations require the new visible rule.
  const start=clean(pilot.toString())
  const code=change(prior(),start,body+'\nconst pilot=((axis,budget)=>('+start+'))(publicAxis,publicBudget)')
  assert.doesNotMatch(code,/<\/script|\b(import|export|require|process|workerData|globalThis|document|fetch|traceHash|checkpoint|readFileSync|simulate|outcomes)\b/i)
  return code
}
export function render(shared,intent){
  const previous=shell(shared,intent)
  const model={intent,publicVolley:true},hash=digest({shared,gate:true,axis:model})
  let s=change(previous.html,prior(),kernel())
  s=change(s,'model.axis='+JSON.stringify({intent}),'model.axis='+JSON.stringify(model))
  s=change(s,"T('集结与选向实验','Rally and flank')","T('可见射位与选向实验','Visible lanes and flank')")
  s=change(s,'name="mistvale-relief-axis-model" content="'+previous.hash+'"','name="mistvale-relief-axis-model" content="'+hash+'"')
  const at=s.indexOf('const startSentry=')
  assert.ok(at>0)
  const script=s.slice(s.lastIndexOf('<script>',at)+8,s.indexOf('</script>',at))
  new Script(script,{filename:file})
  return {html:s,hash}
}
export function exportTrial({verify=false}={}){
  const {model:{x:intent},seal}=frozen(),{shared}=core()
  assert.equal(seal.key,candidate)
  const {html,hash}=render(shared,intent)
  const receipt={revision,intent:candidate,shared:digest(shared),hash,file,kernel:digest(kernel()),html:digest(clean(html))}
  const folder=join(root,'training/mistvale/evolution/relief-axis-public-browser',digest(receipt))
  if(!verify)mkdirSync(folder,{recursive:true})
  store(folder,file,html,verify)
  store(folder,'relief-axis-public.json',JSON.stringify(receipt,null,2)+'\n',verify)
  return {folder,receipt,intent}
}
if(import.meta.main){
  const {folder,receipt}=exportTrial(parseArgs({options:{verify:{type:'boolean'}}}).values)
  console.log({folder,receipt})
}
