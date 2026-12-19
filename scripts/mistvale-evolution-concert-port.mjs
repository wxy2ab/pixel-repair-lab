// Offline, optional form experiment. The page receives the historical
// shared selector and public intent model only, never the replay archive.
import assert from 'node:assert/strict'
import {mkdirSync,readFileSync} from 'node:fs'
import {join} from 'node:path'
import {Script} from 'node:vm'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {root,version} from './mistvale-evolution-jobs.mjs'
import {store} from './mistvale-evolution-relief-port.mjs'
import {parameters,kernel as detach} from './mistvale-evolution-detach-port.mjs'
import {kernel as prior,render as shell} from './mistvale-evolution-wardpair-port.mjs'

export const file='Mistvale-Concert.html'
export const home=join(root,'training/mistvale/evolution/concert-port')
const revision=version([import.meta.url,...['concert-plan','concert-play','wardpair-port','detach-port',
  'maneuver-export','detach-policy','detach-lanes','contact-field','relief-mask','beacon-orders',
  'known-forts','sentry-export','march-ffa'].map(k=>'mistvale-evolution-'+k+'.mjs')])
function swap(s,a,b){
  const i=s.indexOf(a)
  assert.ok(i>=0&&i===s.lastIndexOf(a),'Expected one marker '+a.slice(0,30))
  return s.slice(0,i)+b+s.slice(i+a.length)
}
function source(name){
  const url=new URL('mistvale-evolution-concert-'+name+'.mjs',import.meta.url)
  return readFileSync(url,'utf8').replaceAll('\r\n','\n').replace(/^import .+$/gm,'')
    .replace(/^export /gm,'').replace(/^ *\/\/.*$/gm,'').trim()
}
export function kernel(){
  const body=['return (()=>{',source('plan'),source('play'),
    'return (M,ctx,model,observe)=>{',
    "if(model.arm!=='form')throw Error('Expected the fixed form arm')",
    'return checked(M,ctx,concert(M,ctx,model.intent,model.arm,',
    '({round,proposal,first,replaced})=>observe({round,proposal,first,replaced})))',
    '}','})()'].join('\n')
  const code=swap(detach(),'return (M,ctx,model,observe)=>checked(M,ctx,detach(M,ctx,model,observe))',body)
  assert.doesNotMatch(code,/<\/script|\b(import|export|require|process|workerData|globalThis|document|fetch|readFileSync|checkpoint|trainingRows|simulate|traceHash|retry|attempts|outcomes|train|proof)\b|\.(rng|seed)\b/)
  return code
}
export function render({shared,intent}){
  const model={intent,arm:'form'},hash=digest({shared,gate:true,concert:model})
  const base=shell({shared,intent})
  let html=swap(base.html,prior(),kernel())
  html=swap(html,'model.wardpair='+JSON.stringify({intent,variant:'pair'}),'model.concert='+JSON.stringify(model))
  html=swap(html,'spec.wardpair,e=>','spec.concert,e=>')
  html=swap(html,"T('盾兵与预备队实验','Guard and reserve')","T('集结与冲锋实验','Regroup and charge')")
  html=swap(html,'name="mistvale-wardpair-model" content="'+base.hash+'"','name="mistvale-concert-model" content="'+hash+'"')
  const i=html.indexOf('const startSentry=')
  assert.ok(i>0)
  const code=html.slice(html.lastIndexOf('<script>',i)+8,html.indexOf('</script>',i))
  assert.doesNotMatch(code,/spec\.wardpair|campaign\.wardpair|trainingRows|sentryPrefix|traceHash/)
  new Script(code,{filename:file})
  return {hash,html}
}
export function exportTrial(verify=false){
  const weights=parameters(),{hash,html}=render(weights)
  const receipt={revision,file,arm:'form',kernel:digest(kernel()),hash,html:digest(html.replaceAll('\r\n','\n')),
    intent:digest(weights.intent),shared:digest(weights.shared)}
  const folder=join(home,digest(receipt))
  if(!verify)mkdirSync(folder,{recursive:true})
  store(folder,file,html,verify)
  store(folder,'portable.json',JSON.stringify(receipt,null,2)+'\n',verify)
  return {receipt,folder,weights}
}
if(import.meta.main)console.log(exportTrial(process.argv.includes('--verify')).folder)
