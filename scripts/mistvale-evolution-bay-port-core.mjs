// Isolated release candidate. Build from the live controller sources and
// the same frozen Shared classifier and intent coefficients as development.
import assert from 'node:assert/strict'
import {mkdirSync,readFileSync} from 'node:fs'
import {join} from 'node:path'
import {Script} from 'node:vm'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {version,root} from './mistvale-evolution-jobs.mjs'
import {render as shell,kernel as original} from './mistvale-evolution-detach-port.mjs'
import {validate} from './mistvale-evolution-maneuver-export.mjs'
import {store} from './mistvale-evolution-relief-port.mjs'
import {checksum,clean} from './mistvale-evolution-ledger-port-bundle.mjs'
import {approach,shot} from './mistvale-evolution-outrider-wing.mjs'
import {publicAPI,publicVolley} from './mistvale-evolution-relief-public.mjs'
import {landings} from './mistvale-evolution-contact-field.mjs'
import {visible} from './mistvale-evolution-harbor-clear.mjs'
import {option} from './mistvale-evolution-harbor-retry.mjs'
import {player,names,menu} from './mistvale-evolution-harbor-league.mjs'
import {execute,variants,families} from './mistvale-evolution-harbor-family.mjs'
import {truce} from './mistvale-evolution-truce-play.mjs'

export const home=join(root,'training/mistvale/evolution/bay-port')
export const file='Mistvale-Bay.html'
export const choices=['base',...Object.values(families).flat()]
export const revision=version([import.meta.url,...['harbor-family','harbor-league','harbor-retry','harbor-budget',
  'harbor-window','harbor-shield','pressure-hold','toll-position','contact-field','harbor-clear','harbor-front',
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
export const selector=part('bay-policy')

// Shared boundary for the live controller and the portable copy. Only
// the selected policy controls when to activate a branch.
export function openDriver(M,ctx,{intent,policy},record,direct){
  const base=truce(M,ctx,intent,()=>'base')
  const make=name=>{
    if(name==='base'||!choices.includes(name))throw Error('Unknown Bay route')
    return execute(name)
  }
  return direct(M,ctx,{intent},record,policy,base,make)
}
export function kernel(selector){
  assert.equal(typeof selector,'string')
  assert.ok(selector.trim())
  const action=[
    'return (()=>{',
    "function truce(M,ctx,intent){return finish(M,ctx,staged(masked(M),ctx,intent,'both'),()=>{})}",
    'const {approach,shot}=(()=>{',part('outrider-wing','const xy=','const long='),
    emit(approach),emit(shot),'return {approach,shot}})()',
    emit(publicVolley),emit(publicAPI),emit(visible),emit(landings),
    'const {angles,situation}=(()=>{',part('toll-position','const alive=','export function escape'),
    'return {angles,situation}})()',
    'const following=(()=>{',part('pressure-hold','export function reserve','export function hold'),
    'return following})()',
    'const {convoy,supply,front}=(()=>{',part('harbor-front'),'return {convoy,supply,front}})()',
    'const {protect,sector,escort}=(()=>{',part('harbor-shield'),'return {protect,sector,escort}})()',
    'const reserve=(()=>{',part('harbor-budget'),'return reserve})()',
    'const window=(()=>{',part('harbor-window'),'return window})()',
    'const {menu,names,variants,choices}='+JSON.stringify({menu,names,variants,choices}),
    emit(option),...[player,execute].map(f=>substitute(emit(f),'assert.ok(q)',"if(!q)throw Error('Missing Bay branch')")),
    emit(openDriver),
    'const select=(()=>{',clean(selector),'return direct})()',
    'return (M,ctx,spec,record)=>checked(M,ctx,openDriver(M,ctx,spec,record,select))',
    '})()'
  ].join('\n')
  const js=substitute(original(),'return (M,ctx,model,observe)=>checked(M,ctx,detach(M,ctx,model,observe))',action)
  assert.doesNotMatch(js,/<\/script|\b(import|export|require|process|workerData|globalThis|document|fetch|WebSocket|readFileSync|checkpoint|traceHash|winner|trainingRows|replay|retry)\b|\.(?:rng|seed)\b/)
  assert.doesNotMatch(js,/\bassert\./)
  return js
}
export function renderJS({intent,policy},selector){
  validate(intent)
  const js=["(()=>{'use strict'",kernel(selector),'const spec='+JSON.stringify({intent,policy}),
    'const driver=(M,ctx,model=spec,record)=>startSentry(M,ctx,model,record)',
    'globalThis.MistvaleBay=Object.freeze({driver})','})()',''].join('\n')
  new Script(js,{filename:'bay.js'})
  return js
}

export function render({shared,intent,policy},selector){
  validate(intent)
  const base=shell(shared,intent)
  const model={intent,policy},hash=digest({shared,gate:true,bay:model})
  let html=substitute(base.html,original(),kernel(selector))
  html=substitute(html,'M.sentryPrefix=(notify,observe)=>startSentry(M,{notify,fallback:()=>({next:()=>null})},M.v1313Model.weights.campaign.detach,observe)','')
  html=substitute(html,'model.detach='+JSON.stringify({intent}),'model.bay='+JSON.stringify(model))
  html=substitute(html,'spec.detach,e=>{session.vote=e}','spec.bay,e=>{session.vote=e}')
  html=substitute(html,'session.driver=session.start(s)','session.vote=null\n      session.change=null\n      session.driver=session.start(s)')
  html=substitute(html,"T('协同集火实验','Coordinated fire')","T('策略选路实验','Strategy selection trial')")
  html=substitute(html,'name="mistvale-detach-model" content="'+base.hash+'"','name="mistvale-bay-model" content="'+hash+'"')
  const at=html.indexOf('const startSentry=')
  assert.ok(at>0)
  const js=html.slice(html.lastIndexOf('<script>',at)+8,html.indexOf('</script>',at))
  assert.doesNotMatch(js,/spec\.detach|campaign\.detach|sentryPrefix|trainingRows|workerData|traceHash|checkpoint/)
  new Script(js,{filename:file})
  return {html,hash}
}

export function exportTrial({weights,selector,source},verify=false){
  const {shared,intent,policy}=weights
  const {html,hash}=render(weights,selector),js=renderJS(weights,selector),data=JSON.stringify(weights)+'\n'
  const receipt={revision,file,hash,source,choices,selector:checksum(selector),policy:digest(policy),
    shared:digest(shared),intent:digest(intent),frozen:digest(weights),
    js:checksum(js),bytes:Buffer.byteLength(js),weights:Buffer.byteLength(data),parameters:checksum(data),
    html:checksum(html),pageBytes:Buffer.byteLength(html),promotion:false}
  const key=digest(receipt),folder=join(home,key)
  if(!verify)mkdirSync(folder,{recursive:true})
  for(const [name,body] of Object.entries({[file]:html,'bay.js':js,'weights.json':data,
    'manifest.json':JSON.stringify(receipt,null,2)+'\n'}))store(folder,name,body,verify)
  return {folder,key,receipt,weights}
}
