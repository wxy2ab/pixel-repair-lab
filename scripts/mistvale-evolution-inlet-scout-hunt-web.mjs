// Fixed public regrouping policy. The compiler never opens a match archive.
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
import {Script} from 'node:vm'

export const root=join(home,'../inlet-scout-hunt-web')
export const file='Mistvale-Scout-Hunt.html'
const read=name=>readFileSync(new URL(name,import.meta.url),'utf8')
const source=name=>read('./mistvale-evolution-'+name+'.mjs')
const revision=sha(read(import.meta.url)),eq=assert.deepEqual
function once(text,a,b){
  eq(text.split(a).length,2,'Missing or ambiguous marker '+a)
  return text.replace(a,()=>b)
}
function part(name,start,end){
  const text=source(name),i=text.indexOf(start),j=text.indexOf(end,i)
  assert.ok(i>=0&&j>i&&i===text.lastIndexOf(start)&&j===text.lastIndexOf(end),name)
  return text.slice(i,j).trimEnd()
}

const name='inlet-scout-hunt'
// Read the variant list from the original policy, without loading the
// flanking suite or the training harness. Only hunt22 enters the page.
const list=part(name,'export const options=','export function team(').replace(/^export /,'')
const selected=new Script(list+'\n;options[22]').runInNewContext({},{
  timeout:1000,contextCodeGeneration:{strings:false,wasm:false}})
export const spec=Object.freeze({...selected})
eq(spec,{name:'hunt22',lead:null,start:5,rank:0,role:'bow',horn:false})
function huntSource(){
  const text=source(name)
  const imports=part(name,'import {visible}', 'export const options=')
  const player=text.slice(text.indexOf('export function team('))
  // A null lead keeps V13.12 before launch, so no wing loader is required.
  assert.equal(spec.lead,null)
  return imports+'\n'+once(player,'spec.lead===null?base:wing(variants[spec.lead])(M,ctx,base,record)','base')
}

function tactics(){
  const fragments={
    'inlet-scout-hunt':huntSource(),
    'relief-public':part('relief-public','export function publicVolley(','export function publicAxis('),
    'harbor-clear':[
      "import {publicAPI} from './mistvale-evolution-relief-public.mjs'",
      "import {publicField} from './mistvale-evolution-detach-lanes.mjs'",
      part('harbor-clear','export function visible(','export function driver(')
    ].join('\n'),
    'tideline-hit-policy':[
      "import {barrage} from './mistvale-evolution-cairn-damage.mjs'",
      part('tideline-hit-policy','export function salvos(','function wave(')
    ].join('\n')
  }
  return {name:'public-tactics',setup(builder){
    builder.onLoad({filter:/mistvale-evolution-(inlet-scout-hunt|relief-public|harbor-clear|tideline-hit-policy)\.mjs$/},
      ({path})=>({contents:fragments[basename(path,'.mjs').slice('mistvale-evolution-'.length)]}))
  }}
}
export async function compile(){
  const host=once(installDelta.toString(),'||!live.ffaId','||!live.config')
  const mask=once(part('cairn-public','export function observer(','export function fight('),
    '{wrap:host.wrap,','{run:host.run,wrap:host.wrap,')
  const sight=once(part('inlet-sight','export function coverSight(','export function protectedView('),'return {wrap(start){','return {run:within,wrap(start){')
  // Reuse the local-game session, board replacement and view guards.
  let runtime=part('inlet-splice-web','function runtime(model)','export async function compile(')
  runtime=once(runtime,'player((_M,_ctx,fallback)=>fallback,model)(M,ctx,base,()=>{})',
    "hunt(model)(M,ctx,base,()=>{})")
  runtime=once(runtime,"version:'Splice student'","version:'Scout hunt'")
  runtime=once(runtime,'Invalid student order','Invalid hunt order')
  const contents=[
    "import {hunt} from './mistvale-evolution-inlet-scout-hunt.mjs'",
    "import {publicField} from './mistvale-evolution-detach-lanes.mjs'",
    host,mask,sight,installKnownForts.toString(),
    part('cairn-port-fort','export function localView(','function protect('),
    part('beacon-orders','export function checked(','export function match('),
    runtime,'globalThis.MistvaleScoutHunt=runtime(Object.freeze('+JSON.stringify(spec)+'))'
  ].join('\n').replace(/^export function /gm,'function ')
  const {outputFiles,metafile}=await build({
    stdin:{contents,resolveDir:fileURLToPath(new URL('.',import.meta.url))},
    platform:'browser',format:'iife',bundle:true,minify:true,metafile:true,write:false,
    target:'es2022',legalComments:'none',plugins:[tactics()]
  })
  const used=Object.entries(Object.values(metafile.outputs)[0].inputs)
    .filter(([name,m])=>name!=='<stdin>'&&m.bytesInOutput).map(([name])=>basename(name)).sort()
  eq(used,['cairn-damage','detach-lanes','harbor-clear','inlet-scout-hunt','outrider-wing',
    'relief-public','tideline-hit-policy'].map(k=>'mistvale-evolution-'+k+'.mjs'))
  const js=outputFiles[0].text
  assert.doesNotMatch(js,/<\/script|node:|\b(?:import|export|require|process|fetch|WebSocket|XMLHttpRequest|workerData|archive|trainingRows|checkpoint|winner|outAt|traceHash|replay|ordinal|offset|seed|rng)\b/i)
  const M={v1312Model:{version:'13.12'},v1312Turn(){}}
  sandbox(js,'MistvaleScoutHunt').install(M)
  eq(digest(M.v1313Model.weights.campaign),digest(spec))
  return js
}

export async function pack(verify=false){
  const js=await compile(),policy=sha(js)
  const {heroAdapter}=await import('./mistvale-evolution-march-ffa.mjs')
  const page=read('../release/Mistvale.html'),heroes=heroAdapter()
  const entry=[js,heroes,'globalThis.MistvaleScoutHunt.install(globalThis.MV)'].join('\n')
  let html=once(page,'<!-- mistvale-v13-auto-model -->','<script>\n'+entry+'\n</script>')
  html=once(html,"T('自训模型 ','Self-trained ')+autoVersion","T('重组突击研究版','Regrouping trial')")
  html=once(html,'</head>','  <meta name="mistvale-scout-hunt-policy" content="'+policy+'">\n</head>')
  assert.doesNotMatch(html,/<script[^>]+src=|globalThis\.Mistvale(?:Timing|Shoal|Splice)\./i)
  const manifest={revision,file,spec,selector:false,promotion:false,base:'V13.12',
    source:sha(source('inlet-scout-hunt')),template:sha(page),heroes:sha(heroes),policy,
    html:sha(html),jsBytes:Buffer.byteLength(js),pageBytes:Buffer.byteLength(html)}
  const key=digest(manifest),folder=join(root,key)
  if(!verify)mkdirSync(folder,{recursive:true})
  for(const [name,body] of Object.entries({[file]:html,'hunt.js':js,
    'manifest.json':JSON.stringify(manifest,null,2)+'\n'}))save(folder,name,body,verify)
  return {key,folder,manifest}
}
export function cli(){
  setPriority(0,constants.priority.PRIORITY_LOW)
  assert.ok(['--run','--verify'].includes(process.argv[2]))
  return process.argv[2]==='--verify'
}
if(import.meta.main)console.log((await pack(cli())).folder)
