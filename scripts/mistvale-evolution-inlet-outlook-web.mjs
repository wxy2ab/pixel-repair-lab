import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {existsSync,mkdirSync,readFileSync,writeFileSync} from 'node:fs'
import {basename,dirname,join} from 'node:path'
import {fileURLToPath} from 'node:url'
import {build} from 'esbuild'
import {get,digest,home} from './mistvale-evolution-inlet-purse-data.mjs'
import {arms} from './mistvale-evolution-inlet-outlook-rush.mjs'

export const distribution=join(home,'../inlet-outlook-web')
export const filename='outlook-web.js'
export const origin={
  flow:'594f7577c794399dcc6482905b2fc90fe284961c6f4dcae5d11bcf15ffcdd967',
  heads:'0b2da2f2680c38b4d24aa67fb82e21270d70388461aab9e9e53547c761fcee51',
  weights:'10541bc26142cb860b3218bd993e2fae4e8a7f166c2153c4fe3b66272e5acf7d'
}
export const sha=v=>createHash('sha256').update(v).digest('hex')
export function readModel(){
  const h=get(join(home,'outlook-flow',origin.flow,'block-1'),'heads')
  assert.equal(digest(h),origin.heads)
  const {hazard,player}=h,{weights,intercept}=hazard.old
  const model={hazard:{...hazard,old:{weights,intercept}},player}
  assert.equal(digest(model),origin.weights)
  assert.deepEqual(arms,['sortie','escort','together','sprint'])
  assert.deepEqual([hazard.method,player.evidence,player.pause,player.margin],['balanced',[0,1,4,4],false,.065])
  for(const [w,n] of [[hazard.schedule,18],...[hazard.lost,hazard.win,hazard.wave].map(w=>[w,68]),
    ...player.weights.map(w=>[w,25])])assert.ok(w.length===n&&w.every(Number.isFinite))
  return model
}
const scriptDir=dirname(fileURLToPath(import.meta.url))
const allowed=['outlook-web-client','outlook-view','outlook-signal','outlook-rank','early-threat-policy',
  'early-threat-score','pivot-policy']
const unused={'grid-view':'look','pivot-view':'inspect'}
export async function bundle(){
  const contents="import {client} from './mistvale-evolution-inlet-outlook-web-client.mjs'\n"+
    'globalThis.MistvaleOutlook=client('+JSON.stringify(readModel())+')'
  const result=await build({
    stdin:{contents,sourcefile:'outlook-web-entry.js',resolveDir:scriptDir},
    bundle:true,write:false,metafile:true,platform:'browser',format:'iife',target:'es2022',
    treeShaking:true,minify:true,legalComments:'none',charset:'utf8',
    plugins:[{name:'outlook-public',setup(b){
      b.onLoad({filter:/.*/},({path})=>{
        assert.equal(dirname(path),scriptDir)
        const name=basename(path).match(/^mistvale-evolution-inlet-([a-z0-9-]+)\.mjs$/)?.[1]
        // Only the native arm ordering is needed. Keep the controller and
        // its tactical search imports out of the browser dependency graph.
        if(name==='outlook-rush')return {contents:'export const response=null,arms='+JSON.stringify(arms),loader:'js'}
        if(Object.hasOwn(unused,name))return {contents:'export const '+unused[name]+'=null',loader:'js'}
        assert.ok(allowed.includes(name),'Forbidden import '+path)
        return {contents:readFileSync(path,'utf8'),loader:'js'}
      })
    }}]
  })
  assert.equal(result.outputFiles.length,1)
  const [out]=Object.values(result.metafile.outputs)
  assert.deepEqual(out.imports,[])
  const sources=Object.entries(out.inputs).filter(([,v])=>v.bytesInOutput).map(([k])=>basename(k)).sort()
  for(const k of sources)assert.ok(k==='outlook-web-entry.js'||[...allowed,'outlook-rush'].some(
    a=>k==='mistvale-evolution-inlet-'+a+'.mjs'),k)
  const js=result.outputFiles[0].text
  assert.ok(Buffer.byteLength(js)<24000)
  assert.doesNotMatch(js,/<\/script|node:|\b(?:require|import|export|process|module|exports|Buffer|eval|Function|fetch|WebSocket|XMLHttpRequest|document|navigator|Worker|localStorage|indexedDB|results|winner|replay|search|traces|labels|rng|stalled|positives|examples|history|timeout|losses)\b/)
  return {js,sources}
}
export async function pack(verify=false){
  const {js,sources}=await bundle(),hash=sha(js)
  const path=join(distribution,filename)
  if(!verify&&!existsSync(path)){
    mkdirSync(distribution,{recursive:true})
    writeFileSync(path,js,{flag:'wx'})
  }
  assert.equal(sha(readFileSync(path)),hash)
  return {js,hash,sources,bytes:Buffer.byteLength(js)}
}
if(import.meta.main){
  const {hash,bytes,sources}=await pack(process.argv.includes('--verify'))
  console.log(JSON.stringify({hash,bytes,sources}))
}
