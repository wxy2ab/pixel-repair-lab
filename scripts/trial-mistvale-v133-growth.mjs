// Paired development arm. Keep the same driver alive across all free orders.
import {M} from './mistvale-v131-runtime.mjs'
import {playFFA} from './mistvale-free-for-all.mjs'
import {match} from './arena-mistvale-v13.mjs'
import {schedule} from './arena-mistvale-v133.mjs'
import {batch,output,sha,src} from './mistvale-parallel.mjs'
await import('../games/mistvale/v133-growth.js')
const file=new URL(import.meta.url)
const dir=new URL('../training/mistvale/q-v133/dev/',file)
const digest=sha(src(new URL('../games/mistvale/v133-growth.js',file)))
function play(job){
  const growth={bond:0,levelHero:0,talent:0}
  const api=Object.assign(Object.create(M),{v13Turn(s){
    const driver=M.v131Turn(s)
    return {...driver,next(live){
      const free=M.v133Growth(live)
      if(free){growth[free.kind]++;return free}
      return driver.next(live)
    }}
  }})
  const result=match(job,{M:api,playFFA})
  const changes=Object.values(growth).reduce((a,b)=>a+b)
  return {...result,growth,changes,pairs:0,forecast:0}
}
const data=await batch(file,'growth/'+digest,schedule('dev',24),play,3)
if(data){
  const lines=data.map(row=>JSON.stringify(row)+'\n').join('')
  const wins=data.filter(g=>g.result.winner===g.seat).length
  const commands=Object.fromEntries(['bond','levelHero','talent'].map(k=>[k,data.reduce((n,t)=>n+t.growth[k],0)]))
  output(new URL('growth.jsonl',dir),lines)
  console.log({games:data.length,wins,commands,sha:sha(lines),digest})
}
