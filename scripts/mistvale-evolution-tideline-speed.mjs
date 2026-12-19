// Independent, read-only benchmark for the already played #136 public V13.12
// training matches. Run each mode in a fresh process. Never creates receipts.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {createHash} from 'node:crypto'
import {parseArgs} from 'node:util'
const key='8c3cb11a1c822c54cf141f36936b34decc29a3fb45cf6eedb85731d9d971d076'
const home=new URL('../training/mistvale/evolution/tideline/base/'+key+'/',import.meta.url)
const read=name=>JSON.parse(readFileSync(new URL(name+'.json',home),'utf8'))
const digest=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex')
const plan=read('plan'),rows=read('rows'),summary=read('summary')
assert.deepEqual([digest(plan),summary.key,digest(rows),plan.split],[key,key,summary.hash,'search'])
const options={mode:{type:'string',default:'native'},maps:{type:'string',default:'4904'}}
const {values:{mode,maps}}=parseArgs({options})
const subset=plan.maps.filter(t=>t.index===136)
assert.equal(subset.length,36)
const tasks=maps==='all'?subset:maps.split(',').map(s=>subset.find(t=>t.i===Number(s)))
assert.ok(tasks.length&&tasks.every(t=>t?.config.seed>0&&t.config.seed<0x80000000))
assert.ok(['native','fast','ranks'].includes(mode))
assert.doesNotMatch([process.env.NODE_OPTIONS,...process.execArgv].join(' '),/mistvale-v13-fast/)
if(mode==='fast')assert.ok((await import('./mistvale-v13-fast.mjs')).enabled)
const {game}=await import('./mistvale-evolution-estuary-series.mjs')
const {runtime}=await import('./mistvale-evolution-runtime.mjs')
const {installKnownForts}=await import('./mistvale-evolution-known-forts.mjs')
const {observer}=await import('./mistvale-evolution-cairn-public.mjs')
const {installRankCache}=await import('./mistvale-evolution-rank-cache.mjs')
const M=runtime(),restore=installKnownForts(M),mask=observer(M)
const cache=mode==='native'?null:installRankCache(M)
let totalMs=0,totalCpu=0,n=0
try{
  for(const map of tasks){
    const row=rows.find(t=>t.i===map.i)
    const file=new URL('games/'+map.i+'-all-base.json.gz',home)
    const {request,link,one,receipt}=JSON.parse(gunzipSync(readFileSync(file)))
    assert.equal(request,digest([key,map.i,map.terrain,null,'base']))
    assert.equal(link,row.link)
    assert.equal(link,digest([request,one,receipt]))
    cache?.clear()
    const begin=performance.now(),cpu=process.cpuUsage()
    const fresh=game(M,mask,map,null,null)
    const {user,system}=process.cpuUsage(cpu),cpuMs=(user+system)/1000,wallMs=performance.now()-begin
    const d=fresh.data
    assert.equal(d.trace.length,row.actions)
    for(const [j,a] of d.trace.entries())assert.equal(JSON.stringify(a),JSON.stringify(one.data.trace[j]),'Different action '+map.i+'/'+j)
    assert.deepEqual([d.hash,d.hash,digest(fresh)],[one.data.hash,receipt.hash,digest(one)])
    totalMs+=wallMs;totalCpu+=cpuMs;n+=d.trace.length
    console.log(JSON.stringify({i:map.i,mode,players:map.players,fog:map.config.fog,rule:row.mode,
      commands:d.trace.length,hash:d.hash,wallMs:Math.round(wallMs),cpuMs:Math.round(cpuMs)}))
  }
  console.log(JSON.stringify({mode,n,maps:tasks.length,wallMs:Math.round(totalMs),cpuMs:Math.round(totalCpu)}))
}finally{cache?.uninstall();mask.close();restore()}
