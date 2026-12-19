// Optional offline trial. No sample state, labels or Node imports in the JS.
import assert from 'node:assert/strict'
import {mkdirSync} from 'node:fs'
import {join} from 'node:path'
import {Script} from 'node:vm'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {core} from './mistvale-evolution-campaign-trials.mjs'
import {frozen} from './mistvale-evolution-maneuver-intent-fit.mjs'
import {store} from './mistvale-evolution-relief-port.mjs'
import {clean,checksum} from './mistvale-evolution-ledger-port-bundle.mjs'
import {home,render as oldPage,kernel as oldKernel,validate} from './mistvale-evolution-toll-port.mjs'
import {returnPlan,back} from './mistvale-evolution-toll-back.mjs'
import {weights} from './mistvale-evolution-toll-driver.mjs'
import {survey} from './mistvale-evolution-truce-survey.mjs'

const revision=version([import.meta.url,...['toll-port','toll-back','toll-driver','toll-position','truce-survey',
  'detach-port','maneuver-export','beacon-orders'].map(k=>'mistvale-evolution-'+k+'.mjs')])
export const file='Mistvale-Toll-Back.html'
function replace(s,token,value){
  const i=s.indexOf(token)
  assert.ok(i>=0&&i===s.lastIndexOf(token),'Unexpected adapter marker '+token.slice(0,32))
  return s.slice(0,i)+value+s.slice(i+token.length)
}
export function kernel(){
  const adapter='return (M,ctx,spec,observe=()=>{})=>checked(M,ctx,control(M,ctx,spec,observe,spec.player))'
  const body=[clean(returnPlan.toString()),clean(back.toString()),
    'return (M,ctx,spec,observe=()=>{})=>checked(M,ctx,back(M,ctx,spec.intent,spec.player,observe))'].join('\n')
  const text=replace(oldKernel(),adapter,body)
  assert.doesNotMatch(text,/<\/script|\b(import|export|process|workerData|require|document|fetch|WebSocket|readFileSync|checkpoint|traceHash|simulate|winner|sampleIndex|trainingRows|replay|retry)\b|\.(?:rng|seed)\b/)
  return text
}
export function moduleJS(){
  const js=["(()=>{'use strict'",kernel(),'const player='+JSON.stringify(validate(weights)),
    'const driver=(M,ctx,{intent},record)=>startSentry(M,ctx,{intent,player},record)',
    'globalThis.MistvaleTollBack=Object.freeze({driver,control:startSentry})','})()',''].join('\n')
  new Script(js,{filename:'back.js'})
  return js
}
export function render(shared,intent){
  const old=oldPage(shared,intent,weights),model={intent,player:weights}
  const hash=digest({shared,gate:true,back:model})
  let html=replace(old.html,oldKernel(),kernel())
  html=replace(html,'model.toll='+JSON.stringify(model),'model.back='+JSON.stringify(model))
  html=replace(html,'spec.toll,e=>{session.vote=e}','spec.back,e=>{session.vote=e}')
  html=replace(html,"T('领主避险实验','Leader safety trial')","T('领主回城实验','Leader return trial')")
  html=replace(html,'name="mistvale-toll-model" content="'+old.hash+'"','name="mistvale-toll-back-model" content="'+hash+'"')
  const position=html.indexOf('const startSentry=')
  assert.ok(position>0)
  const src=html.slice(html.lastIndexOf('<script>',position)+8,html.indexOf('</script>',position))
  assert.doesNotMatch(src,/spec\.toll|campaign\.toll|trainingRows|workerData|traceHash|checkpoint/)
  new Script(src,{filename:file})
  return {html,hash}
}
export function exportTrial(verify=false){
  const {shared}=core(),{model:{x:intent},seal}=frozen(),{models,key:source}=survey()
  for(const k of ['attack','win'])assert.deepEqual(weights[k],models[42][k])
  const {html,hash}=render(shared,intent),js=moduleJS()
  const receipt={revision,file,hash,source,through:42,intent:seal.key,shared:digest(shared),
    model:digest(weights),script:checksum(js),bytes:Buffer.byteLength(js),html:checksum(html),
    pageBytes:Buffer.byteLength(html),development:true,promotion:false}
  const key=digest(receipt),folder=join(home,'back',key)
  if(!verify)mkdirSync(folder,{recursive:true})
  for(const [name,content] of Object.entries({[file]:html,'back.js':js,
    'weights.json':JSON.stringify(weights)+'\n','manifest.json':JSON.stringify(receipt,null,2)+'\n'}))
    store(folder,name,content,verify)
  return {key,folder,receipt,intent,shared}
}
if(import.meta.main){
  const r=exportTrial(process.argv.includes('--verify'))
  console.log(r.folder,r.receipt)
}
