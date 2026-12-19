import assert from 'node:assert/strict'
import {join} from 'node:path'
import {open} from './mistvale-v138-ffa.mjs'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {verified} from './mistvale-evolution-cairn-arena.mjs'
import {look,rounds,windowFor} from './mistvale-evolution-inlet-grid-view.mjs'
import {domain} from './mistvale-evolution-inlet-flow.mjs'
import {source} from './mistvale-evolution-inlet-grid.mjs'

// Replay only up to the first real decision of this seat in each window.
// The trajectory is a source of actions, never an input to look().
export function snapshots(mask,M,map,data,seats,windows){
  const game=open(map.config),out={}
  for(const seat of seats)out[seat]=Object.fromEntries(windows.map(k=>[k,null]))
  try{
    assert.deepEqual([game.s.rng>>>0,digest(M.mapOf(game.view()).tiles)],[data.combat,map.terrain])
    const last=Math.max(...windows.map(k=>rounds[k]))
    const seen=new Set()
    for(const [j,[seat,round,action]] of data.trace.entries()){
      if(round>last)break
      assert.deepEqual([game.side,game.s.round],[seat,round])
      const window=windows.find(k=>rounds[k]===round),key=seat+'/'+round
      if(window&&seats.includes(seat)&&!seen.has(key)){
        seen.add(key)
        const live=game.view()
        live.config.seed=0
        const player=mask.wrap(v=>({next(){return look(M,v,window)}}))
        const x=player(live).next(live)
        if(x)out[seat][window]={x,offset:j,prefix:digest(data.trace.slice(0,j))}
        if(seen.size===windows.length*seats.length)break
      }
      game.act(action)
    }
  }finally{game.dispose()}
  return out
}
export function artifact(stage,j,arm){
  const {plan,grid,dir}=stage,t=plan.tasks[j],map=plan.maps.find(m=>m.i===t.i)
  const {from,link}=t.items.find(q=>q.arm===arm)
  const key=link?plan.stamp.key:grid,folder=link?join(source,String(plan.index),key):dir
  const item=verified(folder,key,map,from==='base'?null:t.seat,from)
  if(link)assert.equal(link,item.link)
  return item
}
export function extract(M,mask,stage,rows){
  const out=[]
  for(const map of stage.plan.maps){
    const group=domain(map.config),windows=windowFor(group)
    const indices=map.seats.map(k=>rows.findIndex(t=>t.i===map.i&&t.seat===k))
    const b=artifact(stage,indices[0],'base')
    const primary=snapshots(mask,M,map,b.one.data,map.seats,windows.filter(w=>w!=='pursue'))
    for(const j of indices){
      const t=rows[j],v=primary[t.seat]
      if(windows.includes('pursue')){
        const r=artifact(stage,j,'raid')
        v.pursue=snapshots(mask,M,map,r.one.data,[t.seat],['pursue'])[t.seat].pursue
      }
      for(const arm of Object.keys(t.results)){
        const item=arm==='base'?b:artifact(stage,j,arm)
        assert.equal(item.link,t.links[arm])
        const {trace}=item.one.data
        for(const window of windows){
          const root=windows[0]===window
          if(!root&&!(window==='enlist'?['base','guild','line']:['raid','needle']).includes(arm))continue
          const q=v[window]
          if(q)assert.equal(digest(trace.slice(0,q.offset)),q.prefix,'Different past at '+window+' '+t.i+'/'+t.seat+'/'+arm)
          else{
            const ref=window==='pursue'?'raid':'base'
            assert.equal(t.results[arm].hash,t.results[ref].hash,'Unexpected intervention without '+window)
          }
        }
      }
      out.push({i:t.i,seat:t.seat,windows:v})
    }
  }
  return out
}
