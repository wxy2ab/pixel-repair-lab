// A separate experiment only. Keep the standard publisher and release
// template unchanged. No planner, archive or training helper goes into HTML.
import assert from 'node:assert/strict'
import {randomUUID} from 'node:crypto'
import {linkSync,mkdirSync,readFileSync,rmSync,statSync,writeFileSync} from 'node:fs'
import {dirname,resolve} from 'node:path'
import {fileURLToPath} from 'node:url'
import {parseArgs} from 'node:util'
import {empty} from './mistvale-v13-auto-search.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {chooseSource,validateSortie} from './mistvale-evolution-sortie-rules.mjs'
import {portableSortie} from './mistvale-evolution-sortie-runtime.mjs'

const template=new URL('../release/Mistvale.html',import.meta.url)
const slot=Buffer.from('<!-- mistvale-v13-auto-model -->')

export function exportSortie(candidate,out){
  const {split,yes,no}=validateSortie(candidate?.sortie)
  const weights={...empty(),sortie:{split,yes,no}}
  assert.deepEqual(candidate,weights,'Expected only a sortie extension of the empty policy')
  const target=out instanceof URL?fileURLToPath(out):resolve(out)
  assert.match(target,/\.html?$/i,'Expected an experimental HTML destination')
  const source=statSync(template,{bigint:true})
  const existing=statSync(target,{bigint:true,throwIfNoEntry:false})
  assert.ok(!existing||existing.dev!==source.dev||existing.ino!==source.ino,
    'Choose an output separate from release/Mistvale.html')

  const html=readFileSync(template),offset=html.indexOf(slot)
  assert.ok(offset>=0&&offset===html.lastIndexOf(slot),'Expected one offline model slot')
  const model=JSON.stringify({version:'13.auto',weights}).replaceAll('<','\\u003c')
  // Both controllers use the same public view. Real movement and fort
  // resolution still run on the untouched board in the original engine.
  const forts=';('+installKnownForts.toString()+')(globalThis.MV);'
  assert.doesNotMatch(forts,/<\/script/i)
  const script=Buffer.from('<script>globalThis.MV.v1313Model='+model+forts+portableSortie(chooseSource())+'</script>')
  const label=Buffer.from("T('自训模型 ','Self-trained ')+autoVersion")
  const button=html.indexOf(label)
  assert.ok(button>=offset+slot.length&&button===html.lastIndexOf(label),'Expected the training model button')
  const output=Buffer.concat([html.subarray(0,offset),script,html.subarray(offset+slot.length,button),
    Buffer.from("T('前压实验','Sortie trial')"),html.subarray(button+label.length)])
  if(existing){
    assert.ok(readFileSync(target).equals(output),'A different experiment already exists at this destination')
    return target
  }
  mkdirSync(dirname(target),{recursive:true})
  const tmp=target+'.'+randomUUID()+'.tmp'
  try{
    writeFileSync(tmp,output,{flag:'wx'})
    // Publish the complete copy without replacing another simultaneous export.
    linkSync(tmp,target)
  }finally{rmSync(tmp,{force:true})}
  return target
}

if(import.meta.main){
  const {values:{candidate,out}}=parseArgs({options:{candidate:{type:'string'},out:{type:'string'}}})
  assert.ok(candidate&&out,'Use --candidate <model.json> --out <experiment.html>')
  const model=JSON.parse(readFileSync(candidate,'utf8').replace(/^\uFEFF/,''))
  console.log(exportSortie(model,out))
}
