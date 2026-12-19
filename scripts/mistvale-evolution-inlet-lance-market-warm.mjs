import assert from 'node:assert/strict'
import {freeze,pages,pair} from './mistvale-evolution-inlet-lance-routing-study.mjs'
import {init,input,arms,teach,player} from './mistvale-evolution-inlet-lance-market-learn.mjs'
import {pick} from './mistvale-evolution-inlet-shoal-player.mjs'
import {parameters} from './mistvale-evolution-inlet-shoal-release.mjs'
import {release} from './mistvale-evolution-inlet-ladder-arena-game.mjs'
import {digest} from './mistvale-evolution-inlet-purse-data.mjs'

export function warm(){
  const data=freeze(),weights=parameters(),terrains=new Set(),seals=[]
  assert.equal(digest(weights),release)
  let state,labels=0,seats=0
  for(const {rows,views,seal} of pages(data,9)){
    seals.push(seal)
    for(const [j,t] of rows.entries()){
      const {c,terrain,results}=t
      if(!c.slots)continue
      if(!t.seat){assert.ok(!terrains.has(terrain));terrains.add(terrain)}
      assert.ok(terrains.has(terrain))
      const incumbent=pick(weights,c),b=results[incumbent]
      pair(data.model,t,views[j])
      const o=input(data.model,c,views[j].x,incumbent)
      state??=init(o.vector.base.length)
      for(const a of arms){
        const y=results[a]
        assert.deepEqual([y.win,typeof y.timeout],[y.winner===t.seat,'boolean'])
        if(a===incumbent)continue
        teach(state,o,a,b,y,.12)
        labels++
      }
      seats++
    }
  }
  assert.deepEqual([terrains.size,seats,labels,seals.length],[360,1080,4320,15])
  const stamp={release,source:digest(seals),model:digest(state),seats,labels,weight:.12}
  return {network:data.model,terrains,stamp,state}
}
if(import.meta.main){
  const {stamp,state}=warm()
  console.log(JSON.stringify(stamp),JSON.stringify(player(state)).length)
}
