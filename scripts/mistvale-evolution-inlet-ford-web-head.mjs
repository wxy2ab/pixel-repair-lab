// Separate public-input parity check on the later SEARCH rows, only after
// the model ticket and the entire diagnostic panel have been sealed.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {readFileSync} from 'node:fs'
import {pathToFileURL} from 'node:url'
import {offline} from '../tests/mistvale-browser.mjs'
import {get,digest} from './mistvale-evolution-inlet-purse-data.mjs'
import {root,panel} from './mistvale-evolution-inlet-ford-fit.mjs'
import {pack} from './mistvale-evolution-inlet-ford-web.mjs'
import {save,cli} from './mistvale-evolution-inlet-purse-web.mjs'
const eq=assert.deepEqual
export async function check(verify=false){
  const {folder,receipt,key}=await pack(true)
  const plan=get(root,'plan'),ticket=get(root,'ticket'),summary=get(root,'summary')
  eq([plan.split,plan.test,ticket.plan,ticket.deploy,summary.ticket],
    ['search',[25,33],digest(plan),receipt.hash,digest(ticket)])
  const all=panel(25,33),test=get(root,'test')
  eq([digest(test),digest(all),all.length],[summary.rows,summary.source,243])
  eq(all.map(t=>[t.i,t.seat,t.terrain]),test.map(t=>[t.i,t.seat,t.terrain]))
  const cleanup=[],requests=[],expected=test.map(t=>t.routes.moveTuned)
  try{
    const page=await offline({after:f=>cleanup.push(f),skip:r=>{throw Error(r)}})
    page.on('request',r=>{if(!/^(file|blob|data):/.test(r.url()))requests.push(r.url())})
    page.on('requestfailed',r=>requests.push(r.url()))
    page.on('pageerror',e=>requests.push(e.message))
    await page.goto(pathToFileURL(join(folder,receipt.file)).href)
    await page.waitForFunction(()=>globalThis.MV?.board?.s&&MV.board.scale>0)
    eq(await page.evaluate(()=>navigator.onLine),false)
    eq(digest(await page.evaluate(()=>MV.v1313Model.weights.campaign)),receipt.hash)
    eq(await page.evaluate(rows=>rows.map(([x,z])=>MistvaleFord.decide(x,z)),all.map(t=>[t.x,t.z])),expected)
  }finally{for(const close of cleanup)await close()}
  eq(requests,[])
  const result={revision:digest(readFileSync(new URL(import.meta.url),'utf8')),bundle:key,split:'search',
    pages:plan.test,summary:digest(summary),expected:digest(expected),matched:all.length,requests:0,
    choices:Object.fromEntries([...Map.groupBy(expected,x=>x)].map(([k,r])=>[k,r.length]))}
  save(folder,'head-'+digest(result)+'.json',JSON.stringify(result,null,2)+'\n',verify)
  console.log(digest(result),result.matched,result.choices)
  return result
}
if(import.meta.main)await check(cli())
