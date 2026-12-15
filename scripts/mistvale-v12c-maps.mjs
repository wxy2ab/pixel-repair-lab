// Frozen before sampling. A test is one challenger on every possible seat.
// The extra sea fixtures never change the five opponent frequencies.
import {sha} from './mistvale-parallel.mjs'
import assert from 'node:assert/strict'
export const dir=new URL('../training/mistvale/q-v12c/',import.meta.url)
const pairs=[]
for(let a=0;a<6;a++)for(let b=a+1;b<6;b++)pairs.push([a,b])
const quotas=[[1,1],[1,1],[1,1],[2,1],[3,2],null]
const limits=([actions,trade]=[])=>actions?{townLimits:{actions,trade}}:{}
export const faction=(c,j)=>(c.races??[c.race,c.opponent])[j]

export function schedule(split){
  assert.ok(['train','test','baseline'].includes(split))
  const training=split==='train',shift=+!training,rows=[]
  const add=(pool,i,options)=>{
    const id=sha(['mistvale-c',training?'fit':'holdout',pool,i].join('/'))
    const seed=(training?150000000:180000000)+parseInt(id.slice(0,6),16)
    const config={seed,...options}
    for(let seat=0;seat<(config.sides??2);seat++)rows.push({pool,i,config,seat})
  }
  let index=0
  for(const [a,b] of pairs)for(let j=0;j<(training?6:4)+(a===4||b===4?4:0);j++){
    const s=a+b+shift
    const [race,opponent]=(j+s)%2?[a,b]:[b,a]
    const cap=j<2?0:(j+s)%4+2
    const size=3+((j+Math.floor(s/2))%2)
    add('duel',index++,{race,opponent,size,richness:1+(j+s)%3,
      fog:['all','all','partial','all','off','all'][(2*a+b+j+shift)%6],
      ...limits(quotas[cap]??[])})
  }
  for(const pool of ['triad','wide']){
    const blocks=pool==='triad'?(training?8:6):3
    for(let b=0;b<blocks;b++)for(let r=0;r<6;r++){
      const sides=pool==='triad'||b===0?3:4
      const order=[0,2,5,1,3,4]
      const races=Array.from({length:sides},(_,j)=>(r+order[(j+b+shift)%6])%6)
      const victory=pool==='triad'||b===2?'eliminate':'leaders'
      const city=(r+b+shift)%2===0
      const band=(r+2*b+shift)%6
      const fog=band===5?(sides===3&&b%2===1?'off':'partial'):'all'
      const cap=(r+4*b+shift)%6
      add(pool,b*6+r,{sides,races,race:races[0],victory,mode:city?'city':'war',fog,
        size:3+((Math.floor(r/2)+b+shift)%2),richness:1+(r+b+shift)%3,
        ...(city?{buildings:4+((b+r+1)%3),project:['off','either','beacon','trade'][(b+Math.floor(r/2)+shift)%4]}:{}),
        ...limits(quotas[cap]??[])})
    }
  }
  assert.equal(new Set(rows.map(r=>r.config.seed)).size,rows.filter(r=>!r.seat).length)
  return rows
}
