// Optional offline player. Only the live intent, attrition and adjustment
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
import {vector,project} from './mistvale-evolution-circuit-vector.mjs'
import {frozen as risk} from './mistvale-evolution-circuit-fit.mjs'
import {position,gain,alter,windowOf,features,allows,circuit} from './mistvale-evolution-circuit-policy.mjs'

const fields=new Set(['players','fog','eliminate','score','archer','line','baseHold','endHold',
  ...['risk','death','harm','immediate','later','total','dealt','taken','kill','loss',
    'cover','forward','close','physical'].flatMap(k=>[k,k+'Delta'])])
export function validate(model){
  assert.deepEqual(Object.keys(model).sort(),['accept','intent','minimum','risk'])
  assert.equal(model.minimum,1.6)
  intent(model.intent)
  const {risk,accept}=model
  assert.deepEqual(Object.keys(risk).sort(),['mean','n','trees'])
  assert.equal(risk.n,58)
  assert.ok(Array.isArray(risk.trees)&&risk.trees.length===48)
  function leaf(x){
    assert.ok(Array.isArray(x)&&x.length===3&&x.every(p=>Number.isFinite(p)&&p>=0&&p<=1))
  }
  function node(t,attrition){
    if(attrition&&Array.isArray(t)&&t.length===3)return leaf(t)
    if(!attrition&&Number.isFinite(t))return
    assert.ok(Array.isArray(t)&&t.length===4&&Number.isFinite(t[1]),'Invalid split')
    if(attrition)assert.ok(Number.isInteger(t[0])&&t[0]>=0&&t[0]<58)
    else assert.ok(fields.has(t[0]),'Unknown public selector field')
    node(t[2],attrition)
    node(t[3],attrition)
  }
  leaf(risk.mean)
  for(const tree of risk.trees)node(tree,true)
  if(typeof accept!=='boolean'){
    assert.deepEqual(Object.keys(accept).sort(),['cut','trees'])
    assert.ok(Number.isFinite(accept.cut)&&Array.isArray(accept.trees)&&accept.trees.length)
    for(const tree of accept.trees)node(tree,false)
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
  const source=[replace(base.slice(0,end),'const startManeuver=','const startCircuit='),
    ...[vector,project,position,gain,alter,windowOf,features,allows,circuit].map(f=>clean(f.toString())),
    'return circuit','})()'].join('\n')
  assert.doesNotMatch(source,/<\/script|\b(import|export|require|process|workerData|globalThis|document|fetch|traceHash|checkpoint|readFileSync|maneuverProbe)\b/i)
  return source
}
export function render(shared,model){
  validate(model)
  const hash=digest({shared,gate:true,circuit:model}),base=shell(shared)
  function page(s){
    s=replace(s,old(),kernel())
    s=replace(s,'model.reserve=Object.freeze('+JSON.stringify(reserve)+')','model.circuit='+JSON.stringify(model))
    s=replace(s,'session.start??=reserveDriver(','session.start??=startCircuit(')
    s=replace(s,'spec.reserve)','spec.circuit,e=>{session.vote=e})')
    s=replace(s,'get frontierChange(){return session.change}',
      'get circuitChange(){return session.change},get circuitVote(){return session.vote}')
    s=replace(s,'session.change=null','session.change=null\n      session.vote=null')
    s=replace(s,"T('预备队实验','Reserve trial')","T('交锋落点实验','Safer firing positions')")
    s=replace(s,'name="mistvale-frontier-model" content="'+base.hash+'"','name="mistvale-circuit-model" content="'+hash+'"')
    const end=s.indexOf('</script>',s.indexOf('const startCircuit='))
    const code=s.slice(s.lastIndexOf('<script>',end)+8,end)
    assert.doesNotMatch(code,/\b(reserveDriver|traceHash|workerData|checkpoint|outcomes|trainingRows|readIntentFit|maneuverProbe)\b/i)
    new Script(code,{filename:'mistvale-circuit.js'})
    return s
  }
  return {html:page(base.html),ffa:page(base.ffa),hash}
}
export const pages=['Mistvale-Circuit.html','Mistvale-Circuit-FFA.html']
export async function exportTrial({verify=false,key}={}){
  const {frozen}=await import('./mistvale-evolution-circuit-select.mjs')
  const {model,key:candidate}=frozen(),{shared}=core()
  assert.match(candidate,/^[0-9a-f]{64}$/)
  if(key!==undefined)assert.equal(key,candidate)
  assert.equal(digest(model.intent),digest(stages().model.x))
  assert.equal(digest(model.risk),digest(risk().model))
  const revision=version([import.meta.url,...['circuit-select','circuit-fit','circuit-policy','circuit-vector','maneuver-export',
    'maneuver-intent-fit','maneuver-intent','maneuver-policy','maneuver-stage','rendezvous-zones',
    'rendezvous-sight','march-field','contact-field','pressure-hold','frontier-export','campaign-export',
    'march-ffa'].map(k=>'mistvale-evolution-'+k+'.mjs')])
  const {html,ffa,hash}=render(shared,model)
  const receipt={revision,candidate,hash,shared:digest(shared),model:digest(model),kernel:digest(kernel()),
    html:digest(clean(html)),ffa:digest(clean(ffa))}
  const folder=join(root,'training/mistvale/evolution/circuit-browser',digest(receipt))
  if(!verify)mkdirSync(folder,{recursive:true})
  for(const [name,body] of [[pages[0],html],[pages[1],ffa],['circuit-portable.json',JSON.stringify(receipt,null,2)+'\n']]){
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
