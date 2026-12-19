// Build a manually invoked, browser-only decision function. No changes to
// the shipped player, and no archive or native runtime imports in the IIFE.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {existsSync,mkdirSync,readFileSync,writeFileSync} from 'node:fs'
import {basename,dirname,join} from 'node:path'
import {fileURLToPath} from 'node:url'
import {build} from 'esbuild'
import {digest,get,home} from './mistvale-evolution-inlet-purse-data.mjs'

export const distribution=join(home,'../inlet-avenue-web')
export const filename='mistvale-avenue.js'
export const sha=bytes=>createHash('sha256').update(bytes).digest('hex')
export const origin=Object.freeze({
  fit:'3af2690d9537fed0957488cdcca1514fda73130a5f9e826236d0676da198c6a6',
  aim:'72f710f8376036ff6feeb8c56958d26db62bc10ba7bd0dca85d0f2631f241b9e',
  source:'ed12e0aa0cc567fc175e82c796b84aea6e6428c54b3220313ef19ca5d7f021aa',
  weights:'7c57f090245cec169170a5b065bf2ad55b45d21d2714dbfdb8cb10ef5615a2f6'
})
export const fit=join(home,'avenue-fit',origin.fit),aim=join(home,'avenue-aim',origin.aim)
function head(values,n){
  assert.ok(Array.isArray(values)&&values.length===n&&values.every(Number.isFinite))
  return [...values]
}
export function readModel(){
  const plan=get(fit,'plan'),goals=get(aim,'plan')
  for(const [p,revision] of [[plan,origin.fit],[goals,origin.aim]]){
    assert.deepEqual([p.revision,p.split,p.source,p.train,p.calibration,p.replay],
      [revision,'search',origin.source,[184,200],[201,204],[205,210]])
  }
  const ticket=get(fit,'ticket'),heads=get(fit,'heads'),model=get(aim,'model')
  const f=get(fit,'summary'),a=get(aim,'summary')
  assert.deepEqual([digest(f),digest(a)],[
    'ebdb2ae244e04b1e11f54728de1cfc901fcc8e2ad4acc97fb8cd1662cd4eaec1',
    '3db566a07e8f7785fd48bf0aba11c7c400592aaebf249c4e42df693135d727bd'
  ])
  assert.deepEqual([ticket.plan,ticket.heads,f.ticket,a.plan,a.model,ticket.selection.live],
    [digest(plan),digest(heads),digest(ticket),digest(goals),digest(model),'base'])
  const {timing,guarded:g}=heads.live
  assert.deepEqual([g.mode,g.margin,g.head.length,model.length],['intent',.095,2,3])
  const weights={timing:head(timing,39),guarded:{mode:g.mode,margin:g.margin,head:g.head.map(t=>head(t,162))},
    aim:model.map(t=>head(t,22))}
  assert.equal(digest(weights),origin.weights)
  return weights
}

const scriptDir=dirname(fileURLToPath(import.meta.url))
const allowed=['avenue-web-client','avenue-policy','avenue-sites','avenue-view','avenue-intent',
  'pivot-policy','supply-policy','supply-view'].map(k=>'inlet-'+k)
// The portable arithmetic shares files with live game controller factories.
// Make those unused imports inert and require *zero* bytes from the stubs.
const unused={'inlet-grid-view':'look','inlet-pivot-view':'inspect','tideline-gate':'release','tideline-draft':'plans'}
export async function bundle(){
  const weights=readModel()
  const contents="import {client} from './mistvale-evolution-inlet-avenue-web-client.mjs'\n"+
    'globalThis.MistvaleAvenue=client('+JSON.stringify(weights)+')'
  const result=await build({
    stdin:{contents,sourcefile:'avenue-entry.js',resolveDir:scriptDir},
    bundle:true,write:false,metafile:true,platform:'browser',format:'iife',target:'es2022',
    treeShaking:true,minify:true,legalComments:'none',charset:'utf8',
    plugins:[{name:'public-inference',setup(b){
      b.onLoad({filter:/.*/},({path})=>{
        const name=basename(path).match(/^mistvale-evolution-([a-z0-9-]+)\.mjs$/)?.[1]
        assert.equal(dirname(path),scriptDir)
        if(Object.hasOwn(unused,name))return {contents:'export const '+unused[name]+'=null',loader:'js'}
        assert.ok(allowed.includes(name),'Disallowed browser import '+name)
        return {contents:readFileSync(path,'utf8'),loader:'js'}
      })
    }}]
  })
  assert.equal(result.outputFiles.length,1)
  const [out]=Object.values(result.metafile.outputs)
  assert.deepEqual(out.imports,[])
  const sources=Object.entries(out.inputs).filter(([,v])=>v.bytesInOutput).map(([k])=>basename(k)).sort()
  for(const k of sources)assert.ok(k==='avenue-entry.js'||allowed.some(a=>k==='mistvale-evolution-'+a+'.mjs'),k)
  const js=result.outputFiles[0].text
  assert.ok(Buffer.byteLength(js)<24576)
  assert.doesNotMatch(js,/<\/script|node:|\b(?:require|import|export|process|module|exports|Buffer|eval|Function|fetch|WebSocket|XMLHttpRequest|document|navigator|Worker|localStorage|indexedDB|results|winner|paidUnits|traces|replay|polish|rescue|retry|searchModel|labels|attack|seed|rng|trainingRows)\b/)
  return {js,sources}
}
export async function pack(verify=false){
  const {js,sources}=await bundle(),hash=sha(js)
  const path=join(distribution,filename)
  if(!verify&&!existsSync(path)){
    mkdirSync(distribution,{recursive:true})
    writeFileSync(path,js,{flag:'wx'})
  }
  assert.equal(sha(readFileSync(path)),hash,'Existing Avenue trial differs from this build')
  return {js,hash,sources,bytes:Buffer.byteLength(js)}
}
if(import.meta.main){
  const {hash,bytes,sources}=await pack(process.argv.includes('--verify'))
  console.log(JSON.stringify({hash,bytes,sources}))
}
