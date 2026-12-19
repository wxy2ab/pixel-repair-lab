// Read sealed SEARCH progress without importing the engine or reading any
// independent contest. The per-source counts intentionally do not add up.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync,readdirSync} from 'node:fs'
import {home,alive,get,digest} from './mistvale-evolution-inlet-purse-data.mjs'
import {journal,resume} from './mistvale-evolution-inlet-ground-index-follow.mjs'
const versions={
  "polish": "d6b69ef6a1f8d20af811fb266b263464d81623a2656a0c604edb4de5c0937f66",
  "pending-wave": "0041cb4ab9422852864b5182af6068d831b709a56262e7a3e39f3f8e4ed1ce18",
  "polish-branches": "d3add34df305f1bbc4173ed046db09981f861ef02915b325f2ca6924c1587506",
  "variety": "07bb9bea9c3973cd3d12dfb277e82bef8cc7b6458ba53d017a187b72ca11c1dc",
  "ground-play": "0e1a588b0e44bec1a9ff4b720d9f057d40ac1a2e5fa43d2c0e794a2e7996a297",
  "avenue-flow": "631cb81b6a51f35aa28c1fbd05d7d4777ba60757874647989cd363d07412eecc",
  "avenue-monitor": "0f277bd09659c0748313d7cb8e80b088c346aa9dca4eac621d6e1b5112d7c2a2"
}
function read(name,prefix){
  const dir=join(home,name,versions[name])
  const schema=get(dir,name==='avenue-monitor'?'schema':'plan')
  assert.deepEqual([schema.split,schema.revision],['search',versions[name]])
  const count=readdirSync(dir).filter(k=>k.startsWith(prefix+'-')&&k.endsWith('.json')).length
  const last=count?get(dir,prefix+'-'+count):null
  return {dir,count,last,active:alive(dir),complete:existsSync(join(dir,'summary.json'))}
}
export function status(){
  const jobs={},counts={}
  for(const name of Object.keys(versions)){
    const kind=name.startsWith('avenue-')?'closed':['variety','ground-play'].includes(name)?'map':'visit'
    const {count,active,complete,last}=read(name,kind)
    jobs[name]={active,complete,count}
    if(last?.totals)counts[name]=last.totals
  }
  const step=resume(),{key,cut,frames,totals,unresolved}=step.data.summary
  jobs.index={active:alive(journal),complete:step.done,count:step.step}
  const monitor=join(home,'avenue-monitor',versions['avenue-monitor'])
  const location={retrospective:{},forward:{}}
  let chain=digest(get(monitor,'plan'))
  for(let i=1;i<=jobs['avenue-monitor'].count;i++){
    const e=get(monitor,'closed-'+i),g=location[e.kind],s=e.stats
    assert.deepEqual([e.b,e.chain],[i,chain])
    chain=digest(e)
    for(const [k,n] of Object.entries({seats:s.n,contacts:s.contacts,original:s.original.top3,
      even:s.even.top3,learned:s.learned.top3}))g[k]=(g[k]??0)+n
  }
  return {jobs,counts,training:{key,cut,frames,totals,unresolved},topThreeWithinThree:location}
}
if(import.meta.main)console.log(JSON.stringify(status(),null,2))
