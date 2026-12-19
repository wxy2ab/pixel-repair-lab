// A separate optional page, sharing only the already tested campaign shell
// and hero adapter. Replace the entire reserve kernel and its parameters.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync,mkdirSync,readFileSync,writeFileSync} from 'node:fs'
import {Script} from 'node:vm'
import {parseArgs} from 'node:util'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {root,version} from './mistvale-evolution-jobs.mjs'
import {core} from './mistvale-evolution-campaign-trials.mjs'
import {render as shell,kernel as old,reserve as previous} from './mistvale-evolution-frontier-export.mjs'
import {gap,value} from './mistvale-evolution-rendezvous-zones.mjs'
import {sighting} from './mistvale-evolution-rendezvous-sight.mjs'
import {travel} from './mistvale-evolution-march-field.mjs'
import {begin,landings,place} from './mistvale-evolution-contact-field.mjs'
import {reserve,accepts} from './mistvale-evolution-pressure-hold.mjs'
import {frozen} from './mistvale-evolution-maneuver-intent-fit.mjs'

export const candidate='1b7d10543e9adc75ce767fc7915275a89e34bffce6a6f3dbdf9e91e743f52c5e'
const revision=version([import.meta.url,...['maneuver-intent-fit','maneuver-intent','maneuver-policy',
  'maneuver-stage','rendezvous-zones','rendezvous-sight','march-field','contact-field','pressure-hold',
  'frontier-export','campaign-export','march-ffa'].map(k=>'mistvale-evolution-'+k+'.mjs')])
const clean=s=>s.replaceAll('\r\n','\n')
function change(s,a,b){
  const i=s.indexOf(a)
  assert.ok(i>=0&&i===s.lastIndexOf(a),'Ambiguous shell marker '+a.slice(0,32))
  return s.slice(0,i)+b+s.slice(i+a.length)
}
function policy(name,stop){
  const src=clean(readFileSync(new URL('./mistvale-evolution-maneuver-'+name+'.mjs',import.meta.url),'utf8'))
  const at=stop?src.indexOf(stop):src.length
  assert.ok(at>0)
  return src.slice(0,at).replace(/^ *\/\/.*$/gm,'').replace(/^import .+$/gm,'').replace(/^export /gm,'').trim()
}
export function kernel(){
  const code=['const startManeuver=(()=>{',
    ...[gap,value,sighting,travel,begin,landings,place,reserve,accepts].map(f=>clean(f.toString())),
    policy('intent'),policy('policy','export function maneuver('),policy('stage'),
    'return (M,ctx,x)=>staged(M,ctx,x,"both")','})()',
    // Test the public custom prefix alone without invoking a fallback on
    // an intentionally incomplete fog layout. Never used by the player.
    'M.maneuverProbe=notify=>startManeuver(M,{notify,fallback:()=>({next:()=>null})},M.v1313Model.weights.campaign.maneuver)'
  ].join('\n')
  assert.doesNotMatch(code,/<\/script|\b(import|export|require|process|workerData|globalThis|document|fetch|traceHash|checkpoint|readFileSync)\b/i)
  return code
}
export function validate(x){
  function node(t){
    assert.ok(Array.isArray(t))
    if(t.length===3){assert.ok(t.every(p=>Number.isFinite(p)&&p>=0&&p<=1));return}
    assert.equal(t.length,4)
    assert.ok(Number.isInteger(t[0])&&t[0]>=0&&t[0]<43&&Number.isFinite(t[1]))
    node(t[2]);node(t[3])
  }
  assert.equal(x.length,3)
  for(const f of x){
    assert.deepEqual(Object.keys(f).sort(),['mean','n','trees'])
    assert.equal(f.n,43)
    assert.equal(f.trees.length,24)
    assert.equal(f.mean.length,3)
    node(f.mean)
    f.trees.forEach(node)
  }
  return x
}
export function render(shared,x){
  validate(x)
  const hash=digest({shared,gate:true,maneuver:x})
  const base=shell(shared)
  function page(s){
    s=change(s,old(),kernel())
    s=change(s,'model.reserve=Object.freeze('+JSON.stringify(previous)+')','model.maneuver='+JSON.stringify(x))
    s=change(s,'session.start??=reserveDriver(','session.start??=startManeuver(')
    s=change(s,'spec.reserve)','spec.maneuver)')
    s=change(s,'get frontierChange()','get maneuverChange()')
    s=change(s,"T('预备队实验','Reserve trial')","T('布阵与接敌实验','Formation and contact trial')")
    s=change(s,'name="mistvale-frontier-model" content="'+base.hash+'"','name="mistvale-maneuver-model" content="'+hash+'"')
    const end=s.indexOf('</script>',s.indexOf('const startManeuver='))
    const code=s.slice(s.lastIndexOf('<script>',end)+8,end)
    assert.doesNotMatch(code,/\b(reserveDriver|traceHash|workerData|readFileSync|checkpoint|outcomes|trainingRows|readIntentFit)\b/i)
    new Script(code,{filename:'mistvale-maneuver.js'})
    return s
  }
  return {html:page(base.html),ffa:page(base.ffa),hash}
}
export const pages=['Mistvale-Maneuver.html','Mistvale-Maneuver-FFA.html']
export function exportTrial({verify=false}={}){
  const {model,seal}=frozen(),{shared}=core()
  assert.equal(seal.key,candidate)
  const {html,ffa,hash}=render(shared,model.x)
  const receipt={revision,candidate,hash,shared:digest(shared),forest:digest(model.x),kernel:digest(kernel()),
    html:digest(clean(html)),ffa:digest(clean(ffa))}
  const folder=join(root,'training/mistvale/evolution/maneuver-browser',digest(receipt))
  if(!verify)mkdirSync(folder,{recursive:true})
  for(const [name,body] of [[pages[0],html],[pages[1],ffa],['maneuver-portable.json',JSON.stringify(receipt,null,2)+'\n']]){
    const file=join(folder,name)
    if(!verify&&!existsSync(file))writeFileSync(file,body,{encoding:'utf8',flag:'wx'})
    assert.equal(digest(clean(readFileSync(file,'utf8'))),digest(clean(body)))
  }
  return {folder,receipt}
}
if(import.meta.main)console.log(JSON.stringify(exportTrial(parseArgs({options:{verify:{type:'boolean'}}}).values)))
