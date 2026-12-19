import assert from 'node:assert/strict'
import {existsSync,readFileSync} from 'node:fs'
import {join} from 'node:path'
import {parseArgs} from 'node:util'
import {save,read,digest} from './mistvale-v13-auto-jobs.mjs'
import {home,report} from './mistvale-evolution-role-effect-study.mjs'
import {render} from './mistvale-evolution-role-effects-report.mjs'

export function exportEffects(verify=false){
  const data=report()
  const inputs=read(join(home,'plan.json')).cases.map(({i,offset,menu})=>({i,offset,menu}))
  const files={'增减益对照.html':render(data),'effects.json':JSON.stringify(inputs)+'\n'}
  for(const [name,body] of Object.entries(files)){
    const path=join(home,name)
    if(!verify&&!existsSync(path))save(path,body)
    assert.equal(digest(readFileSync(path,'utf8')),digest(body),name)
    console.log(path,Buffer.byteLength(body),digest(body))
  }
}
if(import.meta.main){
  const {values}=parseArgs({options:{verify:{type:'boolean'}}})
  exportEffects(values.verify)
}
