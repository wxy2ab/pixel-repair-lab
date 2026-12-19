import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {parseArgs} from 'node:util'
import {isMainThread,workerData} from 'node:worker_threads'
import {lock} from './train-mistvale-v13-auto.mjs'
import {M} from './mistvale-v13-auto-search.mjs'
import {read,digest,save} from './mistvale-v13-auto-jobs.mjs'
import {batch} from './mistvale-parallel.mjs'
import {environment,version,packed,compress} from './mistvale-evolution-jobs.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {installRankCache} from './mistvale-evolution-rank-cache.mjs'
import {unresolved,base} from './mistvale-evolution-residual-input.mjs'
import {runMenu} from './mistvale-evolution-menu-trials.mjs'
import {withRecruit} from './mistvale-evolution-recruit-menu.mjs'

const dir=join(base,'recruit/river-45'),tag='recruit-search/'
const source=()=>digest([environment(),version(['parallel','v13-auto-jobs','v13-auto-planner',
  ...['budget','search','rescue','kernel','known-forts','rank-cache','sortie','openings',
    'explore','expeditions','confirm','residual-input','menu-trials','recruit-menu','recruit']
    .map(t=>'evolution-'+t)].map(t=>'mistvale-'+t+'.mjs'))])

if(workerData?.startsWith?.(tag)){
  const {key,until,verify}=JSON.parse(workerData.slice(tag.length))
  const inputs={4:unresolved(4),5:unresolved(5)}
  const cfg=read(join(dir,'config.json'))
  assert.equal(digest(cfg),key)
  assert.equal(cfg.source,source())
  for(const s of [4,5])assert.equal(cfg.inputs[s],inputs[s].hash)
  installKnownForts(M)
  if(!verify)installRankCache(M)
  await batch(new URL(import.meta.url),workerData,null,job=>{
    const {stage,i}=job,input=inputs[stage].load(i)
    let link=digest([key,job])
    function slot(n,generate){
      const file=join(dir,'games',stage+'-'+i,n+'.json.gz'),prev=link
      if(!existsSync(file)){
        assert.ok(!verify,'Missing '+file)
        const data=generate()
        link=digest([prev,data])
        compress(file,{prev,hash:link,data})
        return data
      }
      const item=packed(file)
      assert.equal(item.prev,prev)
      link=digest([prev,item.data])
      assert.equal(item.hash,link)
      return item.data
    }
    const result=runMenu(input,{kind:'draft',hook:withRecruit},slot,until,verify)
    return {...job,link,root:input.row.trace.length,...result}
  })
}

export async function recruit({threads=8,until=1,verify=false}={}){
  assert.ok(Number.isSafeInteger(threads)&&threads>=1&&threads<=16)
  assert.ok(Number.isSafeInteger(until)&&until>=1)
  const a=unresolved(4),b=unresolved(5),jobs=a.tasks.concat(b.tasks)
  const cfg={source:source(),inputs:{4:a.hash,5:b.hash},jobs},key=digest(cfg)
  const unlock=verify?()=>{}:lock(dir)
  function write(name,x){
    const file=join(dir,name+'.json')
    if(verify||existsSync(file))assert.equal(digest(read(file)),digest(x),'Changed '+file)
    else save(file,x)
  }
  try{
    write('config',cfg)
    const stamp=tag+JSON.stringify({key,until,verify})
    const games=await batch(new URL(import.meta.url),stamp,jobs,null,threads)
    const trials=games.flatMap(t=>t.trials),won=games.filter(t=>t.replayed)
    const report={key,until,maps:games.length,solved:won.map(t=>[t.stage,t.i]),wins:won.length,
      exhausted:games.filter(t=>!t.replayed&&t.available===t.trials.length).length,
      curve:Array.from({length:until},(_,i)=>won.filter(t=>t.trials.length<=i+1).length),
      attempts:trials.length,spent:trials.reduce((s,t)=>s+t.cost,0),
      duplicates:trials.filter(t=>t.duplicate).length,root:games.reduce((s,t)=>s+t.root,0),
      replayed:won.reduce((s,t)=>s+t.replayed,0)}
    write('until-'+until,{...report,games})
    return report
  }finally{unlock()}
}
if(isMainThread&&import.meta.main){
  const {values:v}=parseArgs({options:{threads:{type:'string'},until:{type:'string'},verify:{type:'boolean'}}})
  for(const k of ['threads','until'])if(v[k]!==undefined)v[k]=Number(v[k])
  console.log(await recruit(v))
}
