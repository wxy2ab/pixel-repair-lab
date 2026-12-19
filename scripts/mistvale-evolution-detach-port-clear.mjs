// A separate deployment. Keep the original frozen page and both archived
// match arms intact. Only the projected movement API inside detach changes.
import assert from 'node:assert/strict'
import {mkdirSync} from 'node:fs'
import {join} from 'node:path'
import {parseArgs} from 'node:util'
import {Script} from 'node:vm'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {root,version} from './mistvale-evolution-jobs.mjs'
import {store} from './mistvale-evolution-relief-port.mjs'
import {masked} from './mistvale-evolution-relief-mask.mjs'
import {detach} from './mistvale-evolution-detach-policy.mjs'
import {kernel as oldKernel,render as oldRender,key,parameters} from './mistvale-evolution-detach-port.mjs'

export const file='Mistvale-Detach-Clear.html'
const revision=version([import.meta.url,...['detach-port','detach-policy','relief-mask','beacon-orders','relief-port'].map(t=>'mistvale-evolution-'+t+'.mjs')])
const clean=s=>s.replaceAll('\r\n','\n')
export function clear(M,ctx,model,observe){
  return detach(masked(M),ctx,model,observe)
}
function once(s,marker,value){
  assert.ok(s.includes(marker)&&s.indexOf(marker)===s.lastIndexOf(marker))
  return s.replace(marker,()=>value)
}
export function kernel(){
  const adapter='return (M,ctx,model,observe)=>checked(M,ctx,detach(M,ctx,model,observe))'
  return once(oldKernel(),adapter,clean(clear.toString())+'\nreturn (M,ctx,model,observe)=>checked(M,ctx,clear(M,ctx,model,observe))')
}
export function render(shared,intent){
  const {html,hash}=oldRender(shared,intent)
  let s=once(html,oldKernel(),kernel())
  s=once(s,"T('协同集火实验','Coordinated fire')","T('协同集火·已知路线','Coordinated fire · known paths')")
  s=once(s,'name="mistvale-detach-model"','name="mistvale-detach-clear-model"')
  const at=s.indexOf('const startSentry=')
  assert.ok(at>0)
  new Script(s.slice(s.lastIndexOf('<script>',at)+8,s.indexOf('</script>',at)),{filename:file})
  assert.doesNotMatch(kernel(),/\b(import|require|workerData|traceHash|globalThis|document|readFileSync|process|fetch|checkpoint)\b|\.(rng|seed)\b/)
  return {html:s,hash}
}
export function exportTrial({verify=false}={}){
  const {intent,shared}=parameters(),{html,hash}=render(shared,intent)
  const receipt={revision,baseTrial:key,shared:digest(shared),hash,file,kernel:digest(kernel()),html:digest(clean(html)),
    adjustment:'masked projected movement for staged and detach, unchanged real actions and Shared fallback'}
  const folder=join(root,'training/mistvale/evolution/detach-browser-clear',digest(receipt))
  if(!verify)mkdirSync(folder,{recursive:true})
  store(folder,file,html,verify)
  store(folder,'clear-portable.json',JSON.stringify(receipt,null,2)+'\n',verify)
  return {folder,receipt,intent}
}
if(import.meta.main){
  const {folder,receipt}=exportTrial(parseArgs({options:{verify:{type:'boolean'}}}).values)
  console.log({folder,receipt})
}
