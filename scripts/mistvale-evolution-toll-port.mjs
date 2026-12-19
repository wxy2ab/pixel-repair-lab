// Self-contained controller for a public observer. No paths or samples
// enter the bundle. The optional page supplies the existing Shared adapter.
import assert from 'node:assert/strict'
import {mkdirSync,readFileSync} from 'node:fs'
import {join} from 'node:path'
import {Script} from 'node:vm'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {version,root} from './mistvale-evolution-jobs.mjs'
import {core} from './mistvale-evolution-campaign-trials.mjs'
import {frozen} from './mistvale-evolution-maneuver-intent-fit.mjs'
import {render as previous,kernel as original} from './mistvale-evolution-detach-port.mjs'
import {store} from './mistvale-evolution-relief-port.mjs'
import {checksum,clean} from './mistvale-evolution-ledger-port-bundle.mjs'
import {survey} from './mistvale-evolution-truce-survey.mjs'
import {roster} from './mistvale-evolution-duty-roster.mjs'
import {evaluate} from './mistvale-evolution-adapt-situation.mjs'
import {changes} from './mistvale-evolution-adapt-play.mjs'
import {sense} from './mistvale-evolution-truce-frames.mjs'
import {exposure} from './mistvale-evolution-concert-shelter.mjs'
import {control,weights} from './mistvale-evolution-toll-driver.mjs'

export const home=join(root,'training/mistvale/evolution/toll-port')
export const file='Mistvale-Toll.html'
const revision=version([import.meta.url,...['toll-driver','toll-position','truce-frames','truce-play',
  'truce-survey','truce-radar','concert-shelter','crossfire-policy','duty-roster','adapt-situation',
  'adapt-play','detach-port','detach-lanes','detach-policy','beacon-orders','relief-mask','sentry-export',
  'maneuver-export','ledger-port-bundle'].map(k=>'mistvale-evolution-'+k+'.mjs')])
export function validate(model){
  assert.deepEqual(Object.keys(model).sort(),['attack','win'])
  for(const w of Object.values(model)){
    assert.ok(Array.isArray(w)&&w.length===41&&Array.from(w).every(Number.isFinite))
  }
  return model
}
function replace(s,a,b){
  const i=s.indexOf(a)
  assert.ok(i>=0&&i===s.lastIndexOf(a),'Unrecognized adapter marker '+a.slice(0,32))
  return s.slice(0,i)+b+s.slice(i+a.length)
}
function source(name,until){
  const js=clean(readFileSync(new URL('./mistvale-evolution-'+name+'.mjs',import.meta.url),'utf8'))
  const end=until?js.indexOf(until):js.length
  assert.ok(end>0)
  return js.slice(0,end).replace(/^import .+$/gm,'').replace(/^export /gm,'').replace(/^ *\/\/.*$/gm,'').trim()
}
export function kernel(){
  // For a permanent "base" choice truce only passes staged and finish
  // notifications through. It never invokes a truce intervention.
  const module=['return (()=>{',
    "function truce(M,ctx,intent){return finish(M,ctx,staged(masked(M),ctx,intent,'both'),()=>{})}",
    ...[roster,evaluate,changes,sense,exposure].map(f=>clean(f.toString())),
    source('truce-radar','export function fit('),
    'const replies=(()=>{',source('crossfire-policy','function canFire('),'return replies})()',
    source('toll-position'),clean(control.toString()),
    'return (M,ctx,spec,observe=()=>{})=>checked(M,ctx,control(M,ctx,spec,observe,spec.player))',
    '})()'].join('\n')
  const text=replace(original(),'return (M,ctx,model,observe)=>checked(M,ctx,detach(M,ctx,model,observe))',module)
  assert.doesNotMatch(text,/<\/script|\b(import|export|process|workerData|require|globalThis|document|fetch|WebSocket|readFileSync|checkpoint|traceHash|simulate|winner|sampleIndex|trainingRows|replay|retry)\b|\.(?:rng|seed)\b/)
  return text
}
export function renderJS(player=weights){
  const text=["(()=>{'use strict'",kernel(),'const player='+JSON.stringify(validate(player)),
    'const driver=(M,ctx,{intent},record)=>startSentry(M,ctx,{intent,player},record)',
    'globalThis.MistvaleToll=Object.freeze({driver,control:startSentry})','})()',''].join('\n')
  new Script(text,{filename:'toll.js'})
  return text
}
export function render(shared,intent,player=weights){
  validate(player)
  const base=previous(shared,intent),model={intent,player}
  const hash=digest({shared,gate:true,toll:model})
  let html=replace(base.html,original(),kernel())
  html=replace(html,'M.sentryPrefix=(notify,observe)=>startSentry(M,{notify,fallback:()=>({next:()=>null})},M.v1313Model.weights.campaign.detach,observe)','')
  html=replace(html,'model.detach='+JSON.stringify({intent}),'model.toll='+JSON.stringify(model))
  html=replace(html,'spec.detach,e=>{session.vote=e}','spec.toll,e=>{session.vote=e}')
  html=replace(html,"T('协同集火实验','Coordinated fire')","T('领主避险实验','Leader safety trial')")
  html=replace(html,'name="mistvale-detach-model" content="'+base.hash+'"','name="mistvale-toll-model" content="'+hash+'"')
  const at=html.indexOf('const startSentry=')
  assert.ok(at>0)
  const js=html.slice(html.lastIndexOf('<script>',at)+8,html.indexOf('</script>',at))
  assert.doesNotMatch(js,/spec\.detach|campaign\.detach|sentryPrefix|trainingRows|workerData|traceHash|checkpoint/)
  new Script(js,{filename:file})
  return {html,hash}
}
export function exportTrial(verify=false){
  const {shared}=core(),{model:{x:intent},seal}=frozen(),{models,key:source}=survey()
  for(const k of ['attack','win'])assert.deepEqual(weights[k],models[42][k])
  const {html,hash}=render(shared,intent),js=renderJS(),data=JSON.stringify(weights)+'\n'
  const receipt={revision,file,hash,source,through:42,intent:seal.key,shared:digest(shared),
    model:digest(weights),js:checksum(js),bytes:Buffer.byteLength(js),weights:Buffer.byteLength(data),
    html:checksum(html),pageBytes:Buffer.byteLength(html),promotion:false}
  const key=digest(receipt),folder=join(home,key)
  if(!verify)mkdirSync(folder,{recursive:true})
  for(const [k,s] of Object.entries({[file]:html,'toll.js':js,'weights.json':data,
    'manifest.json':JSON.stringify(receipt,null,2)+'\n'}))store(folder,k,s,verify)
  return {folder,key,receipt,intent,shared}
}
if(import.meta.main){
  const {folder,receipt}=exportTrial(process.argv.includes('--verify'))
  console.log(folder,receipt)
}
