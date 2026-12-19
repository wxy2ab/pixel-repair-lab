// Portable V13.12 with a 12-way trained round-four decision. The compiler
// accepts live weights only. The trainer and parity fixture stay in Node.
import assert from 'node:assert/strict'
import {mkdirSync,readFileSync} from 'node:fs'
import {setPriority,constants} from 'node:os'
import {basename,join} from 'node:path'
import {fileURLToPath} from 'node:url'
import {build} from 'esbuild'
import {home,digest} from './mistvale-evolution-inlet-purse-data.mjs'
import {sha,save} from './mistvale-evolution-inlet-harbor-pair-web.mjs'
import {sandbox} from './mistvale-evolution-inlet-watchtower-web.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {installDelta} from './mistvale-evolution-delta-parity.mjs'

export const root=join(home,'../inlet-refuge-selector-web')
export const file='Mistvale-Refuge-Selector.html'
export const names=Object.freeze(['pair','marksman','repeat','keep','travel','escort','v0','v1','v2','v3','v4','v5'])
const read=name=>readFileSync(new URL(name,import.meta.url),'utf8')
const source=name=>read('./mistvale-evolution-'+name+'.mjs')
const revision=sha(read(import.meta.url)),eq=assert.deepEqual
function once(text,a,b){
  eq(text.split(a).length,2,'Unexpected marker '+a)
  return text.replace(a,()=>b)
}
function part(name,start,end){
  const text=source(name),i=text.indexOf(start),j=text.indexOf(end,i)
  assert.ok(i>=0&&j>i&&i===text.lastIndexOf(start)&&j===text.lastIndexOf(end),name)
  return text.slice(i,j).trimEnd()
}

export function project(model){
  eq(Object.keys(model).sort(),names.slice().sort())
  return Object.fromEntries(names.map(k=>{
    eq(Object.keys(model[k]),['live'])
    const {live}=model[k]
    assert.ok(Array.isArray(live)&&live.length===31&&[...live].every(Number.isFinite))
    return [k,{live:[...live]}]
  }))
}
// Keep the original dispatch code identical in Chromium and in the fresh
// native match. The controller is private in the training script.
export function dispatchSource(){
  const name='inlet-refuge-retry'
  return [
    part(name,'import {styles,offense,vector}','import {select,queue,learn,extra,summary}'),
    "import {select,extra} from './mistvale-evolution-inlet-refuge-retry-learn.mjs'",
    'export '+part(name,'function controller(model)','function play(M,mask,dir,')
  ].join('\n')
}
function portable(){
  const learn='inlet-refuge-retry-learn'
  // Exclude mixed modules' training orchestration, queue and labels.
  const snippets={
    'relief-public':part('relief-public','export function publicVolley(','export function publicAxis('),
    'harbor-clear':[
      "import {publicAPI} from './mistvale-evolution-relief-public.mjs'",
      "import {publicField} from './mistvale-evolution-detach-lanes.mjs'",
      part('harbor-clear','export function visible(','export function driver(')
    ].join('\n'),
    'tideline-hit-policy':[
      "import {barrage} from './mistvale-evolution-cairn-damage.mjs'",
      part('tideline-hit-policy','export function salvos(','function wave(')
    ].join('\n'),
    'inlet-refuge-retry':dispatchSource(),
    [learn]:[
      part(learn,'import {styles,score}','import {ridge}'),
      part(learn,'export const extra=','export function learn('),
      part(learn,'export function select(','export function queue(')
    ].join('\n')
  }
  const allowed=[...Object.keys(snippets),'cairn-damage','contact-field','detach-lanes','inlet-refuge-all-live',
    'inlet-refuge-counter','inlet-refuge-policy','inlet-refuge-vanguard','outrider-wing','relief-mask']
  return {name:'public-selector',setup(builder){
    builder.onLoad({filter:/\.mjs$/},({path})=>{
      const key=basename(path,'.mjs').slice('mistvale-evolution-'.length)
      assert.ok(allowed.includes(key)&&path===fileURLToPath(new URL('./mistvale-evolution-'+key+'.mjs',import.meta.url)),path)
      return {contents:snippets[key]??source(key)}
    })
  }}
}

export async function compile(input){
  const model=project(input)
  const host=once(installDelta.toString(),'||!live.ffaId','||!live.config')
  const mask=once(part('cairn-public','export function observer(','export function fight('),
    '{wrap:host.wrap,','{run:host.run,wrap:host.wrap,')
  const sight=once(part('inlet-sight','export function coverSight(','export function protectedView('),
    'return {wrap(start){','return {run:within,wrap(start){')
  let runtime=part('inlet-splice-web','function runtime(model)','export async function compile(')
  runtime=once(runtime,'player((_M,_ctx,fallback)=>fallback,model)(M,ctx,base,()=>{})',
    'controller(model)(M,ctx,base,()=>{})')
  runtime=once(runtime,"version:'Splice student'","version:'Refuge selector'")
  runtime=once(runtime,'Invalid student order','Invalid selector order')
  runtime=once(runtime,'install,opponent:M=>driver(M)','install,opponent:M=>driver(M),decide:v=>select(model,v)')
  const contents=[
    "import {controller} from './mistvale-evolution-inlet-refuge-retry.mjs'",
    "import {select} from './mistvale-evolution-inlet-refuge-retry-learn.mjs'",
    "import {publicField} from './mistvale-evolution-detach-lanes.mjs'",
    host,mask,sight,installKnownForts.toString(),
    part('cairn-port-fort','export function localView(','function protect('),
    part('beacon-orders','export function checked(','export function match('),
    runtime,'const weights='+JSON.stringify(model),
    'for(const head of Object.values(weights)){Object.freeze(head.live);Object.freeze(head)}',
    'globalThis.MistvaleRefugeSelector=runtime(Object.freeze(weights))'
  ].join('\n').replace(/^export function /gm,'function ')
  const {outputFiles}=await build({
    stdin:{contents,resolveDir:fileURLToPath(new URL('.',import.meta.url))},
    platform:'browser',format:'iife',bundle:true,minify:true,write:false,logLimit:2,
    target:'es2022',legalComments:'none',plugins:[portable()]
  })
  const js=outputFiles[0].text
  assert.doesNotMatch(js,/<\/script|node:|\b(?:import|export|require|process|fetch|WebSocket|XMLHttpRequest|workerData|archive|queue|ridge|learn|checkpoint|winner|outAt|traceHash|replay|ordinal|offset|seed|rng|ticket|search)\b/i)
  const M={v1312Model:{version:'13.12'},v1312Turn(){}}
  sandbox(js,'MistvaleRefugeSelector').install(M)
  eq(digest(M.v1313Model.weights.campaign),digest(model))
  return js
}

export async function pack(verify=false,last=52){
  const {fit}=await import('./mistvale-evolution-inlet-refuge-selector-web-fit.mjs')
  const {model,receipt}=fit(last),js=await compile(model)
  const {heroAdapter}=await import('./mistvale-evolution-march-ffa.mjs')
  const page=read('../release/Mistvale.html'),heroes=heroAdapter()
  const entry=[js,heroes,'globalThis.MistvaleRefugeSelector.install(globalThis.MV)'].join('\n')
  let html=once(page,'<!-- mistvale-v13-auto-model -->','<script>\n'+entry+'\n</script>')
  html=once(html,"T('自训模型 ','Self-trained ')+autoVersion","T('十二策自训研究版','Trained strategy selector')")
  html=once(html,'</head>','  <meta name="mistvale-refuge-selector" content="'+receipt.weights+'">\n</head>')
  assert.doesNotMatch(html,/<script[^>]+src=|globalThis\.Mistvale(?:Timing|Shoal|Splice|Refuge)\./i)
  const manifest={revision,trainer:sha(source('inlet-refuge-selector-web-fit')),file,source:digest(receipt),
    split:'search',promotion:false,base:'V13.12',arms:names.length,width:31,template:sha(page),heroes:sha(heroes),
    weights:receipt.weights,policy:sha(js),html:sha(html),modelBytes:Buffer.byteLength(JSON.stringify(model)),
    jsBytes:Buffer.byteLength(js),pageBytes:Buffer.byteLength(html)}
  const key=digest(manifest),folder=join(root,key)
  if(!verify)mkdirSync(folder,{recursive:true})
  for(const [name,body] of Object.entries({[file]:html,'selector.js':js,'weights.json':JSON.stringify(model)+'\n',
    'manifest.json':JSON.stringify(manifest,null,2)+'\n','receipt.json':JSON.stringify(receipt,null,2)+'\n'}))
    save(folder,name,body,verify)
  return {key,folder,manifest,receipt,model}
}
export function cli(){
  setPriority(0,constants.priority.PRIORITY_LOW)
  assert.ok(['--run','--verify'].includes(process.argv[2]))
  return process.argv[2]==='--verify'
}
if(import.meta.main)console.log((await pack(cli(),Number(process.argv[3]??52))).folder)
