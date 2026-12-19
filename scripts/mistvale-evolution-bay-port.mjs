// Browser equivalence of the frozen, automatic policy. Fixtures come only
// from the search archive. No branch is forced in either portable copy.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {join} from 'node:path'
import {pathToFileURL} from 'node:url'
import {Script} from 'node:vm'
import {offline} from '../tests/mistvale-browser.mjs'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {native} from './mistvale-evolution-toll-eval-control.mjs'
import {parameters} from './mistvale-evolution-detach-port.mjs'
import {data,load} from './mistvale-evolution-bay-data.mjs'
import {direct,pick,catalog,deferred} from './mistvale-evolution-bay-policy.mjs'
import {compare,twin} from './mistvale-evolution-bay-port-browser.mjs'
import {file,exportTrial,selector} from './mistvale-evolution-bay-port-core.mjs'

import {home} from './mistvale-evolution-bay-complete.mjs'
import {get} from './mistvale-evolution-pivot-source.mjs'
import {parseArgs} from 'node:util'

export function candidate(key,variant='conditional'){
  assert.match(key,/^[a-f0-9]{64}$/)
  assert.ok(['conditional','format'].includes(variant))
  const dir=join(home,'models',key),plan=get(dir,'plan'),summary=get(dir,'summary')
  const policies=get(dir,'policies'),weights=parameters(),policy=policies[variant]
  assert.deepEqual([key,key,plan.weights],[digest(plan),summary.key,digest(weights)])
  for(const item of ['policies','blocks','held']){
    assert.equal(summary[item],digest(item==='policies'?policies:get(dir,item)))
  }
  assert.equal(policy.kind,'bay-1')
  assert.ok([1,4].includes(policy.round))
  const {keys,arms,means,inverse,bias}=policy.model
  assert.deepEqual(arms,policy.round===1?catalog:deferred)
  assert.equal(arms.length,bias.length)
  const row=load(plan.first)
  assert.equal(plan.features,row.revision)
  const features=Object.keys(row.rows[0].one)
  assert.equal(new Set(keys).size,keys.length)
  assert.ok(keys.length&&keys.every(k=>features.includes(k)))
  if(variant==='conditional')assert.deepEqual(keys,features)
  assert.ok(means.length===keys.length&&inverse.length===keys.length)
  assert.ok([...means,...inverse,...bias,policy.model.floor].every(Number.isFinite))
  const source={key,variant,last:plan.last,policies:summary.policies}
  return {weights:{...weights,policy},selector,source}
}

const revision=version([import.meta.url,'../tests/mistvale-browser.mjs',
  ...['bay-port-core','bay-port-browser','bay-policy','bay-data','harbor-port-browser','sentinel-browser',
    'beacon-browser','council-browser','runtime','known-forts'].map(n=>'mistvale-evolution-'+n+'.mjs')])

export function samples({shared,intent,policy}){
  assert.equal(policy.kind,'bay-1')
  assert.ok([1,4].includes(policy.round))
  assert.deepEqual(policy.model.arms,policy.round===1?catalog:deferred)
  const field=policy.round===1?'one':'four'
  const pool=[]
  for(let i=43;i<=51;i++){
    const db=data(i),batch=load(i)
    assert.equal(db.key,batch.key)
    assert.equal(db.weights,digest({intent,shared}))
    assert.equal(db.weights,batch.weights)
    for(const row of batch.rows){
      if(!row[field])continue
      const name=pick(policy.model,row[field]),map=db.maps.find(t=>t.i===row.i)
      const tags=['mode/'+map.config.mode,'players/'+row.players,'fog/'+map.config.fog,'policy/'+name]
      pool.push({row,map,name,db,tags})
    }
  }
  // Cover every natural dispatch, player count and visibility condition.
  // Selection does not depend on winner, game length or any later action.
  const covered=new Set(),selected=[]
  while(pool.length){
    const count=t=>t.tags.filter(tag=>!covered.has(tag)).length
    pool.sort((a,b)=>count(b)-count(a))
    const first=pool.shift()
    if(!count(first))break
    const {row,map,name,db,tags}=first
    const {seat}=row,{one:game,link}=db.load(map,seat,name)
    assert.equal(link,row.links[name])
    assert.equal(game.data.hash,row.results[name].hash)
    assert.deepEqual(game.data.repairs,[])
    selected.push({map,game,key:db.key,seat,name,link,expected:digest(row[field])})
    for(const tag of tags)covered.add(tag)
  }
  assert.equal(new Set(selected.map(t=>t.map.config.sides)).size,3)
  assert.equal(new Set(selected.map(t=>t.map.config.fog)).size,3)
  return selected
}

export async function check(pack,verify=false){
  assert.doesNotMatch([process.env.NODE_OPTIONS,...process.execArgv].join(' '),/mistvale-v13-fast/)
  const {folder,key,receipt,weights}=pack
  const js=readFileSync(join(folder,'bay.js'),'utf8')
  const api=new Script(js+'\n;MistvaleBay',{filename:'bay.js'}).runInNewContext({})
  // Exercise the actual embedded defaults, never any externally supplied
  // parameters or per-game decisions.
  const embedded={driver:(M,ctx,_,record)=>api.driver(M,ctx,undefined,record)}
  const trials=samples(weights),M=native(),undo=installKnownForts(M),cleanup=[],rows=[],requests=[]
  try{
    const page=await offline({after:f=>cleanup.push(f),skip:reason=>{throw Error(reason)}})
    page.setDefaultTimeout(120000)
    page.setDefaultNavigationTimeout(120000)
    page.on('request',r=>{if(!/^(file|data|blob):/.test(r.url()))requests.push(r.url())})
    await page.goto(pathToFileURL(join(folder,file)).href)
    await page.waitForFunction(()=>globalThis.MV?.board?.s&&MV.board.scale>0)
    assert.equal(await page.evaluate(()=>navigator.onLine),false)
    assert.equal(await page.locator('meta[name="mistvale-bay-model"]').getAttribute('content'),receipt.hash)
    assert.equal(digest(await page.evaluate(()=>MV.v1313Model.weights.campaign)),receipt.hash)
    const maskedPage=await twin(page,receipt.hash,requests)
    for(const t of trials){
      const row=await compare(page,M,weights,t,embedded,direct,maskedPage)
      assert.equal(row.features[weights.policy.round],t.expected)
      console.log(row.i,row.seat,row.name,row.round,row.orders,row.decisions,row.publicOnly)
      rows.push(row)
    }
    assert.equal(digest(await maskedPage.evaluate(()=>MV.v1313Model.weights.campaign)),receipt.hash)
    assert.equal(digest(await page.evaluate(()=>MV.v1313Model.weights.campaign)),receipt.hash)
  }finally{
    undo()
    for(const close of cleanup)await close()
  }
  assert.deepEqual(requests,[])
  const summary={revision,key,promotion:false,requests:requests.length,orders:rows.reduce((s,t)=>s+t.orders,0),rows}
  write(folder,'browser-'+revision,summary,verify)
  console.log(folder,revision,summary.orders)
  return summary
}

if(import.meta.main){
  const {positionals,values}=parseArgs({allowPositionals:true,options:{verify:{type:'boolean'},
    variant:{type:'string',default:'conditional'},browser:{type:'boolean'}}})
  assert.equal(positionals.length,1,'Supply the frozen model key')
  const model=candidate(positionals[0],values.variant)
  const pack=exportTrial(model,!!values.verify)
  console.log(pack.folder,pack.receipt)
  if(values.browser)await check(pack,!!values.verify)
}
