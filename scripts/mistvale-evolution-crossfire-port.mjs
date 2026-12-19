// Portable live delta head from the first block. All replay, evaluation
// and retry code remains in Node. No stored orders or map identities.
import assert from 'node:assert/strict'
import {mkdirSync,readFileSync} from 'node:fs'
import {join} from 'node:path'
import {Script} from 'node:vm'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {store} from './mistvale-evolution-relief-port.mjs'
import {parameters,kernel as detach} from './mistvale-evolution-detach-port.mjs'
import {kernel as prior,render as shell} from './mistvale-evolution-wardpair-port.mjs'
import {get} from './mistvale-evolution-pivot-source.mjs'
import {home} from './mistvale-evolution-crossfire-source.mjs'
export const file='Mistvale-Crossfire.html'
export const training='5588f43c477ded7ad8b5996ebd69e39b79213bbdf98844036aed1cfc42c7904f'
const revision=version([import.meta.url,...['crossfire-policy','crossfire-learn','crossfire-driver','wardpair-port',
  'detach-port','maneuver-export','detach-policy','detach-lanes','contact-field','relief-mask','beacon-orders',
  'known-forts','sentry-export','march-ffa'].map(k=>'mistvale-evolution-'+k+'.mjs')])
function swap(s,a,b){
  const i=s.indexOf(a)
  assert.ok(i>=0&&i===s.lastIndexOf(a),'Expected one marker '+a.slice(0,30))
  return s.slice(0,i)+b+s.slice(i+a.length)
}
function source(name,stop){
  const text=readFileSync(new URL('mistvale-evolution-crossfire-'+name+'.mjs',import.meta.url),'utf8')
  const i=stop?text.indexOf('export function '+stop+'('):text.length
  assert.ok(i>0)
  return text.slice(0,i).replaceAll('\r\n','\n').replace(/^import .+$/gm,'')
    .replace(/^export /gm,'').replace(/^ *\/\/.*$/gm,'').trim()
}
export function kernel(){
  const body=['return (()=>{',source('policy','respond'),source('learn','forecast'),source('driver'),
    'return (M,ctx,model,observe)=>checked(M,ctx,pilot(M,ctx,model.intent,model.head,observe))',
    '})()'].join('\n')
  const code=swap(detach(),'return (M,ctx,model,observe)=>checked(M,ctx,detach(M,ctx,model,observe))',body)
  assert.doesNotMatch(code,/<\/script|\b(import|export|require|process|workerData|globalThis|document|fetch|readFileSync|checkpoint|trainingRows|simulate|traceHash|retry|attempts|outcomes|train|proof)\b|\.(rng|seed)\b/)
  return code
}
export function weights(){
  const dir=join(home,'fit',training),head=get(dir,'player')
  const plan=get(dir,'plan'),summary=get(dir,'summary')
  assert.equal(digest(plan),training)
  assert.equal(plan.through,33)
  assert.equal(summary.key,training)
  assert.equal(digest(head),summary.player)
  assert.deepEqual(Object.keys(head),['delta'])
  assert.deepEqual(Object.keys(head.delta),['w'])
  assert.equal(head.delta.w.length,21)
  assert.ok(head.delta.w.every(Number.isFinite))
  return {...parameters(),head}
}
export function render({shared,intent,head}){
  const model={intent,head},hash=digest({shared,gate:true,crossfire:model})
  const base=shell({shared,intent})
  let html=swap(base.html,prior(),kernel())
  html=swap(html,'model.wardpair='+JSON.stringify({intent,variant:'pair'}),'model.crossfire='+JSON.stringify(model))
  html=swap(html,'spec.wardpair,e=>','spec.crossfire,e=>')
  html=swap(html,"T('盾兵与预备队实验','Guard and reserve')","T('接战追击实验','Counterattack trial')")
  html=swap(html,'name="mistvale-wardpair-model" content="'+base.hash+'"','name="mistvale-crossfire-model" content="'+hash+'"')
  const i=html.indexOf('const startSentry=')
  assert.ok(i>0)
  const code=html.slice(html.lastIndexOf('<script>',i)+8,html.indexOf('</script>',i))
  assert.doesNotMatch(code,/spec\.wardpair|campaign\.wardpair|trainingRows|sentryPrefix|traceHash/)
  new Script(code,{filename:file})
  return {hash,html}
}
export function exportTrial(verify=false){
  const w=weights(),{hash,html}=render(w)
  const receipt={revision,file,training,kernel:digest(kernel()),hash,html:digest(html.replaceAll('\r\n','\n')),
    head:digest(w.head),intent:digest(w.intent),shared:digest(w.shared)}
  const folder=join(home,'browser',digest(receipt))
  if(!verify)mkdirSync(folder,{recursive:true})
  store(folder,file,html,verify)
  store(folder,'portable.json',JSON.stringify(receipt,null,2)+'\n',verify)
  return {receipt,folder,weights:w}
}
if(import.meta.main)console.log(exportTrial(process.argv.includes('--verify')).folder)
