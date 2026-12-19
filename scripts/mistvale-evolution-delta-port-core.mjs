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
import {kernel as bay} from './mistvale-evolution-bay-port-core.mjs'
import {parameters} from './mistvale-evolution-detach-port.mjs'
import {policy,scripts} from './mistvale-evolution-delta-policy.mjs'
import {truce} from './mistvale-evolution-truce-play.mjs'

export const file='Mistvale-Delta.html'
export const home=join(root,'training/mistvale/evolution/delta-port')
export const choices=['base',...Object.keys(scripts)]
const revision=version([import.meta.url,...['delta-policy','bay-port-core','harbor-shield','contact-field',
  'toll-position','harbor-clear','outrider-wing','relief-public','truce-play','detach-port','detach-lanes',
  'detach-policy','beacon-orders','relief-mask','sentry-export','maneuver-export','campaign-export',
  'ledger-port-bundle'].map(n=>'mistvale-evolution-'+n+'.mjs')])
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


// Build one selector per physical seat per game. The decision is still
// requested every time the dynamic policy has an eligible observation.
export function openDelta(M,ctx,{intent},record=()=>{},select){
  if(typeof select!=='function')throw Error('Expected a Delta selection callback')
  const base=truce(M,ctx,intent,()=>'base')
  return policy(M,ctx,base,record,x=>{
    const name=select(x)
    if(!choices.includes(name))throw Error('Unknown Delta route')
    return name
  })
}
function selectorCode(selector,factory=null){
  assert.ok(typeof selector==='string'&&selector.trim())
  if(factory!==null)assert.match(factory,/^[a-zA-Z_$][\w$]*$/)
  const tail=factory?'return '+factory+'(__deltaModel)':'return x=>select(x,__deltaModel)'
  return ['function makeDeltaSelector(__deltaModel){',clean(selector),';',tail,'}'].join('\n')
}
export function kernel(selector,factory=null){
  // Reuse just the public movement and combat helpers of the earlier port.
  // All previous policy branches and the old router are stripped together.
  const prior=bay('function direct(){}')
  const start=prior.indexOf('const following=(()=>{')
  const end='return (M,ctx,spec,record)=>checked(M,ctx,openDriver(M,ctx,spec,record,select))'
  const stop=prior.indexOf(end)
  assert.ok(start>0&&stop>start)
  const body=[
    'const {sector,escort}=(()=>{',part('harbor-shield','const key=','export function protect'),
    'return {sector,escort}})()',
    'const policy=(()=>{',part('delta-policy'),'return policy})()',
    'const choices='+JSON.stringify(choices),
    emit(openDelta),selectorCode(selector,factory),
    'return (M,ctx,spec,record,select)=>checked(M,ctx,openDelta(M,ctx,spec,record,',
    '  select??makeDeltaSelector(spec.model)))'
  ].join('\n')
  const js=substitute(prior,prior.slice(start,stop+end.length),body)
  assert.doesNotMatch(js,/<\/script|\b(import|export|require|assert|process|workerData|globalThis|document|fetch|WebSocket|readFileSync|checkpoint|traceHash|winner|trainingRows|replay|openDriver)\b|\.(?:rng|seed)\b/)
  return js
}
const literal=x=>JSON.stringify(x).replaceAll('<','\\u003c')
export function renderJS({intent,model},selector,factory=null){
  validate(intent)
  const js=["(()=>{'use strict'",kernel(selector,factory),'const spec='+literal({intent,model}),
    'const driver=(M,ctx,model=spec.model,record,select)=>startSentry(M,ctx,{intent:spec.intent,model},record,select)',
    'globalThis.MistvaleDelta=Object.freeze({driver})','})()',''].join('\n')
  new Script(js,{filename:'delta.js'})
  return js
}

export function render({shared,intent,model},selector,factory=null){
  validate(intent)
  const base=shell(shared,intent)
  const spec={intent,model},hash=digest({shared,gate:true,delta:spec})
  let html=substitute(base.html,original(),kernel(selector,factory))
  html=substitute(html,'M.sentryPrefix=(notify,observe)=>startSentry(M,{notify,fallback:()=>({next:()=>null})},M.v1313Model.weights.campaign.detach,observe)','')
  html=substitute(html,'model.detach='+JSON.stringify({intent}),'model.delta='+literal(spec))
  html=substitute(html,'spec.detach,e=>{session.vote=e}','spec.delta,e=>{session.vote=e}')
  html=substitute(html,'session.driver=session.start(s)','session.vote=null\n      session.change=null\n      session.driver=session.start(s)')
  html=substitute(html,"T('协同集火实验','Coordinated fire')","T('逐轮选路实验','Delta adaptive trial')")
  html=substitute(html,'name="mistvale-detach-model" content="'+base.hash+'"','name="mistvale-delta-model" content="'+hash+'"')
  const at=html.indexOf('const startSentry=')
  assert.ok(at>0)
  const js=html.slice(html.lastIndexOf('<script>',at)+8,html.indexOf('</script>',at))
  assert.doesNotMatch(js,/spec\.detach|campaign\.detach|sentryPrefix|trainingRows|workerData|traceHash|checkpoint/)
  new Script(js,{filename:file})
  return {html,hash}
}

export function exportTrial({weights,selector,source,factory=null},verify=false){
  const {shared,intent,model}=weights
  assert.deepEqual(JSON.parse(JSON.stringify(model)),model)
  assert.ok(source)
  const {html,hash}=render(weights,selector,factory),js=renderJS(weights,selector,factory),data=JSON.stringify(weights)+'\n'
  const receipt={revision,file,hash,source,choices,factory,selector:checksum(selector),model:digest(model),
    shared:digest(shared),intent:digest(intent),frozen:digest(weights),
    js:checksum(js),bytes:Buffer.byteLength(js),weights:Buffer.byteLength(data),parameters:checksum(data),
    html:checksum(html),pageBytes:Buffer.byteLength(html),promotion:false}
  const key=digest(receipt),folder=join(home,key)
  if(!verify)mkdirSync(folder,{recursive:true})
  for(const [name,body] of Object.entries({[file]:html,'delta.js':js,'weights.json':data,
    'manifest.json':JSON.stringify(receipt,null,2)+'\n'}))store(folder,name,body,verify)
  return {folder,key,receipt,weights}
}



export function fixed(arm='spear'){
  assert.ok(choices.includes(arm))
  const factory=arm==='ward'?'makeSelect':null
  const selector=factory?'function makeSelect(model){let last=0;return x=>{if(x.round<=last)throw Error("Repeated turn");last=x.round;return model.arm}}':
    'function select(x,model){return model.arm}'
  return {weights:{...parameters(),model:{arm}},selector,factory,source:{kind:'fixed',arm}}
}
if(import.meta.main){
  const arm=process.argv.slice(2).find(t=>!t.startsWith('--'))??'spear'
  const trial=exportTrial(fixed(arm),process.argv.includes('--verify'))
  console.log(trial.folder,trial.receipt.hash)
}
