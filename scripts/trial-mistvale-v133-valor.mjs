// Opening ablation. How soon should resources turn into promoted troops?
import {M,dir} from './mistvale-v133-runtime.mjs'
import {schedule} from './arena-mistvale-v133.mjs'
import {match} from './arena-mistvale-v13.mjs'
import {batch,output} from './mistvale-parallel.mjs'
import {playFFA} from './mistvale-free-for-all.mjs'
const {distance:d,stats}=M,{item,act,build,near}=M.v11Orders
export function valor(s){
  if(s.round>14)return
  const units=s.units.filter(u=>!u.side),chief=units.find(t=>t.type==='leader')
  if(!chief)return
  const training=units.filter(u=>!u.branch&&u.xp<stats(u).xp)
  const urgent=near(chief,s.units.filter(t=>t.side))<9
  let pick,best=0
  for(const a of units){
    let value=0
    for(const u of training)if(d(u,a)<=1)value+=1+(u.xp+8>=stats(u).xp?1:0)+(u===chief?.7:0)
    if(value>best){best=value;pick=a}
  }
  if(best>=(urgent?3:4.5)){
    if(M.usable(s,pick,'laurel'))return item(pick,'laurel')
    const a=act('craft','laurel')
    if(M.economy.quote(s,a))return a
  }
  if(M.townBlocked(s,'actions')||urgent&&s.round>6)return
  if(s.round<=10){
    for(const [t,n,b] of [['academy',1],['market',2],['capital',2],['sanctum',3,2],['capital',3],['academy',2],['mill',2,2]]){
      const a=build(s,t,n,b)
      if(a&&!['sell','buy'].includes(a.op))return a
    }
  }
}
function run(job){
  const api=Object.assign(Object.create(M),{v13Turn(s){
    const driver=M.v133Turn(s,{...M.v133Model,force:'line'})
    return {...driver,next:v=>valor(v)||driver.next(v)}
  }})
  return match(job,{M:api,playFFA})
}
const games=await batch(new URL(import.meta.url),'valor',schedule('dev',24),run,5)
if(games){
  output(new URL('dev/valor.jsonl',dir),games.map(g=>JSON.stringify(g)+'\n').join(''))
  console.log(games.length,games.filter(t=>t.result.winner===t.seat).length)
}
