// Offline experimental firing and guard controller. Only public intent
// parameters and the prospective "armed" rule are bundled.
import assert from 'node:assert/strict'
import {existsSync,mkdirSync,readFileSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {Script} from 'node:vm'
import {parseArgs} from 'node:util'
import {checked} from './mistvale-evolution-beacon-orders.mjs'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {root,version} from './mistvale-evolution-jobs.mjs'
import {core} from './mistvale-evolution-campaign-trials.mjs'
import {render as shell,kernel as old,reserve} from './mistvale-evolution-frontier-export.mjs'
import {kernel as staged,validate as intent} from './mistvale-evolution-maneuver-export.mjs'
import {frozen as stages} from './mistvale-evolution-maneuver-intent-fit.mjs'
import {heroAdapter} from './mistvale-evolution-march-ffa.mjs'
const clean=s=>s.replaceAll('\r\n','\n')
function replace(s,a,b){
  const i=s.indexOf(a)
  assert.ok(i>=0&&s.lastIndexOf(a)===i,'Unexpected adapter marker '+a.slice(0,38))
  return s.slice(0,i)+b+s.slice(i+a.length)
}
function moduleSource(name){
  const text=clean(readFileSync(new URL('./mistvale-evolution-sentry-'+name+'.mjs',import.meta.url),'utf8'))
  return text.replace(/^import .+$/gm,'').replace(/^export /gm,'').replace(/^ *\/\/.*$/gm,'')
}
export function kernel(){
  const base=staged(),end=base.indexOf('return (M,ctx,x)=>staged(M,ctx,x,"both")')
  assert.ok(end>0)
  // Nested scopes keep the existing terrain and intent helpers distinct
  // from the local exchange evaluator, just like the imported modules.
  const code=[replace(base.slice(0,end),'const startManeuver=','const startSentry='),
    'return (()=>{',clean(checked.toString()),moduleSource('policy'),
    'return (()=>{',moduleSource('strike'),
    'return (M,ctx,x,observe)=>checked(M,ctx,constrained(M,ctx,x.intent,x.rule,observe))',
    '})()','})()','})()'].join('\n')
  assert.doesNotMatch(code,/<\/script|\b(import|export|require|process|workerData|globalThis|document|fetch|traceHash|checkpoint|readFileSync|maneuverProbe)\b/i)
  return code
}
export function validate(model){
  assert.deepEqual(Object.keys(model).sort(),['intent','rule'])
  assert.equal(model.rule,'armed')
  intent(model.intent)
}
export function render(shared,model){
  validate(model)
  const hash=digest({shared,gate:true,sentry:model}),base=shell(shared)
  function page(s){
    // A test-only runner stops at the first shared command of each turn.
    // It can consume a partially visible layout without a second full map.
    s=replace(s,old(),kernel()+'\nM.sentryPrefix=(notify,observe)=>startSentry(M,{notify,fallback:()=>({next:()=>null})},M.v1313Model.weights.campaign.sentry,observe)')
    s=replace(s,'model.reserve=Object.freeze('+JSON.stringify(reserve)+')','model.sentry='+JSON.stringify(model))
    s=replace(s,'session.start??=reserveDriver(','session.start??=startSentry(')
    s=replace(s,'spec.reserve)','spec.sentry,e=>{session.vote=e})')
    s=replace(s,'get frontierChange(){return session.change}',
      'get sentryChange(){return session.change},get sentryVote(){return session.vote}')
    s=replace(s,'session.change=null','session.change=null\n      session.vote=null')
    s=replace(s,"T('预备队实验','Reserve trial')","T('输出与护卫实验','Fire and cover')")
    s=replace(s,'name="mistvale-frontier-model" content="'+base.hash+'"','name="mistvale-sentry-model" content="'+hash+'"')
    // A standalone page can also receive a relative FFA seat. Use the
    // same idempotent hero interpretation for both entry points. It only
    // changes the stats of hostile units explicitly marked as FFA.
    s=replace(s,'const startSentry=',';\n'+heroAdapter()+'\nconst startSentry=')
    const end=s.indexOf('</script>',s.indexOf('const startSentry='))
    const code=s.slice(s.lastIndexOf('<script>',end)+8,end)
    assert.doesNotMatch(code,/\b(reserveDriver|traceHash|workerData|checkpoint|outcomes|trainingRows|readIntentFit|maneuverProbe)\b/i)
    new Script(code,{filename:'mistvale-sentry.js'})
    return s
  }
  return {html:page(base.html),ffa:page(base.ffa),hash}
}
export const pages=['Mistvale-Sentry.html','Mistvale-Sentry-FFA.html']
export async function exportTrial({verify=false,key}={}){
  const {model:{x},seal}=stages(),{shared}=core()
  const model={intent:x,rule:'armed'}
  const candidate=digest([seal.key,model,kernel()])
  assert.match(candidate,/^[0-9a-f]{64}$/)
  if(key!==undefined)assert.equal(key,candidate)
  assert.equal(digest(model.intent),digest(stages().model.x))
  const revision=version([import.meta.url,...['sentry-strike','beacon-orders','sentry-policy',
    'maneuver-export','maneuver-intent-fit','maneuver-intent','maneuver-policy','maneuver-stage',
    'rendezvous-zones','rendezvous-sight','march-field','contact-field','pressure-hold',
    'frontier-export','campaign-export','march-ffa'].map(k=>'mistvale-evolution-'+k+'.mjs')])
  const {html,ffa,hash}=render(shared,model)
  const receipt={revision,candidate,hash,shared:digest(shared),model:digest(model),kernel:digest(kernel()),
    html:digest(clean(html)),ffa:digest(clean(ffa))}
  const folder=join(root,'training/mistvale/evolution/sentry-browser',digest(receipt))
  if(!verify)mkdirSync(folder,{recursive:true})
  for(const [name,body] of [[pages[0],html],[pages[1],ffa],['sentry-portable.json',JSON.stringify(receipt,null,2)+'\n']]){
    const file=join(folder,name)
    if(!verify&&!existsSync(file))writeFileSync(file,body,{encoding:'utf8',flag:'wx'})
    assert.equal(digest(clean(readFileSync(file,'utf8'))),digest(clean(body)))
  }
  return {folder,receipt,model}
}
if(import.meta.main){
  const {values}=parseArgs({options:{verify:{type:'boolean'},key:{type:'string'}}})
  const {folder,receipt}=await exportTrial(values)
  console.log(JSON.stringify({folder,receipt}))
}
