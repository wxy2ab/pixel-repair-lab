// Compile the original controller and live policy only. No trainer is
// imported into the page or used as a source of legal orders.
import assert from 'node:assert/strict'
import {build} from 'esbuild'
import {readFileSync} from 'node:fs'
import {dirname,basename} from 'node:path'
import {fileURLToPath} from 'node:url'
import {createHash} from 'node:crypto'
import {Script} from 'node:vm'

export const sha=x=>createHash('sha256').update(x).digest('hex')
const dir=dirname(fileURLToPath(import.meta.url))
const live=['contact-field','inlet-crown-command','inlet-crown-threat','inlet-crown-board','inlet-crown-estimate','inlet-crown-gate']
export async function compile(contents){
  const inputs=new Map([['entry',sha(contents)]])
  const result=await build({stdin:{contents,resolveDir:dir,sourcefile:'crown-gate-entry.js'},platform:'browser',
    target:'es2022',format:'iife',minify:true,charset:'utf8',write:false,bundle:true,metafile:true,
    treeShaking:true,legalComments:'none',plugins:[{name:'crown-gate-live',setup(b){
      b.onLoad({filter:/.*/},({path})=>{
        assert.equal(dirname(path),dir)
        const k=basename(path).match(/^mistvale-evolution-([a-z0-9-]+)\.mjs$/)?.[1]
        assert.ok(live.includes(k),'Unapproved dependency '+k)
        const code=readFileSync(path,'utf8')
        inputs.set(k,sha(code))
        return {contents:code,loader:'js'}
      })
    }}]})
  assert.deepEqual(Object.values(result.metafile.outputs)[0].imports,[])
  assert.deepEqual([...inputs.keys()].sort(),['entry',...live].sort())
  const js=result.outputFiles[0].text
  assert.doesNotMatch(js,/<\/script|node:|\b(?:import|export|require|process|workerData|fetch|WebSocket|XMLHttpRequest|checkpoint|replay|winner|trainingRows|traceHash|localStorage|indexedDB|document)\b|\.(?:seed|rng)\b/)
  new Script(js)
  return {js,hash:sha(js),sources:Object.fromEntries([...inputs].sort())}
}
