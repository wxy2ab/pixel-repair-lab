// Standalone end-of-turn safety controller. Publish only public policy
// functions, frozen danger weights and the incumbent campaign selector.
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
import {frozen} from './mistvale-evolution-sentinel-fit.mjs'

export const candidate='210902533d2d403c3d2b0394031a2df82e8534c59bc89a579528234efa3d8ea6'
const revision=version([import.meta.url,...['pressure','sentinel-policy','sentinel-observe','sentinel-fit',
  'contact-field','vigil-intent-signal','campaign-export','march-ffa'].map(k=>'mistvale-evolution-'+k+'.mjs')])
const clean=s=>s.replaceAll('\r\n','\n')
function replace(s,mark,value){
  const i=s.indexOf(mark)
  assert.ok(i>=0&&i===s.lastIndexOf(mark),'Expected one marker '+mark)
  return s.slice(0,i)+value+s.slice(i+mark.length)
}
function portable(name){
  const path=new URL('./mistvale-evolution-'+name+'.mjs',import.meta.url)
  const src=clean(readFileSync(path,'utf8')).replace(/^import .+$/gm,'').replace(/^export function /gm,'function ')
  assert.doesNotMatch(src,/\b(import|export|readFileSync|workerData|require|process|globalThis|document|fetch)\b/)
  return src.trim()
}
export function kernel(){
  return ['const {sentinel,proposal}=(()=>{','const clamp=(x,a,b)=>Math.max(a,Math.min(b,x))',
    'const sigmoid='+sigmoid.toString(),...[raw,probability,landings,place].map(f=>f.toString()),
    ...['pressure','sentinel-observe','sentinel-policy'].map(portable),'return {sentinel,proposal}','})()',
    'M.sentinelProposal=v=>proposal(M,M.v4Visible(v),M.v1313Model.weights.campaign.gate)'].join('\n')
}
function primary(spec,choose){return choose}
export function render(shared,model){
  assert.deepEqual(Object.keys(model).sort(),['danger','minimum'])
  assert.deepEqual(Object.keys(model.danger).sort(),['base','calibration','cut','trees'])
  const page=build({shared,gate:model},primary)
  const anchor='const selectPolicy=(',at=page.indexOf(anchor)
  const start=page.lastIndexOf('<script>',at)+8,end=page.indexOf('</script>',at)
  assert.ok(start>=8&&at>start&&page.lastIndexOf(anchor)===at&&end>at)
  let code=replace(page.slice(start,end),anchor,kernel()+'\n'+anchor)
  code=replace(code,'session.driver=adaptiveDriver(M,(v,p)=>previous(v,p,search),s,{memory,weights},session.decide)',
    ['session.fallback=v=>adaptiveDriver(M,(live,p)=>previous(live,p,search),v,{memory,weights},session.decide)',
      'session.start??=sentinel(M,{fallback:v=>session.fallback(v)},spec.gate)',
      'session.driver=session.start(s)'].join('\n      '))
  assert.doesNotMatch(code,/<\/script|\b(?:timing|workerData|traceHash|frozen|readPanel|simulator|trained|require|process)\b/i)
  new Script(code,{filename:'mistvale-sentinel.js'})
  const ui=replace(page.slice(0,start)+code+page.slice(end),
    "T('战役实验','Campaign trial')","T('领主避险实验','Sentinel trial')")
  const hash=digest({shared,gate:model})
  const html=replace(ui,'</head>','  <meta name="mistvale-sentinel-model" content="'+hash+'">\n</head>')
  const script=html.lastIndexOf('<script>',html.indexOf(anchor))
  assert.ok(script>0)
  const ffa=html.slice(0,script)+'<script>\n'+heroAdapter()+'\n</script>\n  '+html.slice(script)
  return {html,ffa,hash}
}
export const pages=['Mistvale-Sentinel.html','Mistvale-Sentinel-FFA.html']
export function exportTrial({verify=false}={}){
  const {key,model}=frozen(),{shared}=core()
  assert.equal(key,candidate)
  assert.equal(digest(shared),'c2fc849fd947d4226c5d89ada5ccdccd9fd7429c9b1b042e12be539fb60ded6f')
  const {html,ffa,hash}=render(shared,model)
  const receipt={revision,key,hash,shared:digest(shared),model:digest(model),bytes:Buffer.byteLength(JSON.stringify(model)),
    html:digest(clean(html)),ffa:digest(clean(ffa))}
  const folder=join(root,'training/mistvale/evolution/sentinel-browser',digest(receipt))
  const entries=[[pages[0],html],[pages[1],ffa],['sentinel-portable.json',JSON.stringify(receipt,null,2)+'\n']]
  if(!verify)mkdirSync(folder,{recursive:true})
  for(const [name,source]of entries){
    const file=join(folder,name)
    if(!verify&&!existsSync(file))writeFileSync(file,source,{encoding:'utf8',flag:'wx'})
    assert.equal(digest(clean(readFileSync(file,'utf8'))),digest(clean(source)))
  }
  return {folder,receipt}
}
if(import.meta.main)console.log(JSON.stringify(exportTrial(parseArgs({options:{verify:{type:'boolean'}}}).values)))
