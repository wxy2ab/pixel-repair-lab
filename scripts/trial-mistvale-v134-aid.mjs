// Keep the parent turn and all resource budgets intact after opening support.
import {M} from './mistvale-v133-runtime.mjs'
import {playFFA} from './mistvale-free-for-all.mjs'
import {match} from './arena-mistvale-v13.mjs'
import {schedule,dir} from './arena-mistvale-v134.mjs'
import {batch,output,sha,src,rows} from './mistvale-parallel.mjs'
import assert from 'node:assert/strict'
const file=new URL(import.meta.url)
const path=k=>new URL('league/'+k,dir)
await import(path('aid.js'))
const digest=sha(src(path('aid.js')))
function play(job){
  const spells={}
  const api=Object.assign(Object.create(M),{v12dTurn:s=>M.v131Turn(s),v13Turn(s){
    const driver=M.v133Turn(s)
    let open=true
    return {...driver,next(live){
      if(open){
        const cast=M.v134Aid(live)
        if(cast){
          spells[cast.skill]=(spells[cast.skill]??0)+1
          return cast
        }
        open=false
      }
      return driver.next(live)
    }}
  }})
  return {...match(job,{M:api,playFFA}),spells}
}
const summary=process.argv.includes('--summary')
if(summary)assert.equal(process.argv.at(-1),'--verify')
const data=summary?rows(path('aid.jsonl')):await batch(file,'aid/'+digest,schedule('league'),play,3)
if(data){
  const base=rows(path('v133.jsonl'))
  const won=t=>t.result.winner===t.seat
  const timeout=t=>t.result.reason==='timeout'
  assert.equal(base.length,data.length)
  const spells={}
  for(const [i,r] of data.entries()){
    for(const key of ['seat','config','terrainHash','openingHash'])assert.deepEqual(r[key],base[i][key])
    for(const [id,n] of Object.entries(r.spells))spells[id]=(spells[id]??0)+n
    if(!Object.keys(r.spells).length)assert.equal(r.actionsSHA256,base[i].actionsSHA256)
  }
  const encoded=data.map(t=>JSON.stringify(t)+'\n').join('')
  const report={digest,sha:sha(encoded),games:data.length,spells,
    gamesChanged:data.filter(r=>Object.keys(r.spells).length).length,
    won:data.filter(won).length,prior:base.filter(won).length,
    gained:data.filter((g,i)=>won(g)&&!won(base[i])).length,
    lost:data.filter((g,i)=>!won(g)&&won(base[i])).length,
    timeouts:data.filter(timeout).length,priorTimeouts:base.filter(timeout).length}
  output(path('aid.jsonl'),encoded)
  output(path('aid.json'),JSON.stringify(report,null,2)+'\n')
  console.log(report)
}
