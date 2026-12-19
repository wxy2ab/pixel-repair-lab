// Optional standalone player. The session, UI and engine are exactly those
// of the detached experiment. No training job or retry table is packaged.
import assert from 'node:assert/strict'
import {mkdirSync,readFileSync} from 'node:fs'
import {join} from 'node:path'
import {Script} from 'node:vm'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {root,version} from './mistvale-evolution-jobs.mjs'
import {store} from './mistvale-evolution-relief-port.mjs'
import {parameters,render as old,kernel as source} from './mistvale-evolution-detach-port.mjs'

export const file='Mistvale-WardPair.html'
const revision=version([import.meta.url,...['wardpair-policy','detach-port','detach-policy','detach-lanes',
  'maneuver-export','contact-field','relief-mask','pressure-hold','maneuver-policy','maneuver-stage',
  'beacon-orders','sentry-export','march-ffa'].map(n=>'mistvale-evolution-'+n+'.mjs')])
function swap(s,a,b){
  const i=s.indexOf(a)
  assert.ok(i>=0&&s.lastIndexOf(a)===i,'Expected one '+a.slice(0,25))
  return s.slice(0,i)+b+s.slice(i+a.length)
}
export function kernel(){
  const policy=readFileSync(new URL('mistvale-evolution-wardpair-policy.mjs',import.meta.url),'utf8')
    .replaceAll('\r\n','\n').replace(/^import .+$/gm,'').replace(/^export /gm,'').replace(/^ *\/\/.*$/gm,'')
  const anchor='return (M,ctx,model,observe)=>checked(M,ctx,detach(M,ctx,model,observe))'
  const body=['return (()=>{',policy,'return (M,ctx,model,observe)=>checked(M,ctx,bastion(M,ctx,model.intent,model.variant,{push:observe}))',
    '})()'].join('\n')
  const result=swap(source(),anchor,body)
  assert.doesNotMatch(result,/<\/script|\b(import|export|require|process|workerData|globalThis|document|fetch|readFileSync|checkpoint|trainingRows|simulate|traceHash|retry|attempts|outcomes)\b|\.(rng|seed)\b/)
  return result
}
export function render({shared,intent}){
  const model={intent,variant:'pair'},hash=digest({shared,gate:true,wardpair:model}),base=old(shared,intent)
  let html=swap(base.html,source(),kernel())
  html=swap(html,'M.sentryPrefix=(notify,observe)=>startSentry(M,{notify,fallback:()=>({next:()=>null})},M.v1313Model.weights.campaign.detach,observe)','')
  html=swap(html,'model.detach='+JSON.stringify({intent}),'model.wardpair='+JSON.stringify(model))
  html=swap(html,'spec.detach,e=>{session.vote=e}','spec.wardpair,e=>{session.vote=e}')
  // The native hot-seat engine resolves legal movement on the current
  // board even if a driver filters a unit's MP or passes a partial army.
  // For a clear FFA seat its public frame supplies that same occupancy.
  // A detached projection has its own config, so it uses projected units.
  html=swap(html,'const startSentry=',[
    'const legalFrames=new WeakMap(),rawRoutes=M.moves',
    'M.moves=(s,...args)=>rawRoutes(legalFrames.get(s.config)??s,...args)',
    'const startSentry='].join('\n'))
  html=swap(html,'const spec=m?.weights?.campaign',
    'const spec=m?.weights?.campaign\n    if(spec&&s.ffaId&&!s.fog)legalFrames.set(s.config,s)')
  html=swap(html,"T('协同集火实验','Coordinated fire')","T('盾兵与预备队实验','Guard and reserve')")
  html=swap(html,'name="mistvale-detach-model" content="'+base.hash+'"','name="mistvale-wardpair-model" content="'+hash+'"')
  const at=html.indexOf('const startSentry=')
  assert.ok(at>0)
  const body=html.slice(html.lastIndexOf('<script>',at)+8,html.indexOf('</script>',at))
  assert.doesNotMatch(body,/spec\.detach|campaign\.detach|sentryPrefix|trainingRows|traceHash/)
  new Script(body,{filename:file})
  return {html,hash}
}
export function exportTrial(verify=false){
  const weights=parameters(),{html,hash}=render(weights)
  const receipt={revision,file,kernel:digest(kernel()),hash,html:digest(html.replaceAll('\r\n','\n')),
    intent:digest(weights.intent),shared:digest(weights.shared)}
  const folder=join(root,'training/mistvale/evolution/wardpair/browser',digest(receipt))
  if(!verify)mkdirSync(folder,{recursive:true})
  store(folder,file,html,verify)
  store(folder,'portable.json',JSON.stringify(receipt,null,2)+'\n',verify)
  return {folder,receipt,weights}
}
if(import.meta.main)console.log(exportTrial(process.argv.includes('--verify')).folder)
