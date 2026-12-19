// Isolated, first-play only. Importing parameters does not call allocate,
// open an evaluation board or read any evaluation outcomes.
import assert from 'node:assert/strict'
import {mkdirSync,readFileSync} from 'node:fs'
import {join} from 'node:path'
import {Script} from 'node:vm'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {root,version} from './mistvale-evolution-jobs.mjs'
import {parameters} from './mistvale-evolution-pivot-arena.mjs'
import {transaction} from './mistvale-evolution-relief-budget.mjs'
import {approach} from './mistvale-evolution-outrider-wing.mjs'
import {store} from './mistvale-evolution-relief-port.mjs'
import {render as oldRender,kernel as oldKernel} from './mistvale-evolution-detach-port.mjs'
export const file='Mistvale-Pivot.html'
export const home=join(root,'training/mistvale/evolution/pivot-browser')
const revision=version([import.meta.url,...['pivot-arena','pivot-policy','pivot-window','pivot-learn','relief-budget',
 'outrider-wing','detach-port','detach-policy','detach-lanes','relief-mask','beacon-orders','sentry-export','relief-port',
 'maneuver-export','maneuver-intent','maneuver-stage'].map(k=>'mistvale-evolution-'+k+'.mjs')])
const clean=s=>s.replaceAll('\r\n','\n')
function once(s,marker,next){
  const p=s.indexOf(marker)
  assert.ok(p>=0&&p===s.lastIndexOf(marker),'Unexpected portable adapter '+marker.slice(0,32))
  return s.slice(0,p)+next+s.slice(p+marker.length)
}
const text=name=>clean(readFileSync(new URL('./mistvale-evolution-pivot-'+name+'.mjs',import.meta.url),'utf8'))
  .replace(/^import .+$/gm,'').replace(/^export /gm,'').replace(/^ *\/\/.*$/gm,'').trim()
export function validate(player){
  assert.deepEqual(Object.keys(player).sort(),['play/drive','play/reinforce'])
  for(const head of Object.values(player)){
    assert.deepEqual(Object.keys(head),['w'])
    assert.equal(head.w.length,22)
    assert.ok(head.w.every(Number.isFinite))
  }
}
export function selector(){
  const src=text('learn'),stop=src.indexOf('function observe(')
  const start=src.indexOf('function pick('),end=src.indexOf('function retry(')
  assert.ok(stop>0&&start>stop&&end>start)
  return ['const firstPlay=(()=>{',once(src.slice(0,stop),"const routes=[...playerArms,'pressure','flank']",''),
    once(src.slice(start,end),"return {primary:'stay',retry:'pressure',afterStay:'pressure'}","return {primary:'stay'}"),
    'return {primary,gain}}','return pick','})()'].join('\n')
}
export function kernel(){
  const route="const original=route==='staged'?staged(masked(M),ctx,intent,'both'):rotate(M,ctx,intent,route,[],true)"
  const policy=once(once(text('policy'),route,"const original=staged(masked(M),ctx,intent,'both')"),",route='staged'",'')
  const adapter='return (M,ctx,model,observe)=>checked(M,ctx,detach(M,ctx,model,observe))'
  const code=['return (()=>{',selector(),text('window'),clean(transaction.toString()),
    'const approach=(()=>{const xy=p=>({x:p.x,y:p.y,z:p.z??0}),known=(M,s,p)=>!s.fog||M.explored(s,p)',
    clean(approach.toString()),'return approach})()',policy,
    'return (M,ctx,model,observe=()=>{})=>{',
    'const log={salvo:{push:e=>observe(e)},set decision(t){observe({pivotDecision:t})}}',
    'const first=state=>firstPlay(model.player,state).primary',
    'return checked(M,ctx,pivot(M,ctx,model.intent,first,log))','}','})()'].join('\n')
  const result=once(oldKernel(),adapter,code)
  assert.doesNotMatch(result,/<\/script|\b(import|export|require|process|workerData|globalThis|document|fetch|readFileSync|checkpoint|trainingRows|simulate|traceHash|rotate|afterStay|retry|attempts|outcomes)\b|\.(rng|seed)\b/)
  return result
}
export function render({shared,intent,player}){
  validate(player)
  const base=oldRender(shared,intent),model={intent,player}
  const hash=digest({shared,gate:true,pivot:model})
  let html=once(base.html,oldKernel(),kernel())
  html=once(html,'M.sentryPrefix=(notify,observe)=>startSentry(M,{notify,fallback:()=>({next:()=>null})},M.v1313Model.weights.campaign.detach,observe)','')
  html=once(html,'model.detach='+JSON.stringify({intent}),'model.pivot='+JSON.stringify(model))
  html=once(html,'spec.detach,e=>{session.vote=e}','spec.pivot,e=>{if(e.pivotDecision)session.pivotDecision=e.pivotDecision;else session.vote=e}')
  html=once(html,'get sentryChange()','get pivotDecision(){return session.pivotDecision??null},get sentryChange()')
  html=once(html,"T('协同集火实验','Coordinated fire')","T('转向与增援实验','Change of front')")
  html=once(html,'name="mistvale-detach-model" content="'+base.hash+'"','name="mistvale-pivot-model" content="'+hash+'"')
  const at=html.indexOf('const startSentry=')
  assert.ok(at>0)
  const body=html.slice(html.lastIndexOf('<script>',at)+8,html.indexOf('</script>',at))
  assert.doesNotMatch(body,/spec\.detach|campaign\.detach|sentryPrefix|trainingRows|traceHash|afterStay/)
  new Script(body,{filename:file})
  return {html,hash}
}
export function exportTrial({verify=false}={}){
  const weights=parameters(),{html,hash}=render(weights)
  const receipt={revision,file,kernel:digest(kernel()),hash,html:digest(clean(html)),
    player:digest(weights.player),intent:digest(weights.intent),shared:digest(weights.shared)}
  const folder=join(home,digest(receipt))
  if(!verify)mkdirSync(folder,{recursive:true})
  store(folder,file,html,verify)
  store(folder,'portable.json',JSON.stringify(receipt,null,2)+'\n',verify)
  return {folder,receipt,weights}
}
if(import.meta.main){
  const {folder,receipt}=exportTrial({verify:process.argv.includes('--verify')})
  console.log(JSON.stringify({folder,receipt}))
}
