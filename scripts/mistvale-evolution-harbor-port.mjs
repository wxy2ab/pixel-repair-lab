// Isolated release candidate. Build from the live controller sources and
// the same frozen Shared classifier and intent coefficients as development.
import assert from 'node:assert/strict'
import {mkdirSync,readFileSync} from 'node:fs'
import {join} from 'node:path'
import {Script} from 'node:vm'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {version,root} from './mistvale-evolution-jobs.mjs'
import {render as shell,kernel as original,parameters} from './mistvale-evolution-detach-port.mjs'
import {validate} from './mistvale-evolution-maneuver-export.mjs'
import {store} from './mistvale-evolution-relief-port.mjs'
import {checksum,clean} from './mistvale-evolution-ledger-port-bundle.mjs'
import {approach,shot} from './mistvale-evolution-outrider-wing.mjs'
import {publicAPI,publicVolley} from './mistvale-evolution-relief-public.mjs'
import {driver as prior,plan,enabled} from './mistvale-evolution-harbor-driver.mjs'
import {visible,driver as clear} from './mistvale-evolution-harbor-clear.mjs'
import {driver} from './mistvale-evolution-harbor-select.mjs'

export const home=join(root,'training/mistvale/evolution/harbor-port')
export const file='Mistvale-Harbor.html'
const revision=version([import.meta.url,...['harbor-select','harbor-driver','harbor-clear','harbor-front',
  'outrider-wing','relief-public','truce-play','detach-port','detach-lanes','detach-policy','beacon-orders',
  'relief-mask','sentry-export','maneuver-export','campaign-export','ledger-port-bundle'].map(n=>'mistvale-evolution-'+n+'.mjs')])
function substitute(text,mark,body){
  const i=text.indexOf(mark)
  assert.ok(i>=0&&i===text.lastIndexOf(mark),'Ambiguous or missing adapter marker '+mark.slice(0,40))
  return text.slice(0,i)+body+text.slice(i+mark.length)
}
function part(name,start='',end=''){
  const text=clean(readFileSync(new URL('./mistvale-evolution-'+name+'.mjs',import.meta.url),'utf8'))
  const a=text.indexOf(start),b=end?text.indexOf(end):text.length
  assert.ok(a>=0&&b>a)
  return text.slice(a,b).replace(/^import .+$/gm,'').replace(/^export /gm,'').replace(/^ *\/\/.*$/gm,'').trim()
}
const emit=f=>clean(f.toString()).replace(/^ *\/\/.*$/gm,'')
export function kernel(){
  // The truce selector is always 'base'. Its passive logging has no role
  // in play. Keep the identical checked order boundary, stage and finish.
  const action=[
    'return (()=>{',
    "function truce(M,ctx,intent){return finish(M,ctx,staged(masked(M),ctx,intent,'both'),()=>{})}",
    'const {approach,shot}=(()=>{',part('outrider-wing','const xy=','const long='),
    emit(approach),emit(shot),'return {approach,shot}})()',
    'const convoy=(()=>{',part('harbor-front'),'return convoy})()',
    emit(enabled),'const plan=Object.freeze('+JSON.stringify(plan)+')',
    'const prior=('+emit(prior)+')',
    'const corrected=(()=>{',emit(publicVolley),emit(publicAPI),emit(visible),
    'const original=prior','return ('+emit(clear)+')})()',
    'const choose=((visible)=>('+emit(driver)+'))(corrected)',
    'return (M,ctx,spec,record)=>checked(M,ctx,choose(M,ctx,spec,record))',
    '})()'
  ].join('\n')
  const js=substitute(original(),'return (M,ctx,model,observe)=>checked(M,ctx,detach(M,ctx,model,observe))',action)
  assert.doesNotMatch(js,/<\/script|\b(import|export|require|process|workerData|globalThis|document|fetch|WebSocket|readFileSync|checkpoint|traceHash|winner|trainingRows|replay|retry)\b|\.(?:rng|seed)\b/)
  return js
}
export function renderJS(intent){
  validate(intent)
  const js=["(()=>{'use strict'",kernel(),'const intent='+JSON.stringify(intent),
    'const driver=(M,ctx,spec={intent},record)=>startSentry(M,ctx,spec,record)',
    'globalThis.MistvaleHarbor=Object.freeze({driver,enabled:('+emit(enabled)+')})','})()',''].join('\n')
  new Script(js,{filename:'harbor.js'})
  return js
}
export function render(shared,intent){
  validate(intent)
  const base=shell(shared,intent)
  const model={intent,plan},hash=digest({shared,gate:true,harbor:model})
  let html=substitute(base.html,original(),kernel())
  html=substitute(html,'M.sentryPrefix=(notify,observe)=>startSentry(M,{notify,fallback:()=>({next:()=>null})},M.v1313Model.weights.campaign.detach,observe)','')
  html=substitute(html,'model.detach='+JSON.stringify({intent}),'model.harbor='+JSON.stringify(model))
  html=substitute(html,'spec.detach,e=>{session.vote=e}','spec.harbor,e=>{session.vote=e}')
  html=substitute(html,"T('协同集火实验','Coordinated fire')","T('双人突击实验','Duel assault trial')")
  html=substitute(html,'name="mistvale-detach-model" content="'+base.hash+'"','name="mistvale-harbor-model" content="'+hash+'"')
  const at=html.indexOf('const startSentry=')
  assert.ok(at>0)
  const js=html.slice(html.lastIndexOf('<script>',at)+8,html.indexOf('</script>',at))
  assert.doesNotMatch(js,/spec\.detach|campaign\.detach|sentryPrefix|trainingRows|workerData|traceHash|checkpoint/)
  new Script(js,{filename:file})
  return {html,hash}
}
export function exportTrial(verify=false){
  const weights=parameters(),{shared,intent}=weights
  const {html,hash}=render(shared,intent),js=renderJS(intent),data=JSON.stringify(weights)+'\n'
  const receipt={revision,file,hash,plan,shared:digest(shared),intent:digest(intent),frozen:digest(weights),
    js:checksum(js),bytes:Buffer.byteLength(js),weights:Buffer.byteLength(data),parameters:checksum(data),
    html:checksum(html),pageBytes:Buffer.byteLength(html),promotion:false}
  const key=digest(receipt),folder=join(home,key)
  if(!verify)mkdirSync(folder,{recursive:true})
  for(const [name,body] of Object.entries({[file]:html,'harbor.js':js,'weights.json':data,
    'manifest.json':JSON.stringify(receipt,null,2)+'\n'}))store(folder,name,body,verify)
  return {folder,key,receipt,weights}
}
if(import.meta.main){
  const {folder,receipt}=exportTrial(process.argv.includes('--verify'))
  console.log(folder,receipt)
}
