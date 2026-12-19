// Chronological complete SEARCH panels. The challenger is committed for a
// complete page before revealing the results of any seat on that page.
import assert from 'node:assert/strict'
import {digest} from './mistvale-evolution-inlet-purse-data.mjs'
import {load} from './mistvale-evolution-inlet-shoal-study.mjs'
import {freeze,pages} from './mistvale-evolution-inlet-lance-routing-study.mjs'
import {pick} from './mistvale-evolution-inlet-shoal-player.mjs'
import {parameters} from './mistvale-evolution-inlet-shoal-release.mjs'
import {release} from './mistvale-evolution-inlet-ladder-arena-game.mjs'
import {arms} from './mistvale-evolution-inlet-lance-market-learn.mjs'
const eq=assert.deepEqual
export function* history(limit=9){
  const data=freeze(),weights=parameters(),seen=new Set()
  eq(digest(weights),release)
  function packet(tag,group,rows){
    const pairs=[]
    for(const t of rows){
      const {i,seat,c,x,terrain,results}=t
      if(!c.slots)continue
      if(!seat){assert.ok(!seen.has(terrain));seen.add(terrain)}
      assert.ok(seen.has(terrain)&&x)
      eq(Object.keys(results).sort(),arms.slice().sort())
      const incumbent=pick(weights,c)
      for(const y of Object.values(results)){
        eq([y.win,typeof y.timeout],[y.winner===seat,'boolean'])
        assert.ok(y.actions>0&&y.losses>=0&&y.rounds>0)
      }
      pairs.push({i,seat,terrain,view:{c,x,incumbent},results})
    }
    const maps=Map.groupBy(pairs,t=>t.terrain)
    eq([maps.size,pairs.length],[24,72])
    for(const rs of maps.values())eq(rs.map(t=>[t.i,t.seat]),Array.from({length:rs[0].view.c.n},(_,k)=>[rs[0].i,k]))
    return {tag,group,pairs,seal:digest(pairs)}
  }
  for(const [key,lo,hi] of [['train',184,200],['cal',201,204]]){
    const original=load(lo,hi)
    eq(digest(original),data.original[key])
    for(let i=lo;i<=hi;i++)yield packet('grid-'+i,key,original.slice((i-lo)*108,(i-lo+1)*108))
  }
  for(const {rows,views,page,source} of pages(data,limit)){
    const group=source==='grid'?'grid':page<=9?'series':'later'
    const records=rows.map((t,i)=>{
      eq([t.i,t.seat],[views[i].i,views[i].seat])
      return {...t,x:views[i].x}
    })
    yield packet(source+'-'+page,group,records)
  }
}
