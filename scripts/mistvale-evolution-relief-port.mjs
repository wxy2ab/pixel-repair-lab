// Standalone experiments only. The two original muster presets retain
// the original spending behaviour for reproduction. Relief adds budget().
import assert from 'node:assert/strict'
import {readFileSync,existsSync,mkdirSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {parseArgs} from 'node:util'
import {Script} from 'node:vm'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {root,version} from './mistvale-evolution-jobs.mjs'
import {core} from './mistvale-evolution-campaign-trials.mjs'
import {kernel as staged,validate as checkIntent,candidate} from './mistvale-evolution-maneuver-export.mjs'
import {frozen} from './mistvale-evolution-maneuver-intent-fit.mjs'
import {render as shell,kernel as previous} from './mistvale-evolution-sentry-export.mjs'
import {checked} from './mistvale-evolution-beacon-orders.mjs'
import {masked} from './mistvale-evolution-relief-mask.mjs'
import {warning} from './mistvale-evolution-relief-watch.mjs'

const clean=s=>s.replaceAll('\r\n','\n')
export const presets=Object.freeze({
  relief:{file:'Mistvale-Relief.html',title:'集结与补给实验',label:'Supply and rally',mode:{intent:true},budget:true},
  muster:{file:'Mistvale-Muster.html',title:'原集结复盘',label:'Muster replay',mode:{intent:true},budget:false},
  fixed:{file:'Mistvale-Muster-Fixed.html',title:'固定集结复盘',label:'Fixed muster replay',mode:{time:6,gate:13},budget:false}
})
const revision=version([import.meta.url,...['relief-budget','relief-muster','relief-watch','relief-mask',
  'outrider-column','outrider-wing','beacon-orders','maneuver-export','maneuver-intent-fit',
  'sentry-export','frontier-export','campaign-export','march-ffa'].map(k=>'mistvale-evolution-'+k+'.mjs')])
function change(s,a,b){
  const i=s.indexOf(a)
  assert.ok(i>=0&&s.lastIndexOf(a)===i,'Expected one adapter marker '+a.slice(0,36))
  return s.slice(0,i)+b+s.slice(i+a.length)
}
function code(name,end){
  const body=clean(readFileSync(new URL('./mistvale-evolution-'+name+'.mjs',import.meta.url),'utf8'))
  const n=end?body.indexOf(end):body.length
  assert.ok(n>0)
  return body.slice(0,n).replace(/^import .+$/gm,'').replace(/^export /gm,'').replace(/^ *\/\/.*$/gm,'').trim()
}
export function kernel(){
  const base=staged(),n=base.indexOf('return (M,ctx,x)=>staged(M,ctx,x,"both")')
  assert.ok(n>0)
  const source=[change(base.slice(0,n),'const startManeuver=','const startSentry='),
    'return (()=>{',...[checked,masked,warning].map(f=>clean(f.toString())),
    code('outrider-wing','export function wing('),code('outrider-column'),
    code('relief-muster'),code('relief-budget'),
    'return (M,ctx,x)=>checked(M,ctx,(x.budget?budget:muster)(M,ctx,x.intent,x.mode,[]))',
    '})()','})()'].join('\n')
  assert.doesNotMatch(source,/<\/script|\b(import|export|require|process|workerData|globalThis|document|fetch|traceHash|checkpoint|readFileSync|maneuverProbe|constrained|simulate|outcomes)\b/i)
  return source
}
export function validate(id,model){
  assert.ok(Object.hasOwn(presets,id))
  assert.deepEqual(Object.keys(model).sort(),['budget','intent','mode'])
  checkIntent(model.intent)
  assert.deepEqual(model.mode,presets[id].mode)
  assert.equal(model.budget,presets[id].budget)
}
export function render(shared,intent){
  const prior={intent,rule:'armed'},base=shell(shared,prior),bundle=kernel()
  const pages={}
  for(const [id,{mode,budget,file,title,label}] of Object.entries(presets)){
    const model={intent,mode,budget}
    validate(id,model)
    const hash=digest({shared,gate:true,relief:model})
    let s=change(base.html,previous(),bundle)
    s=change(s,'model.sentry='+JSON.stringify(prior),'model.relief='+JSON.stringify(model))
    s=change(s,'spec.sentry,e=>','spec.relief,e=>')
    s=change(s,'weights.campaign.sentry,observe','weights.campaign.relief,observe')
    s=change(s,"T('输出与护卫实验','Fire and cover')","T('"+title+"','"+label+"')")
    s=change(s,'name="mistvale-sentry-model" content="'+base.hash+'"','name="mistvale-relief-model" content="'+hash+'"')
    const at=s.indexOf('const startSentry=')
    assert.ok(at>0)
    const script=s.slice(s.lastIndexOf('<script>',at)+8,s.indexOf('</script>',at))
    assert.doesNotMatch(script,/spec\.sentry|campaign\.sentry|\b(constrained|traceHash|workerData|checkpoint|trainingRows|readIntentFit|simulate|outcomes)\b/i)
    new Script(script,{filename:file})
    pages[id]={html:s,model,hash,file}
  }
  return pages
}
export function store(folder,file,body,verify){
  const path=join(folder,file)
  if(!verify&&!existsSync(path))writeFileSync(path,body,{encoding:'utf8',flag:'wx'})
  assert.equal(digest(clean(readFileSync(path,'utf8'))),digest(clean(body)),file)
}
export function exportTrial({verify=false}={}){
  const {model:{x},seal}=frozen(),{shared}=core()
  assert.equal(seal.key,candidate)
  const pages=render(shared,x),assets={}
  for(const [id,{file,html,hash,model}] of Object.entries(pages))
    assets[id]={file,hash,html:digest(clean(html)),mode:model.mode,budget:model.budget}
  const receipt={revision,intent:candidate,shared:digest(shared),kernel:digest(kernel()),assets}
  const folder=join(root,'training/mistvale/evolution/relief-browser',digest(receipt))
  if(!verify)mkdirSync(folder,{recursive:true})
  for(const {file,html} of Object.values(pages))store(folder,file,html,verify)
  store(folder,'relief-portable.json',JSON.stringify(receipt,null,2)+'\n',verify)
  return {folder,receipt,intent:x}
}
if(import.meta.main){
  const {folder,receipt}=exportTrial(parseArgs({options:{verify:{type:'boolean'}}}).values)
  console.log({folder,receipt})
}
