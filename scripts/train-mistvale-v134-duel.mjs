import {M,dir} from './mistvale-v133-runtime.mjs'
await import('../games/mistvale/v134-duel.js')
import {match} from './arena-mistvale-v13.mjs'
import {playFFA} from './mistvale-free-for-all.mjs'
import {batch,rows,output,sha,src} from './mistvale-parallel.mjs'
import {workerData} from 'node:worker_threads'
import assert from 'node:assert/strict'
import {maps} from './mistvale-v131-maps.mjs'
const file=new URL(import.meta.url),dest=new URL('../q-v134/duel/',dir)
const arms=workerData?workerData.split('/')[1].split(','):process.argv[2].split(',')
const dedicated=workerData?workerData.endsWith('/pair'):process.argv.includes('--pair')
const prefix=dedicated?'pair-':''
const srcg=dedicated?maps('dev',2,72,17000).map((c,i)=>{
  const race=(i%2+Math.floor(i/6))%2?4:1,seat=Math.floor(i/2)%2
  const races=[race,(race+1+(i%5))%6]
  if(seat)races.reverse()
  return {i,config:{...c,race:races[0],races,seed:1080000000+(i*3251087+1273613)%10000000},seat}
}):rows(new URL('dev/surge.jsonl',dir)).filter(t=>[1,4].includes(t.config.races[t.seat]))
const tasks=srcg.flatMap(({i,config,seat})=>arms.map(mode=>({i,config,seat,mode})))
function play({i,config,seat,mode}){
  const api=Object.assign(Object.create(M),{v13Turn:s=>mode==='base'?M.v133Turn(s):mode==='prior'?M.v131Turn(s):M.v134DuelPilot(s,mode)})
  return match({i,config,seat},{M:api,playFFA})
}
const summary=process.argv.includes('--summary')
if(summary)assert.equal(process.argv.at(-1),'--verify')
const result=summary?arms.flatMap(mode=>rows(new URL(prefix+mode+'.jsonl',dest))):await batch(file,'duel134/'+arms.join(',')+(dedicated?'/pair':''),tasks,play,process.argv[3])
const win=t=>t.result.winner===t.seat
if(result)for(const [k,mode] of arms.entries()){
 const games=summary?result.slice(k*srcg.length,(k+1)*srcg.length):result.filter((_,j)=>j%arms.length===k)
 const base=dedicated?(mode==='base'?games:rows(new URL(prefix+'base.jsonl',dest))):srcg
 const lines=games.map(t=>JSON.stringify(t)+'\n').join('')
 const scores={}
 for(const race of [4,1]){
   const pairs=games.map((g,i)=>({g,p:base[i]})).filter(({g})=>g.config.races[g.seat]===race)
   for(const {g,p} of pairs)assert.deepEqual([g.config,g.seat,g.openingHash],[p.config,p.seat,p.openingHash])
   const score=t=>({n:t.length,prior:t.filter(({p})=>win(p)).length,wins:t.filter(({g})=>win(g)).length})
   scores[race]=[score(pairs),...[2,3,4].map(n=>score(pairs.filter(({g})=>g.config.sides===n)))]
 }
 output(new URL(prefix+mode+'.jsonl',dest),lines)
 output(new URL(prefix+mode+'.json',dest),JSON.stringify({mode,sha:sha(lines),scores},null,2)+'\n')
 console.log(mode,JSON.stringify(scores))
}
