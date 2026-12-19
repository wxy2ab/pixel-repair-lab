// Publish the shared classifier with the selector always enabled. All
// files are separate from the fitted gate, the champion and the release.
import assert from 'node:assert/strict'
import {existsSync,readFileSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {parseArgs} from 'node:util'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {build} from './mistvale-evolution-campaign-export.mjs'
import {frozenGate,dir} from './mistvale-evolution-campaign-freeze.mjs'
import {selectPolicy} from './mistvale-evolution-campaign-gate.mjs'

export const target=join(dir,'Mistvale-Shared.html')
export function portable({verify=false}={}){
  const frozen=frozenGate(),model={shared:frozen.model.shared,gate:true}
  const html=build(model,selectPolicy)
  const hash=text=>digest(text.replaceAll('\r\n','\n'))
  const record={key:frozen.key,model:digest(model),html:hash(html)}
  const files=[
    [join(dir,'shared-model.json'),JSON.stringify(model)+'\n'],
    [target,html],
    [join(dir,'shared-portable.json'),JSON.stringify(record)+'\n']
  ]
  const check=([path,text])=>assert.equal(hash(readFileSync(path,'utf8')),hash(text),'Changed '+path)
  // Check all existing artifacts before creating any missing companions.
  for(const file of files)if(verify||existsSync(file[0]))check(file)
  if(!verify)for(const file of files)if(!existsSync(file[0])){
    writeFileSync(file[0],file[1],{encoding:'utf8',flag:'wx'})
    check(file)
  }
  return record
}
if(import.meta.main){
  const {values}=parseArgs({options:{verify:{type:'boolean'}}})
  console.log(portable(values))
}
