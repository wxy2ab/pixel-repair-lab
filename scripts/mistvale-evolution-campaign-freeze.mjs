import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {parseArgs} from 'node:util'
import {lock} from './train-mistvale-v13-auto.mjs'
import {read,digest} from './mistvale-v13-auto-jobs.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {label} from './mistvale-evolution-reactive-source.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {core,home} from './mistvale-evolution-campaign-trials.mjs'
import {location} from './mistvale-evolution-reactive-source.mjs'
import {shared} from './mistvale-evolution-reactive-format.mjs'
import {controls} from './mistvale-evolution-reactive-control.mjs'
import {transfer} from './mistvale-evolution-reactive-transfer.mjs'
import {activate,features,selectMethod} from './mistvale-evolution-campaign-gate.mjs'

export const dir=join(home,'gate')
const signature=()=>version(['gate','freeze'].map(n=>'mistvale-evolution-campaign-'+n+'.mjs'))
export function frozenGate(){
  const model=read(join(dir,'model.json')),summary=read(join(dir,'summary.json'))
  const {source,shared:policy}=core()
  assert.equal(source,summary.runtime)
  assert.equal(summary.source,signature())
  assert.equal(digest(policy),digest(model.shared))
  assert.equal(digest(model),summary.model)
  assert.deepEqual(model.gate,summary.fit.gate)
  return {model,summary,key:digest(summary)}
}
export async function freeze({verify=false}={}){
  const {source,shared:policy}=core()
  const {key}=await transfer({verify:true})
  const panel=controls(),book=read(join(location,'transfer','summary.json'))
  assert.equal(book.key,key)
  const rows=panel.input.tasks.map(t=>{
    const record=book.games[t.i]
    const {game}=panel.load(t)
    assert.equal(record.baseHash,game.hash)
    const pick=shared(policy)
    let f
    for(const [index,m] of game.menus.entries()){
      const j=pick(m.kind,m.plans)
      if(j){
        assert.equal(index,record.at)
        f=features(m.kind,m.plans,j)
        break
      }
    }
    assert.equal(!!f,record.at>=0)
    const {base,candidate,baseTimeout,candidateTimeout}=record
    return {map:t.i,base,candidate,baseTimeout,candidateTimeout,f}
  })
  const fit=selectMethod(rows),model={shared:policy,gate:fit.gate}
  const selected=rows.filter(t=>activate(model.gate,t.f))
  const summary={runtime:source,source:signature(),training:digest(book),model:digest(model),
    maps:rows.length,fit,active:selected.length,gained:selected.filter(t=>t.candidate&&!t.base).length,
    lost:selected.filter(t=>!t.candidate&&t.base).length}
  write(dir,'model',model,verify)
  write(dir,'summary',summary,verify)
  assert.deepEqual(frozenGate().model,model)
  return summary
}
if(import.meta.main){
  const {values}=parseArgs({options:{verify:{type:'boolean'}}})
  console.log(JSON.stringify(await freeze(values)))
}
