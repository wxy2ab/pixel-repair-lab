// Optional offline game. The original ledger uses truce with select set
// permanently to "base". That route is just the staged + finish driver.
import assert from 'node:assert/strict'
import {mkdirSync} from 'node:fs'
import {join} from 'node:path'
import {Script} from 'node:vm'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {core} from './mistvale-evolution-campaign-trials.mjs'
import {frozen} from './mistvale-evolution-maneuver-intent-fit.mjs'
import {store} from './mistvale-evolution-relief-port.mjs'
import {render as oldRender,kernel as oldKernel} from './mistvale-evolution-detach-port.mjs'
import {home,body,bundle,validate,checksum} from './mistvale-evolution-ledger-port-bundle.mjs'
export const file='Mistvale-Ledger.html'
const revision=version([import.meta.url,...['ledger-port-bundle','ledger-play','truce-play',
 'detach-port','detach-policy','detach-lanes','relief-mask','beacon-orders','sentry-export','relief-port',
 'maneuver-export','maneuver-intent-fit','maneuver-stage'].map(k=>'mistvale-evolution-'+k+'.mjs')])
function once(s,marker,next){
 const p=s.indexOf(marker)
 assert.ok(p>=0&&p===s.lastIndexOf(marker),'Missing or duplicate adapter marker '+marker.slice(0,36))
 return s.slice(0,p)+next+s.slice(p+marker.length)
}
export function kernel(){
 const adapter='return (M,ctx,model,observe)=>checked(M,ctx,detach(M,ctx,model,observe))'
 const content=['return (()=>{',body(true),
   "function truce(M,ctx,intent){return finish(M,ctx,staged(masked(M),ctx,intent,'both'),()=>{})}",
   'return (M,ctx,model,observe)=>checked(M,ctx,ledger(M,ctx,model.intent,p=>select(model.player,project(p)),observe))',
   '})()'].join('\n')
 const code=once(oldKernel(),adapter,content)
 assert.doesNotMatch(code,/<\/script|\b(import|require|export|process|traceHash|workerData|checkpoint|trainingRows|simulate|readIntentFit|winner|retry|recover|ranking)\b|\.(?:rng|seed)\b/)
 return code
}
export function render({intent,player,shared}){
 validate(player)
 const base=oldRender(shared,intent),model={intent,player}
 const hash=digest({shared,gate:true,ledger:model})
 let html=once(base.html,oldKernel(),kernel())
 html=once(html,'M.sentryPrefix=(notify,observe)=>startSentry(M,{notify,fallback:()=>({next:()=>null})},M.v1313Model.weights.campaign.detach,observe)','')
 html=once(html,'model.detach='+JSON.stringify({intent}),'model.ledger='+JSON.stringify(model))
 html=once(html,'spec.detach,e=>{session.vote=e}','spec.ledger,e=>{session.vote=e}')
 html=once(html,"T('协同集火实验','Coordinated fire')","T('招募与补给实验','Recruitment and supplies')")
 html=once(html,'name="mistvale-detach-model" content="'+base.hash+'"','name="mistvale-ledger-model" content="'+hash+'"')
 const at=html.indexOf('const startSentry=')
 assert.ok(at>0)
 const js=html.slice(html.lastIndexOf('<script>',at)+8,html.indexOf('</script>',at))
 assert.doesNotMatch(js,/spec\.detach|campaign\.detach|sentryPrefix|trainingRows|traceHash|checkpoint/)
 new Script(js,{filename:file})
 return {html,hash}
}
export function exportTrial(verify=false){
 const {player,key:candidate}=bundle(true)
 const {shared}=core(),{model:{x:intent},seal}=frozen()
 const weights={shared,intent,player}
 const {html,hash}=render(weights)
 const receipt={revision,file,candidate,hash,sha256:checksum(html),bytes:Buffer.byteLength(html),
   shared:digest(shared),intent:seal.key,player:digest(player),kernel:digest(kernel()),promotion:false}
 const key=digest(receipt),dir=join(home,'page',key)
 if(!verify)mkdirSync(dir,{recursive:true})
 store(dir,file,html,verify)
 store(dir,'manifest.json',JSON.stringify(receipt,null,2)+'\n',verify)
 return {dir,key,receipt,weights}
}
if(import.meta.main){
 const {dir,receipt}=exportTrial(process.argv.includes('--verify'))
 console.log(dir,receipt.bytes,receipt.hash)
}
