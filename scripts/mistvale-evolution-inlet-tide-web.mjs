// Use the signed offline page as an engine/UI carrier only. Its Grid
// executable and all its parameters are removed in their entirety.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFileSync,mkdirSync} from 'node:fs'
import {basename,dirname,join} from 'node:path'
import {fileURLToPath} from 'node:url'
import {Script} from 'node:vm'
import {build} from 'esbuild'
import {home as inlet,get,digest} from './mistvale-evolution-inlet-purse-data.mjs'
import {pinned,save,cli} from './mistvale-evolution-inlet-purse-web.mjs'
import {root,loadModel} from './mistvale-evolution-inlet-tide-weights.mjs'
import {installDelta} from './mistvale-evolution-delta-parity.mjs'
import {observer} from './mistvale-evolution-cairn-public.mjs'
import {coverSight} from './mistvale-evolution-inlet-sight.mjs'
import {publicField} from './mistvale-evolution-detach-lanes.mjs'
import {localView} from './mistvale-evolution-cairn-port-fort.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {checked} from './mistvale-evolution-beacon-orders.mjs'

export const home=join(inlet,'../inlet-tide-web')
export const file='Mistvale-Tide-Trial.html'
export const modelHash='dead31ce55d849b23b27491e1211d30d0f134d758465ea09f467cc43fd27332b'
const base=join(inlet,'../inlet-grid-web',pinned)
const eq=assert.deepEqual
const sha=body=>createHash('sha256').update(body).digest('hex')
const normalize=s=>s.replaceAll('\r\n','\n')
const src=k=>normalize(readFileSync(new URL('./mistvale-evolution-inlet-'+k+'.mjs',import.meta.url),'utf8'))
const revision=digest(['tide-web','tide-weights','purse-web','purse-data','grid-web'].map(k=>sha(src(k))))
export function validate(model){
  const vector=(x,n)=>Array.isArray(x)&&x.length===n&&Array.from(x).every(Number.isFinite)
  eq(Object.keys(model).sort(),['aim','kind','w'])
  eq(model.kind,'teams')
  assert.ok(vector(model.aim,48)&&Array.isArray(model.w)&&model.w.length===5&&Array.from(model.w).every(t=>vector(t,88)))
  eq(digest(model),modelHash)
}
function once(s,a,b){
  eq(s.split(a).length,2,'Ambiguous offline component '+a.slice(0,40))
  return s.replace(a,()=>b)
}
function protect(M,onBlock,begin){
  function run(live,call){
    const v=live.ffaId?live:localView(M,live)
    const mask=observer(M),sight=coverSight(M,mask,onBlock)
    try{return mask.run(live,()=>sight.run(v,()=>call(v)))}
    finally{sight.close()}
  }
  return live=>{
    const turn=run(live,begin)
    return {next(v=live){return run(v,s=>turn.next(s))}}
  }
}
function tideDriver(M,notify=()=>{},record=()=>{},onBlock){
  const {select,ctx}=start(M,notify,record,weights)
  let turn
  const begin=protect(M,onBlock,v=>{
    turn??=checked(M,ctx,select(v),()=>{throw Error('Unexpected order repair')})
    return turn(v)
  })
  return Object.assign(begin,{choice:()=>null})
}
// Keep the asynchronous browser API, per-seat memory carry, chapter
// reset and stale-turn checks of the audited page. No Grid chooser.
function entry(model){
  const code=src('grid-web')
  const begin=code.indexOf('  function install(M){',code.indexOf('function runtime(weights){'))
  const end=code.indexOf('  return Object.freeze({driver,install})',begin)
  assert.ok(begin>0&&end>begin)
  const install=once(code.slice(begin,end),"version:'Inlet Grid'","version:'Inlet Tide trial'")
  const clean=f=>normalize(f.toString())
  return [
    "import {start} from './mistvale-evolution-inlet-tide-web-policy.mjs'",
    once(clean(installDelta),'||!live.ffaId','||!live.config'),
    once(clean(observer),'{wrap:host.wrap,','{run:host.run,wrap:host.wrap,'),
    once(clean(coverSight),'return {wrap(start){','return {run:within,wrap(start){'),
    ...[publicField,localView,installKnownForts,checked,protect].map(clean),
    'const weights='+JSON.stringify(model),
    once(clean(tideDriver),'function tideDriver(','function driver('),
    install,
    'globalThis.MistvaleTide=Object.freeze({driver,install})'
  ].join('\n')
}
export async function bundle(model){
  validate(model)
  const resolveDir=dirname(fileURLToPath(import.meta.url)),contents=entry(model)
  const hashes=new Map([['entry',sha(contents)]])
  const result=await build({
    stdin:{contents,resolveDir,sourcefile:'tide-entry.js'},platform:'browser',target:'es2022',
    format:'iife',treeShaking:true,bundle:true,write:false,minify:true,charset:'utf8',legalComments:'none',
    plugins:[{name:'tide-only',setup(b){
      b.onLoad({filter:/\.mjs$/},({path})=>{
        const name=basename(path).match(/^mistvale-evolution-inlet-(.+)\.mjs$/)?.[1]
        assert.ok(/^(hex-plane|tide-(web-policy|command|strike-early-policy|sense|field|board))$/.test(name))
        let text=src(name)
        hashes.set(name,sha(text))
        // The field needs the six hex neighbors only, no other encoding.
        if(name==='hex-plane'){
          const a=text.indexOf('export function adjacency('),z=text.indexOf('function unitFeatures(',a)
          assert.ok(a>0&&z>a)
          text=text.slice(a,z)
        }
        return {contents:text,loader:'js'}
      })
    }}]
  })
  eq(hashes.size,8)
  const js=result.outputFiles[0].text
  assert.doesNotMatch(js,/<\/script|\b(import|export|require|process|workerData|document|fetch|WebSocket|XMLHttpRequest|checkpoint|replay|winner|trainingRows|traceHash|guild|caravan|foundry|selector|grid|hex)\b|\.(rng|seed)\b/i)
  return {js,sources:Object.fromEntries([...hashes].sort())}
}
export function sandbox(js){
  return new Script(js+'\n;MistvaleTide').runInNewContext({structuredClone},{contextCodeGeneration:{strings:false,wasm:false}})
}
export async function pack(verify=false){
  const origin=get(base,'manifest')
  eq(digest(origin),pinned)
  const kernel=readFileSync(join(base,'grid.js'),'utf8'),page=readFileSync(join(base,origin.file),'utf8')
  eq([sha(kernel),sha(page)],[origin.js,origin.html])
  const model=loadModel('teams'),summary=digest(get(root,'summary'))
  eq(summary,'8829e1ca0c782a77cb8ccbbee890f877acccf4e86c5ee9479f8f0b08f7322ae8')
  const {js,sources}=await bundle(model),M={v1312Model:{},v1312Turn(){}}
  sandbox(js).install(M)
  eq(digest(M.v1313Model.weights.campaign),modelHash)
  const host=once(once(page,kernel,js),'globalThis.MistvaleGrid.install(globalThis.MV)','globalThis.MistvaleTide.install(globalThis.MV)')
  const named=once(host,"T('分阶段策略实验','Inlet Grid trial')","T('奋进时机研究版','Tide intent trial')")
  const html=once(named,'<meta name="mistvale-grid-model" content="'+origin.hash+'">',
    '<meta name="mistvale-tide-model" content="'+modelHash+'">')
  assert.ok(!html.includes('MistvaleGrid')&&!html.includes('MistvaleHex'))
  const data=JSON.stringify(model)+'\n'
  const receipt={revision,file,hash:modelHash,promotion:false,split:'search',scope:'leaders/limited',
    controller:'V13.12 + first gated charge in rounds 6..18',source:{bundle:pinned,html:origin.html,removed:origin.js},
    weights:{series:basename(root),summary},sources,parameters:sha(data),js:sha(js),html:sha(html),
    bytes:Buffer.byteLength(js),pageBytes:Buffer.byteLength(html)}
  const key=digest(receipt),folder=join(home,key)
  if(!verify)mkdirSync(folder,{recursive:true})
  for(const [k,v] of Object.entries({[file]:html,'tide.js':js,'weights.json':data,'manifest.json':JSON.stringify(receipt,null,2)+'\n'}))
    save(folder,k,v,verify)
  return {key,folder,receipt,model}
}
if(import.meta.main)console.log((await pack(cli())).folder)
