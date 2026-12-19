// Optional offline player. Only the live intent forest, adoption and alert
// votes are embedded. No training records, match archives or observations.
import assert from 'node:assert/strict'
import {existsSync,mkdirSync,readFileSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {parseArgs} from 'node:util'
import {Script} from 'node:vm'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {root,version} from './mistvale-evolution-jobs.mjs'
import {core} from './mistvale-evolution-campaign-trials.mjs'
import {render as shell,kernel as old,reserve} from './mistvale-evolution-frontier-export.mjs'
import {kernel as staged,validate as intent} from './mistvale-evolution-maneuver-export.mjs'
import {frozen as stages} from './mistvale-evolution-maneuver-intent-fit.mjs'
import {measure} from './mistvale-evolution-race-view.mjs'
import {describe,consult,situation,screenAfter,council} from './mistvale-evolution-council-policy.mjs'

const fields=new Set(('players multi city eliminate fog strict contact pressure ambiguity split '+
  'visible seenSides seenThreat elsewhere lead strength mass health army retreat lines reach heal heroes '+
  'lonely shield cooperation maneuver support chiefSafe chiefDanger chiefLife threat damage unanswered '+
  'capital production training growth refill powerup cover ground spread choke screen reserve lure '+
  'actorHealth priority movement deltaSupport depth advance').split(' '))
export function validate(model){
  assert.deepEqual(Object.keys(model).sort(),['adopt','alert','intent'])
  intent(model.intent)
  const node=t=>{
    if(Number.isFinite(t))return
    assert.ok(Array.isArray(t)&&t.length===4&&fields.has(t[0])&&Number.isFinite(t[1]),
      'Invalid public selector node')
    node(t[2]);node(t[3])
  }
  for(const rule of [model.adopt,model.alert]){
    if(typeof rule==='boolean')continue
    assert.deepEqual(Object.keys(rule).sort(),['cut','trees'])
    assert.ok(Number.isFinite(rule.cut)&&Array.isArray(rule.trees)&&rule.trees.length)
    for(const tree of rule.trees)node(tree)
  }
  return model
}
const clean=s=>s.replaceAll('\r\n','\n')
function replace(s,a,b){
  const i=s.indexOf(a)
  assert.ok(i>=0&&s.lastIndexOf(a)===i,'Unexpected adapter marker '+a.slice(0,38))
  return s.slice(0,i)+b+s.slice(i+a.length)
}
export function kernel(){
  const base=staged(),end=base.indexOf('return (M,ctx,x)=>staged(M,ctx,x,"both")')
  assert.ok(end>0)
  const source=[replace(base.slice(0,end),'const startManeuver=','const startCouncil='),
    ...[measure,describe,consult,situation,screenAfter,council].map(f=>clean(f.toString())),
    'return council','})()'].join('\n')
  assert.doesNotMatch(source,/<\/script|\b(import|export|require|process|workerData|globalThis|document|fetch|traceHash|checkpoint|readFileSync|maneuverProbe)\b/i)
  return source
}
export function render(shared,model){
  validate(model)
  const hash=digest({shared,gate:true,council:model}),base=shell(shared)
  function page(s){
    s=replace(s,old(),kernel())
    s=replace(s,'model.reserve=Object.freeze('+JSON.stringify(reserve)+')','model.council='+JSON.stringify(model))
    s=replace(s,'session.start??=reserveDriver(','session.start??=startCouncil(')
    s=replace(s,'spec.reserve)','spec.council,e=>{session.vote=e})')
    s=replace(s,'get frontierChange(){return session.change}',
      'get councilChange(){return session.change},get councilVote(){return session.vote}')
    s=replace(s,'session.change=null','session.change=null\n      session.vote=null')
    s=replace(s,"T('预备队实验','Reserve trial')","T('布阵与临敌应变实验','Formation and response trial')")
    s=replace(s,'name="mistvale-frontier-model" content="'+base.hash+'"','name="mistvale-council-model" content="'+hash+'"')
    const end=s.indexOf('</script>',s.indexOf('const startCouncil='))
    const code=s.slice(s.lastIndexOf('<script>',end)+8,end)
    assert.doesNotMatch(code,/\b(reserveDriver|traceHash|workerData|checkpoint|outcomes|trainingRows|readIntentFit|maneuverProbe)\b/i)
    new Script(code,{filename:'mistvale-council.js'})
    return s
  }
  return {html:page(base.html),ffa:page(base.ffa),hash}
}
export const pages=['Mistvale-Council.html','Mistvale-Council-FFA.html']
export async function exportTrial({verify=false,key}={}){
  const {frozen}=await import('./mistvale-evolution-council-fit.mjs')
  const {model,key:candidate}=frozen(),{shared}=core()
  assert.match(candidate,/^[0-9a-f]{64}$/)
  if(key!==undefined)assert.equal(key,candidate)
  assert.equal(digest(model.intent),digest(stages().model.x))
  const revision=version([import.meta.url,...['council-fit','council-policy','race-view','maneuver-export',
    'maneuver-intent-fit','maneuver-intent','maneuver-policy','maneuver-stage','rendezvous-zones',
    'rendezvous-sight','march-field','contact-field','pressure-hold','frontier-export','campaign-export',
    'march-ffa'].map(k=>'mistvale-evolution-'+k+'.mjs')])
  const {html,ffa,hash}=render(shared,model)
  const receipt={revision,candidate,hash,shared:digest(shared),model:digest(model),kernel:digest(kernel()),
    html:digest(clean(html)),ffa:digest(clean(ffa))}
  const folder=join(root,'training/mistvale/evolution/council-browser',digest(receipt))
  if(!verify)mkdirSync(folder,{recursive:true})
  for(const [name,body] of [[pages[0],html],[pages[1],ffa],['council-portable.json',JSON.stringify(receipt,null,2)+'\n']]){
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
