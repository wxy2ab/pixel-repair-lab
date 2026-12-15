// Unchanged V13.1 in every seat. One deterministic replay per unique map
// suffices, since swapping two identical controllers changes no orders.
import {batch,output,rows,sha,src} from './mistvale-parallel.mjs'
import {schedule,dir} from './arena-mistvale-v134.mjs'
import {match} from './arena-mistvale-v13.mjs'
import {playFFA} from './mistvale-free-for-all.mjs'
import {M} from './mistvale-v133-runtime.mjs'
import assert from 'node:assert/strict'
const all=['head','replay'].flatMap(split=>schedule(split).filter(t=>!t.seat).map(t=>({...t,split})))
const api=Object.assign(Object.create(M),{v13Turn:M.v131Turn,v12dTurn:M.v131Turn})
const file=new URL('control.jsonl',dir)
const check=process.argv.includes('--summary')
if(check)assert.equal(process.argv.at(-1),'--verify')
const games=check?rows(file):await batch(new URL(import.meta.url),'v134control',all,
  job=>match(job,{M:api,playFFA}),+process.argv[2])
if(games){
  assert.equal(games.length,all.length)
  for(const [j,{i,config,seat,split}] of games.entries())assert.deepEqual({i,config,seat,split},all[j])
  const encoded=games.map(t=>JSON.stringify(t)+'\n').join('')
  output(file,encoded)
  const panels={sha:sha(src(file))}
  for(const name of ['head','replay']){
    const data=games.filter(t=>t.split===name)
    const prior=rows(new URL(name==='head'?'head/v133.jsonl':'../q-v133/head/final.jsonl',dir))
    const bySeed=new Map(data.map(t=>[t.config.seed,t]))
    for(const t of prior){
      const p=bySeed.get(t.config.seed)
      assert.equal(p.openingHash,t.openingHash)
      assert.equal(p.terrainHash,t.terrainHash)
      assert.deepEqual(p.config,t.config)
      assert.ok(p.result.winner!==null||p.result.reason==='timeout')
    }
    const timeout=data.filter(t=>t.result.reason==='timeout')
    panels[name]={maps:data.length,timeoutMaps:timeout.length,
      games:prior.length,timeoutSeats:timeout.reduce((s,t)=>s+t.config.sides,0),winningSeats:data.length-timeout.length}
  }
  output(new URL('control.json',dir),JSON.stringify(panels,null,2)+'\n')
  console.log(panels)
}
