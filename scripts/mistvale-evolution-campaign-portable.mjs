// An experimental portable file, separate from the release and champion.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {readFileSync,existsSync,writeFileSync} from 'node:fs'
import {parseArgs} from 'node:util'
import {build} from './mistvale-evolution-campaign-export.mjs'
import {selectPolicy} from './mistvale-evolution-campaign-gate.mjs'
import {frozenGate,dir} from './mistvale-evolution-campaign-freeze.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {digest} from './mistvale-v13-auto-jobs.mjs'

export const target=join(dir,'Mistvale-Campaign.html')
export function portable({verify=false}={}){
  const {model,key}=frozenGate(),html=build(model,selectPolicy)
  if(!verify&&!existsSync(target))writeFileSync(target,html,{encoding:'utf8',flag:'wx'})
  const actual=readFileSync(target,'utf8')
  assert.equal(digest(actual.replaceAll('\r\n','\n')),digest(html.replaceAll('\r\n','\n')))
  const record={key,model:digest(model),html:digest(actual.replaceAll('\r\n','\n'))}
  write(dir,'portable',record,verify)
  return record
}
if(import.meta.main){
  const {values}=parseArgs({options:{verify:{type:'boolean'}}})
  console.log(portable(values))
}
