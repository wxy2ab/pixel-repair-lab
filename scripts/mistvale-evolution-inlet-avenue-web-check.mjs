// The verifier alone opens training archives. No action sequence, actual
// contact location, seed, label, or fallback search plan goes to the page.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {Script} from 'node:vm'
import {chromium} from '@playwright/test'
import {open} from './mistvale-v138-ffa.mjs'
import {M} from './mistvale-free-for-all.mjs'
import {get,digest,home,grid,save} from './mistvale-evolution-inlet-purse-data.mjs'
import {observations,origin as supply} from './mistvale-evolution-inlet-supply-web-origin.mjs'
import {starts} from './mistvale-evolution-inlet-avenue-sites.mjs'
import {project} from './mistvale-evolution-inlet-avenue-web-client.mjs'
import {fit,aim,origin,pack,distribution} from './mistvale-evolution-inlet-avenue-web.mjs'

const source=join(home,'avenue-data','a357b6c21f72182e1faf9e939ebc9d7bf050ef74a26b26fb7194c55441b288d7')
const audit=join(home,'avenue-audit','6f075d56cd5c18be55b6ef18a2fb430b23a91d4d438c0ddfcf0841bc495b1496')
export function panel(){
  const original=observations(),spec=get(source,'plan'),stamp=get(source,'summary')
  const inspected=get(audit,'plan'),receipt=get(audit,'summary')
  assert.deepEqual([spec.split,inspected.split,spec.source,stamp.plan,inspected.source,receipt.plan,digest(receipt)],
    ['search','search',get(join(home,'supply-fit',supply.series),'plan').seal,
      digest(spec),digest(stamp),digest(inspected),origin.source])
  const report=get(join(fit,'replay'),'report'),choices=get(join(fit,'replay'),'choices')
  const goals=get(aim,'replay')
  assert.deepEqual([digest(report),digest(choices),digest(goals),choices.length,goals.length],
    [get(fit,'summary').replay,report.choices,get(aim,'summary').replay.hash,432,432])
  const inputs=[],expected=[],counts={base:0,guild:0,line:0}
  const terrain=new Set()
  for(let index=205;index<=210;index++){
    const name='batch-'+index,base=get(grid,name)
    const plan=get(join(grid,String(index),base.grid),'plan')
    const data=get(source,name),labels=get(audit,name)
    assert.deepEqual([digest(plan),plan.config.split,digest(data),digest(labels),data.index,labels.index],
      [base.grid,'search',stamp.pages[index-184],receipt.pages[index-184],index,index])
    const fields=new Map()
    for(const [j,t] of original.filter(r=>r.index===index).entries()){
      const {i,seat}=t,n=inputs.length,decision=choices[n],objective=goals[n]
      assert.deepEqual([decision.i,decision.seat],[i,seat])
      if(!fields.has(i)){
        const map=plan.maps.find(m=>m.i===i),g=open(map.config)
        try{
          // Rebuild just the initial public leader spawns, never the match.
          const board=M.mapOf(g.view())
          assert.deepEqual([g.side,digest(board.tiles),map.terrain],[0,t.terrain,t.terrain])
          fields.set(i,map.seats.map(k=>starts(M,board,k)))
          terrain.add(map.terrain)
        }finally{g.dispose()}
      }
      const {zone,intent}=labels.data[j]
      assert.deepEqual(zone,objective.options.original)
      const input=project({...t.input,avenue:data.data[j],intent,zone,field:fields.get(i)[seat]})
      const arm=decision.live.guarded
      assert.ok(Object.hasOwn(counts,arm))
      counts[arm]++
      expected.push({arm,chance:decision.chance,intent:objective.p,sites:objective.options.full})
      inputs.push(input)
    }
  }
  assert.deepEqual([inputs.length,terrain.size,counts],[432,144,{base:372,guild:40,line:20}])
  assert.doesNotMatch(JSON.stringify(inputs),/"(?:seed|rng|i|seat|index|hash|offset|prefix|attack|results|orders|units|winner|timeout|losses|actionsTaken|base|retry|search)":/)
  return {inputs,expected,counts,maps:terrain.size}
}
async function launch(){
  for(const channel of [undefined,'chrome','msedge']){
    try{return await chromium.launch({channel,headless:true,args:['--disable-background-networking']})}
    catch(e){if(!/executable doesn't exist|distribution .* is not found/i.test(e.message))throw e}
  }
  throw Error('Local Chromium, Chrome or Edge required to verify the offline client')
}
const json=x=>JSON.parse(JSON.stringify(x))
function equality(predictions,expected){
  assert.equal(predictions.length,expected.length)
  for(const [j,p] of predictions.entries())assert.deepEqual(p,expected[j],'Avenue differs on position '+j)
}
export async function browser(js,inputs,expected){
  const engine=await launch()
  try{
    const context=await engine.newContext({offline:true,serviceWorkers:'block'})
    const attempts=[],errors=[]
    context.on('request',r=>attempts.push(r.url()))
    await context.route('**/*',r=>r.abort())
    const page=await context.newPage()
    page.on('pageerror',e=>errors.push(e.message))
    await page.setContent('<meta http-equiv="Content-Security-Policy" content="default-src \'none\'; script-src \'unsafe-inline\'; connect-src \'none\'">')
    await page.addScriptTag({content:js})
    const result=await page.evaluate(values=>{
      const api=globalThis.MistvaleAvenue
      const predictions=values.map(t=>api.decide(t))
      return {online:navigator.onLine,globals:['process','require','module','Buffer'].filter(k=>k in globalThis),
        exports:Object.keys(api).sort(),predictions}
    },inputs)
    assert.deepEqual([result.online,result.globals,result.exports,attempts,errors],[false,[],['decide','schema'],[],[]])
    equality(json(result.predictions),expected)
    return {offline:true,nodeGlobals:0,requests:0,errors:0}
  }finally{await engine.close()}
}
export async function run(verify=false){
  const {js,hash,sources,bytes}=await pack(verify)
  const {inputs,expected,counts,maps}=panel()
  const code=new Script(js+'\n;globalThis.MistvaleAvenue')
  const api=code.runInNewContext(Object.create(null),{contextCodeGeneration:{strings:false,wasm:false}})
  equality(json(inputs.map(q=>api.decide(q))),expected)
  const offline=await browser(js,inputs,expected)
  const summary={hash,bytes,sources,weights:origin.weights,candidate:'guarded',automatic:false,
    split:'search',range:[205,210],maps,positions:inputs.length,counts,
    chanceChecks:inputs.length,intentChecks:3*inputs.length,siteLists:inputs.length,
    sites:expected.reduce((n,t)=>n+t.sites.length,0),matches:inputs.length,...offline}
  save(distribution,'verification',summary,verify)
  return summary
}
if(import.meta.main)console.log(JSON.stringify(await run(process.argv.includes('--verify'))))
