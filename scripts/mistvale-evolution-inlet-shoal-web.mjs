// A standalone research HTML, using the published Grid engine shell and
// its protected session handling. The Grid chooser is never called here.
import assert from 'node:assert/strict'
import {join,basename} from 'node:path'
import {mkdirSync,readFileSync} from 'node:fs'
import {Script} from 'node:vm'
import {home as inlet,digest,get} from './mistvale-evolution-inlet-purse-data.mjs'
import {pinned,save,cli} from './mistvale-evolution-inlet-purse-web.mjs'
import {root,parameters} from './mistvale-evolution-inlet-shoal-release.mjs'
import {embedded,sha} from './mistvale-evolution-inlet-shoal-web-bundle.mjs'

export const home=join(inlet,'../inlet-shoal-web')
export const file='Mistvale-Inlet-Shoal.html'
export const hash='99ccf152686fc270eb065b700f37089951b6df1429c86105719cb82d62b766ba'
const source=join(inlet,'../inlet-grid-web',pinned)
const eq=assert.deepEqual
const revision=digest(['web','web-bundle','web-policy'].map(k=>
  sha(readFileSync(new URL('./mistvale-evolution-inlet-shoal-'+k+'.mjs',import.meta.url)))))
function once(s,old,replacement){
  assert.equal(s.split(old).length,2,'Ambiguous template '+old.slice(0,40))
  return s.replace(old,()=>replacement)
}
export function extend(kernel,weights,dispatch){
  eq(sha(kernel),'70774d080f2977fddfb27eef07bba1ee980232cb1dead2a6ad0b6d7cbb029c43')
  const marker='globalThis.MistvaleGrid=Ft({player:'
  const at=kernel.indexOf(marker)
  assert.ok(at>0&&kernel.lastIndexOf(marker)===at)
  const old='let c=zt(t,y),g=e.grid.groups[c]?X0(t,d,f,p,c,e.grid,h):f;'
  const next='let c=zt(t,y),g=shoalDeploy.launch(t,d,f,p,e,c);'
  const runtime=once(once(kernel.slice(0,at),old,next),'version:"Inlet Grid"','version:"Inlet Shoal trial"')
  const data=JSON.stringify(weights).replaceAll('<','\\u003c')
  return runtime+'\n'+dispatch+'\nconst shoalWeights='+data+';'+
    'globalThis.MistvaleShoal=Object.freeze({...Ft(shoalWeights),'+
    'decide:v=>{const c=shoalDeploy.observe(v);return c?shoalDeploy.pick(shoalWeights,c):"base"}});})();\n'
}
export function sandbox(js){
  return new Script(js+'\n;MistvaleShoal').runInNewContext({structuredClone},{contextCodeGeneration:{strings:false,wasm:false}})
}
export function load(){
  const weights=parameters(),plan=get(root,'plan'),stamp=get(root,'stamp'),summary=get(root,'summary')
  eq([plan.split,plan.promotion,stamp.plan,stamp.weights,summary.stamp,digest(weights)],
    ['search',false,digest(plan),hash,digest(stamp),hash])
  return {weights,stamp}
}
export async function pack(verify=false){
  const {weights,stamp}=load()
  const origin=get(source,'manifest'),kernel=readFileSync(join(source,'grid.js'),'utf8')
  const page=readFileSync(join(source,origin.file),'utf8')
  eq([digest(origin),sha(kernel),sha(page)],[pinned,origin.js,origin.html])
  const b=await embedded(),js=extend(kernel,weights,b.js)
  const M={v1312Model:{},v1312Turn(){}}
  sandbox(js).install(M)
  eq(digest(M.v1313Model.weights.campaign),hash)
  const host=once(once(page,kernel,js),'globalThis.MistvaleGrid.install(globalThis.MV)','globalThis.MistvaleShoal.install(globalThis.MV)')
  const named=once(host,"T('分阶段策略实验','Inlet Grid trial')","T('浅滩开局研究版','Shoal opening trial')")
  const html=once(named,'<meta name="mistvale-grid-model" content="'+origin.hash+'">',
    '<meta name="mistvale-shoal-model" content="'+hash+'">')
  assert.ok(!html.includes('MistvaleGrid')&&!html.includes('MistvaleHex'))
  const data=JSON.stringify(weights)+'\n'
  const receipt={revision,file,hash,promotion:false,split:'search',scope:'leaders and eliminate / 2..4 / first action',
    source:{bundle:pinned,html:origin.html,js:origin.js},release:{series:basename(root),stamp:digest(stamp)},
    dispatcher:b.hash,sources:b.sources,parameters:sha(data),js:sha(js),html:sha(html),
    bytes:Buffer.byteLength(js),pageBytes:Buffer.byteLength(html)}
  const key=digest(receipt),folder=join(home,key)
  if(!verify)mkdirSync(folder,{recursive:true})
  for(const [k,v] of Object.entries({[file]:html,'shoal.js':js,'weights.json':data,'manifest.json':JSON.stringify(receipt,null,2)+'\n'}))
    save(folder,k,v,verify)
  return {key,folder,receipt,weights}
}
if(import.meta.main)console.log((await pack(cli())).folder)
