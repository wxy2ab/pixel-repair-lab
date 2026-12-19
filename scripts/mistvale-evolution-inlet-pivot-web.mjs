// Manual trial only. Reuse the original checked Grid driver, session memory,
// sight boundary and unlimited dispatch. Both new decisions run in protect().
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {mkdirSync,readFileSync} from 'node:fs'
import {join,basename,dirname} from 'node:path'
import {fileURLToPath} from 'node:url'
import {Script} from 'node:vm'
import {build} from 'esbuild'
import {digest,get,home as inlet} from './mistvale-evolution-inlet-purse-data.mjs'
import {limited,pinned,save,cli} from './mistvale-evolution-inlet-purse-web.mjs'
import {origin,readModel} from './mistvale-evolution-inlet-pivot-web-origin.mjs'

export const home=join(inlet,'../inlet-pivot-web')
export const file='Mistvale-Inlet-Pivot.html'
const source=join(inlet,'../inlet-grid-web',pinned)
const gridHash='f5699f44d5d8aaa7169100eeec3b933f2ba3f18bd43d70633503865e760573c9'
const scriptHash='70774d080f2977fddfb27eef07bba1ee980232cb1dead2a6ad0b6d7cbb029c43'
const sha=x=>createHash('sha256').update(x).digest('hex')
const open=limited.map(k=>k.replace('/limited/','/open/'))
const revision=digest(['pivot-web','pivot-web-origin','purse-web','purse-data'].map(k=>
  sha(readFileSync(new URL('./mistvale-evolution-inlet-'+k+'.mjs',import.meta.url)))))

export function combine(original,model){
  assert.deepEqual([original.grid.index,digest(original.grid)],[187,gridHash])
  assert.deepEqual(Object.keys(original.grid.groups).sort(),[...limited,...open].sort())
  assert.equal(digest(model),origin.hash,'Wrong Pivot head')
  const out=structuredClone(original)
  for(const key of limited)delete out.grid.groups[key]
  out.pivot=structuredClone(model)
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
    stdin:{contents:"export {launch} from './mistvale-evolution-inlet-pivot-policy.mjs'",resolveDir:dir,sourcefile:'pivot-entry.js'},
    bundle:true,write:false,treeShaking:true,format:'iife',globalName:'pivotDeploy',
    platform:'browser',target:'es2022',minify:true,legalComments:'none',charset:'utf8',
    plugins:[{name:'pivot-public',setup(b){
      b.onLoad({filter:/\.mjs$/},({path})=>{
        const name=basename(path).match(/^mistvale-evolution-([a-z0-9-]+)\.mjs$/)?.[1]
        assert.ok(Object.hasOwn(primitives,name)||/^inlet-pivot-(policy|model|view)$/.test(name),'Not a portable model dependency '+name)
        let contents=primitives[name]??readFileSync(path,'utf8')
        // A campaign can override the top-level victory condition per chapter.
        if(name==='inlet-pivot-policy')contents=once(contents,'const {victory:rule,race}=v.config',
          'const {victory:rule,race}=v.config.stages?M.stageConfig(v.config,v.chapter):v.config')
        files.set(name,sha(contents))
        return {contents,loader:'js'}
      })
    }}]
  })
  for(const name of Object.keys(primitives))assert.ok(files.has(name))
  const js=outputFiles[0].text
  assert.doesNotMatch(js,/<\/script|\b(import|export|require|process|workerData|document|fetch|WebSocket|XMLHttpRequest|checkpoint|replay|winner|trainingRows|traceHash)\b|\.(?:rng|seed)\b/i)
  new Script(js)
  return {js,sources:Object.fromEntries([...files].sort())}
}

export function extend(kernel,weights,dispatch){
  assert.equal(sha(kernel),scriptHash)
  const marker='globalThis.MistvaleGrid=Ft({player:'
  const at=kernel.indexOf(marker)
  assert.ok(at>0&&kernel.lastIndexOf(marker)===at)
  const old='let c=zt(t,y),g=e.grid.groups[c]?X0(t,d,f,p,c,e.grid,h):f;'
  const next='let c=zt(t,y),g=c.includes("/limited/")?pivotDeploy.launch(t,d,f,p,h,e.pivot):e.grid.groups[c]?X0(t,d,f,p,c,e.grid,h):f;'
  const runtime=once(once(kernel.slice(0,at),old,next),'version:"Inlet Grid"','version:"Inlet Pivot trial"')
  const data=JSON.stringify(weights).replaceAll('<','\\u003c')
  return runtime+'\n'+dispatch+'\nglobalThis.MistvalePivot=globalThis.MistvaleGrid=Ft('+data+');})();\n'
}
export function sandbox(js){
  return new Script(js+'\n;MistvalePivot').runInNewContext({structuredClone},{contextCodeGeneration:{strings:false,wasm:false}})
}
export async function pack(verify=false){
  const base=get(source,'manifest')
  const kernel=readFileSync(join(source,'grid.js'),'utf8'),page=readFileSync(join(source,base.file),'utf8')
  const body=readFileSync(join(source,'weights.json'),'utf8'),original=JSON.parse(body)
  assert.deepEqual([digest(base),sha(kernel),sha(page),sha(body),digest(original)],
    [pinned,base.js,base.html,base.parameters,base.hash])
  const model=readModel(),weights=combine(original,model),hash=digest(weights),data=JSON.stringify(weights)+'\n'
  const dispatch=await embedded(),js=extend(kernel,weights,dispatch.js)
  const M={v1312Model:{},v1312Turn(){}}
  sandbox(js).install(M)
  assert.equal(digest(M.v1313Model.weights.campaign),hash)
  const named=once(once(page,kernel,js),"T('分阶段策略实验','Inlet Grid trial')","T('第五回合调配试用版','Turn five draft trial')")
  const html=once(named,'<meta name="mistvale-grid-model" content="'+base.hash+'">',
    '<meta name="mistvale-grid-model" content="'+hash+'">\n  <meta name="mistvale-pivot-origin" content="'+origin.hash+'">')
  const receipt={revision,file,hash,promotion:false,source:{bundle:pinned,grid:gridHash,html:base.html,js:base.js},
    limited:{...origin,dispatch:sha(dispatch.js),sources:dispatch.sources},replaced:limited,
    open:digest(open.map(k=>weights.grid.groups[k])),parameters:sha(data),
    js:sha(js),html:sha(html),bytes:Buffer.byteLength(js),pageBytes:Buffer.byteLength(html)}
  const key=digest(receipt),folder=join(home,key)
  if(!verify)mkdirSync(folder,{recursive:true})
  for(const [name,text] of Object.entries({[file]:html,'pivot.js':js,'weights.json':data,'manifest.json':JSON.stringify(receipt,null,2)+'\n'}))
    save(folder,name,text,verify)
  return {key,folder,receipt,weights,original}
}
if(import.meta.main)console.log((await pack(cli())).folder)
