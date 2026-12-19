// Standalone browser policy. Only public features, weights and the live
// pilot are embedded. No Node job scheduler, replay or board registry.
import assert from 'node:assert/strict'
import {existsSync,mkdirSync,readFileSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {Script} from 'node:vm'
import {parseArgs} from 'node:util'
import {root,version} from './mistvale-evolution-jobs.mjs'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {core} from './mistvale-evolution-campaign-trials.mjs'
import {build} from './mistvale-evolution-campaign-export.mjs'
import {heroAdapter} from './mistvale-evolution-march-ffa.mjs'
import {landings,place} from './mistvale-evolution-contact-field.mjs'
import {raw,sigmoid,probability} from './mistvale-evolution-vigil-intent-signal.mjs'
import {frozen} from './mistvale-evolution-pressure-fit.mjs'

const revision=version([import.meta.url,...['pressure','pressure-policy','pressure-fit','contact-field',
  'vigil-intent-signal','campaign-export','march-ffa'].map(k=>'mistvale-evolution-'+k+'.mjs')])
const clean=s=>s.replaceAll('\r\n','\n')
function once(s,key,x){
  const i=s.indexOf(key)
  assert.ok(i>=0&&i===s.lastIndexOf(key),'Unexpected slot '+key)
  return s.slice(0,i)+x+s.slice(i+key.length)
}
function body(name){
  const src=clean(readFileSync(new URL('./mistvale-evolution-'+name+'.mjs',import.meta.url),'utf8'))
  const inner=src.replace(/^import .+$/gm,'').replace(/^export function /gm,'function ')
  assert.doesNotMatch(inner,/\b(import|export|readFileSync|workerData|require)\b/)
  return inner
}
function primary(spec,choose){return choose}
export function render(shared,model){
  const kernel=['const pilot=(()=>{','const clamp=(v,a,b)=>Math.max(a,Math.min(b,v))',
    'const sigmoid='+sigmoid.toString(),...[raw,probability,landings,place].map(f=>f.toString()),
    body('pressure'),body('pressure-policy'),'return pilot','})()'].join('\n')
  const page=build({shared,gate:model},primary)
  const marker='const selectPolicy=(',p=page.indexOf(marker)
  const from=page.lastIndexOf('<script>',p)+8,to=page.indexOf('</script>',p)
  assert.ok(from>=8&&p>from&&p===page.lastIndexOf(marker)&&to>p)
  let script=once(page.slice(from,to),marker,kernel+'\n'+marker)
  script=once(script,'session.driver=adaptiveDriver(M,(v,p)=>previous(v,p,search),s,{memory,weights},session.decide)',
    ['session.fallback=v=>adaptiveDriver(M,(live,p)=>previous(live,p,search),v,{memory,weights},session.decide)',
      'session.start??=pilot(M,{fallback:v=>session.fallback(v)},spec.gate)',
      'session.driver=session.start(s)'].join('\n      '))
  assert.doesNotMatch(script,/<\/script|\b(?:workerData|traceHash|frozen|readPanel|simulator)\b/i)
  new Script(script,{filename:'mistvale-pressure.js'})
  const ui=once(page.slice(0,from)+script+page.slice(to),
    "T('战役实验','Campaign trial')","T('接敌换位实验','Contact positioning trial')")
  const hash=digest({shared,gate:model})
  const html=once(ui,'</head>','  <meta name="mistvale-pressure-model" content="'+hash+'">\n</head>')
  const adapter=heroAdapter(),i=html.lastIndexOf('<script>',html.indexOf(marker))
  assert.ok(i>0)
  const ffa=html.slice(0,i)+'<script>\n'+adapter+'\n</script>\n  '+html.slice(i)
  return {html,ffa,hash}
}
export function exportTrial({verify=false}={}){
  const {key,model}=frozen(),{shared}=core()
  assert.equal(digest(shared),'c2fc849fd947d4226c5d89ada5ccdccd9fd7429c9b1b042e12be539fb60ded6f')
  const {html,ffa,hash}=render(shared,model)
  const receipt={revision,key,hash,shared:digest(shared),model:digest(model),
    bytes:Buffer.byteLength(JSON.stringify(model)),html:digest(clean(html)),ffa:digest(clean(ffa))}
  const folder=join(root,'training/mistvale/evolution/pressure-browser',digest(receipt))
  const files=[['Mistvale-Pressure.html',html],['Mistvale-Pressure-FFA.html',ffa],
    ['pressure-portable.json',JSON.stringify(receipt,null,2)+'\n']]
  if(!verify)mkdirSync(folder,{recursive:true})
  for(const [name,data] of files){
    const file=join(folder,name)
    if(!verify&&!existsSync(file))writeFileSync(file,data,{encoding:'utf8',flag:'wx'})
    assert.equal(digest(clean(readFileSync(file,'utf8'))),digest(clean(data)))
  }
  return {folder,receipt}
}
if(import.meta.main)console.log(JSON.stringify(exportTrial(parseArgs({options:{verify:{type:'boolean'}}}).values)))
