// Freeze one fifth-turn head per offline game. Grid owns V13.12 and its per-seat memory.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {mkdirSync,readFileSync} from 'node:fs'
import {join,basename,dirname} from 'node:path'
import {fileURLToPath} from 'node:url'
import {Script} from 'node:vm'
import {build} from 'esbuild'
import {digest,get,home as inlet} from './mistvale-evolution-inlet-purse-data.mjs'
import {limited,pinned,save,cli} from './mistvale-evolution-inlet-purse-web.mjs'
export const series='5dfa16b6102ff1e3ca5e14d7b0956368c00822a21a82066ffeab6769a3b86d3c'
export const kinds=['matrix','local']
export const dir=join(inlet,'bastion-fit',series)
const modelsHash='3022e4ba5f38f248c01458c9ba344fcb63a54479773c0af40144eb0f6a90c131'
export function validate(m){
  assert.deepEqual(Object.keys(m).sort(),['draft','kind','margin'])
  assert.ok(kinds.includes(m.kind)&&m.margin===.02)
  assert.deepEqual(Object.keys(m.draft),['guild','line'])
  for(const a of Object.values(m.draft)){
    assert.ok(Array.isArray(a)&&a.length===(m.kind==='matrix'?187:134)&&Array.from(a).every(Number.isFinite))
  }
}
export function readModel(kind){
  assert.ok(kinds.includes(kind))
  const plan=get(dir,'plan'),ticket=get(dir,'ticket'),models=get(dir,'models')
  assert.deepEqual([plan.split,plan.revision,plan.train,plan.cal,plan.test,digest(plan),digest(ticket),digest(models),ticket.models],
    ['search',series,1224,288,432,ticket.plan,'e121e28431127635423baa43bed19f7a13ce6b27e5f0d24186b9a1496305d07c',modelsHash,modelsHash])
  const {draft,margin}=models[kind],m={kind,draft,margin}
  validate(m)
  return m
}

export const home=join(inlet,'../inlet-corridor-web')
export const file=kind=>'Mistvale-Corridor-'+kind+'.html'
const source=join(inlet,'../inlet-grid-web',pinned)
const gridHash='f5699f44d5d8aaa7169100eeec3b933f2ba3f18bd43d70633503865e760573c9'
const scriptHash='70774d080f2977fddfb27eef07bba1ee980232cb1dead2a6ad0b6d7cbb029c43'
const sha=x=>createHash('sha256').update(x).digest('hex')
const open=limited.map(k=>k.replace('/limited/','/open/'))
const revision=digest(['corridor-web','corridor-web-policy','purse-web','purse-data'].map(k=>
  sha(readFileSync(new URL('./mistvale-evolution-inlet-'+k+'.mjs',import.meta.url)))))

export function combine(original,model){
  assert.deepEqual([original.grid.index,digest(original.grid)],[187,gridHash])
  assert.deepEqual(Object.keys(original.grid.groups).sort(),[...limited,...open].sort())
  validate(model)
  const out=structuredClone(original)
  for(const key of limited)delete out.grid.groups[key]
  out.corridor=structuredClone(model)
  return out
}

function once(s,old,replacement){
  assert.equal(s.split(old).length,2,'Ambiguous Grid splice '+old.slice(0,40))
  return s.replace(old,()=>replacement)
}
// Names are internal to the SHA-pinned Grid IIFE. Refer to the very same
// functions the five archived routes use, including the private town menu.
const primitives={
  'inlet-grid-view':'export const look=G0',
  'tideline-gate':'export const release=te',
  'tideline-draft':'export const plans=P0'
}
export async function embedded(){
  const files=new Map(),dir=dirname(fileURLToPath(import.meta.url))
  const {outputFiles}=await build({
    stdin:{contents:"export {launch,decide} from './mistvale-evolution-inlet-corridor-web-policy.mjs'",resolveDir:dir,sourcefile:'corridor-entry.js'},
    bundle:true,write:false,treeShaking:true,format:'iife',globalName:'corridorDeploy',
    platform:'browser',target:'es2022',minify:true,legalComments:'none',charset:'utf8',
    plugins:[{name:'corridor-public',setup(b){
      b.onLoad({filter:/\.mjs$/},({path})=>{
        const name=basename(path).match(/^mistvale-evolution-([a-z0-9-]+)\.mjs$/)?.[1]
        assert.ok(Object.hasOwn(primitives,name)||/^(role-matrix|inlet-(corridor-web-policy|bastion-(field|choices)|pivot-(policy|view)))$/.test(name),'Not a portable model dependency '+name)
        const contents=primitives[name]??readFileSync(path,'utf8')
        files.set(name,sha(contents))
        return {contents,loader:'js'}
      })
    }}]
  })
  for(const name of Object.keys(primitives))assert.ok(files.has(name))
  const js=outputFiles[0].text
  assert.doesNotMatch(js,/<\/script|\b(import|export|require|process|workerData|document|fetch|WebSocket|XMLHttpRequest|checkpoint|replay|results|winner|trainingRows|traceHash)\b|\.(?:rng|seed)\b/i)
  new Script(js)
  return {js,sources:Object.fromEntries([...files].sort())}
}

export function extend(kernel,weights,dispatch){
  assert.equal(sha(kernel),scriptHash)
  const marker='globalThis.MistvaleGrid=Ft({player:'
  const at=kernel.indexOf(marker)
  assert.ok(at>0&&kernel.lastIndexOf(marker)===at)
  const old='let c=zt(t,y),g=e.grid.groups[c]?X0(t,d,f,p,c,e.grid,h):f;'
  const next='let c=zt(t,y),g=c.includes("/limited/")?corridorDeploy.launch(t,d,f,p,h,e.corridor):e.grid.groups[c]?X0(t,d,f,p,c,e.grid,h):f;'
  const runtime=once(once(kernel.slice(0,at),old,next),'version:"Inlet Grid"','version:"Inlet Corridor trial"')
  const data=JSON.stringify(weights).replaceAll('<','\\u003c')
  // Expose the same chooser for offline parity checks on public inputs only.
  return runtime+'\n'+dispatch+'\nconst corridorWeights='+data+';'+
    'globalThis.MistvaleCorridor=globalThis.MistvaleGrid=Object.freeze({...Ft(corridorWeights),'+
    'draft:t=>corridorDeploy.decide(corridorWeights.corridor,t)});})();\n'
}
export function sandbox(js){
  return new Script(js+'\n;MistvaleCorridor').runInNewContext({structuredClone},{contextCodeGeneration:{strings:false,wasm:false}})
}
export async function pack(kind,verify=false){
  const base=get(source,'manifest')
  const kernel=readFileSync(join(source,'grid.js'),'utf8'),page=readFileSync(join(source,base.file),'utf8')
  const body=readFileSync(join(source,'weights.json'),'utf8'),original=JSON.parse(body)
  assert.deepEqual([digest(base),sha(kernel),sha(page),sha(body),digest(original)],
    [pinned,base.js,base.html,base.parameters,base.hash])
  const model=readModel(kind),origin={series,modelsHash,head:kind+'Draft',hash:digest(model)},weights=combine(original,model),hash=digest(weights),data=JSON.stringify(weights)+'\n'
  const dispatch=await embedded(),js=extend(kernel,weights,dispatch.js)
  const M={v1312Model:{},v1312Turn(){}}
  sandbox(js).install(M)
  assert.equal(digest(M.v1313Model.weights.campaign),hash)
  const named=once(once(page,kernel,js),"T('分阶段策略实验','Inlet Grid trial')","T('第五轮采购试用版 "+kind+"','Corridor "+kind+" trial')")
  const html=once(named,'<meta name="mistvale-grid-model" content="'+base.hash+'">',
    '<meta name="mistvale-grid-model" content="'+hash+'">\n  <meta name="mistvale-corridor-origin" content="'+origin.hash+'">')
  const receipt={revision,file:file(kind),hash,promotion:false,source:{bundle:pinned,grid:gridHash,html:base.html,js:base.js},
    limited:{...origin,dispatch:sha(dispatch.js),sources:dispatch.sources},replaced:limited,
    open:digest(open.map(k=>weights.grid.groups[k])),parameters:sha(data),
    js:sha(js),html:sha(html),bytes:Buffer.byteLength(js),pageBytes:Buffer.byteLength(html)}
  const key=digest(receipt),folder=join(home,key)
  if(!verify)mkdirSync(folder,{recursive:true})
  for(const [name,text] of Object.entries({[file(kind)]:html,'corridor.js':js,'weights.json':data,'manifest.json':JSON.stringify(receipt,null,2)+'\n'}))
    save(folder,name,text,verify)
  return {key,folder,receipt,weights,original}
}
if(import.meta.main)for(const kind of kinds)console.log((await pack(kind,cli())).folder)
