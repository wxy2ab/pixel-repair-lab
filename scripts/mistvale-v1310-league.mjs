import assert from 'node:assert/strict'
import {races,rng,sample} from './mistvale-v138-maps.mjs'

export const sets={head:12,transfer:12}
export const opponent=key=>key==='head'?'v139':'v135'
export const hard=c=>c.size===4&&c.fog==='all'&&c.victory==='eliminate'&&
  ['actions','trade','train','build','craft'].every(k=>c.townLimits?.[k]===1)

// Two six-map rotations per player count. Reverse seat order on the
// return leg. The extra hard seats in duels compensate for four-way draws.
export function schedule(key){
  assert.ok(Object.hasOwn(sets,key))
  const deck=rng(['foresight1310/league',key]).shuffle(races)
  const jobs=[]
  for(const sides of [2,3,4]){
    let draw=0
    for(let i=0;i<sets[key];i++){
      const team=Array.from({length:sides},(_,j)=>deck[(i+(i<6?j:sides-1-j))%6])
      const stress=i%3===Number(sides===2)+Number(i>=6)
      const mode=i%2?'city':'war'
      let c
      do{
        c=sample('foresight1310/league/'+key+'/'+sides,draw++).config
      }while(c.mode!==mode||!stress&&hard(c))
      Object.assign(c,{sides,races:team,race:team[0]})
      if(stress)Object.assign(c,{size:4,fog:'all',victory:'eliminate',
        townLimits:{actions:1,trade:1,build:1,train:1,craft:1}})
      for(let seat=0;seat<sides;seat++)jobs.push({i,config:c,seat})
    }
  }
  return jobs
}
