// Separate diagnostic process. Never imported by the router or training.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {parseArgs} from 'node:util'
import {digest,read} from './mistvale-v13-auto-jobs.mjs'
import {root,version} from './mistvale-evolution-jobs.mjs'
import {identity} from './mistvale-evolution-runtime.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'

const dir=join(root,'training/mistvale/evolution')
const get=f=>read(join(dir,f+'.json'))
function training(through){
  const rows=[],identities=new Map()
  let previous=null,active=0
  const {baseline}=get('river/config')
  let champion=baseline
  for(let n=1;n<=through;n++){
    const base='river/stage-'+String(n).padStart(6,'0')+'/'
    const s=get(base+'summary'),model=get(base+'model')
    assert.equal(s.stage,n)
    if(previous)assert.equal(s.hashes.prev,previous)
    previous=digest(s)
    assert.equal(s.hashes.model,digest(model))
    if(s.planner.test?.promote)active=n
    if(s.promote)champion=model
    assert.equal(s.planner.active,active)
    assert.equal(s.champion,champion.stage)
    const key=digest(identity(model))
    const list=identities.get(key)??[]
    list.push(n)
    identities.set(key,list)
    const {maps,originalWins,revisedWins,wins,timeouts,reason,promote,programAccepted,deltaCI}=s
    assert.deepEqual(wins,[s.gate.base.wins,s.gate.candidate.wins])
    rows.push({n,key,maps,originalWins,revisedWins,wins,timeouts,reason,promote,programAccepted,deltaCI,
      admittedMaps:s.evalMaps,gained:s.gate.gained,lost:s.gate.lost,
      planner:active,experiment:s.experiment?.family??null,patch:s.experiment?.selected??false})
  }
  const aggregate=rs=>{
    const sum=fn=>rs.reduce((s,r)=>s+Number(fn(r)),0)
    return {stages:rs.length,maps:sum(t=>t.maps),originalWins:sum(t=>t.originalWins),
      revisedWins:sum(t=>t.revisedWins),admittedMaps:sum(t=>t.admittedMaps),
      wins:[0,1].map(i=>sum(t=>t.wins[i])),timeouts:[0,1].map(i=>sum(t=>t.timeouts[i])),
      rescued:sum(t=>t.gained),lost:sum(t=>t.lost),
      reasons:Object.fromEntries([...Map.groupBy(rs,t=>t.reason)].map(([k,v])=>[k,v.length])),
      accepted:rs.filter(t=>t.promote).map(t=>t.n),plannerAccepted:rs.filter(t=>t.planner===t.n).map(t=>t.n),
      programs:rs.filter(t=>t.programAccepted).map(t=>t.n),
      alternatives:rs.filter(t=>t.experiment).length,patches:rs.filter(t=>t.patch).map(t=>t.n)}
  }
  return {through,tip:previous,champion:digest(champion),baseline:digest(baseline),active,
    distinct:identities.size,matched:[...identities.values()].filter(t=>t.length>1),
    all:aggregate(rows),last10:aggregate(rows.slice(-10)),last3:aggregate(rows.slice(-3)),rows}
}
// Published summary metrics only. The experiment does not open a single
// arena map, seat, trajectory, exclusion manifest or raw blind-test label.
function published(){
  return [
    ['panel-0/trial','47fa70b3a60f95386d77eaa76e5cd35eba91f0f0203140cda1b4650971faea8c','toll'],
    ['panel-1/return','fc84402a97540b3e74eb829f773f2dffb0cc95627d4fd321f121f72f298123a5','back']
  ].map(([path,key,name])=>{
    const summary=get('toll-eval/'+path+'/'+key+'/summary')
    assert.equal(summary.key,key)
    const {all,byPlayers}=(summary.all??summary).play
    assert.equal(all.games,216)
    assert.equal(all.maps,72)
    const group=v=>({games:v.games,maps:v.maps,wins:[v.arms.base.wins,v.arms[name].wins],
      timeouts:[v.arms.base.timeouts,v.arms[name].timeouts],...v.pairs[name+'VsBase']})
    return {name,key,hash:digest(summary),all:group(all),
      byPlayers:Object.fromEntries([2,3,4].map(n=>[n,group(byPlayers[n])]))}
  })
}
export function audit({through=39,verify=false}={}){
  assert.ok(Number.isSafeInteger(through)&&through>=1)
  const data={version:version([import.meta.url]),river:training(through),publicReports:published()}
  const key=digest(data)
  write(join(dir,'harbor-river/audit',key),'result',data,verify)
  return {key,all:data.river.all,matched:data.river.matched,panels:data.publicReports.map(t=>t.all)}
}
if(import.meta.main){
  const {values:v}=parseArgs({options:{through:{type:'string',default:'39'},verify:{type:'boolean'}}})
  console.log(JSON.stringify(audit({...v,through:Number(v.through)})))
}
