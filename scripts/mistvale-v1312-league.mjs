import assert from 'node:assert/strict'
import {races,rng,sample} from './mistvale-v138-maps.mjs'

export const sets={head:8,transfer:8}
export const opponent=key=>key==='head'?'v1311':'v1310'
export const hard=c=>c.size===4&&c.fog==='all'&&c.victory==='eliminate'&&
  ['actions','trade','train','build','craft'].every(k=>c.townLimits?.[k]===1)

// The first six maps rotate every faction through every seat once. In
// the two extra maps the duels and four-player rosters are complements.
// The triples compensate for the odd seat left over in each normal trio.
// Each faction gets six war and six city seats, three under strict limits.
const extra={
  2:[[0,3],[1,4]],
  3:[[1,3,5],[0,2,4]],
  4:[[1,2,4,5],[0,2,3,5]]
}
export function schedule(key){
  assert.ok(Object.hasOwn(sets,key))
  const stream='v1312-heldout/'+key
  const deck=rng(stream).shuffle(races),jobs=[]
  for(const sides of [2,3,4]){
    const {shuffle}=rng([stream,sides,'rotation'])
    const order=shuffle(Array.from({length:sides},(_,j)=>j))
    const even=shuffle([0,2,4]),odd=shuffle([1,3,5])
    // Avoid drawing the same three opposing pairs in both directions.
    if(sides===2&&Math.abs(even[0]-odd[0])===3)odd.push(odd.shift())
    const offsets=even.flatMap((x,i)=>[x,odd[i]])
    let draw=0
    for(let i=0;i<sets[key];i++){
      const team=order.map(j=>deck[i<6?(i+offsets[j])%6:extra[sides][i-6][j]])
      const mode=i%2?'city':'war'
      let c
      do{
        c=sample(stream+'/'+sides,draw++).config
      }while(c.mode!==mode)
      Object.assign(c,{sides,races:team,race:team[0]})
      if(i>=6)Object.assign(c,{size:4,fog:'all',victory:'eliminate',
        townLimits:{actions:1,trade:1,build:1,train:1,craft:1}})
      else{
        c.fog=['off','partial','all'][(i+sides)%3]
        c.victory=Math.floor(i/2)===sides%3?'eliminate':'leaders'
        assert.ok(!hard(c))
      }
      for(let seat=0;seat<sides;seat++)jobs.push({i,config:c,seat})
    }
  }
  return jobs
}

