// Experimental, synchronous SEARCH observer for the current single-layer
// FFA runtime. Do not leave memoized entry points installed during act(),
// settlement, the native replay check, or outside the protected observer.
import assert from 'node:assert/strict'
import {installRankCache} from './mistvale-evolution-rank-cache.mjs'
import {protectedView} from './mistvale-evolution-inlet-sight.mjs'

const reserved=new WeakSet()
export const modes=['native','ranks','compact']
export function scope(M,mode){
  assert.ok(mode==='ranks'||mode==='compact')
  assert.ok(!reserved.has(M),'A decision cache is already installed')
  const {stats,heroStats,heroPassive,heroPower,explored}=M
  const original={stats,heroStats,heroPassive,heroPower,explored}
  const ordinary=u=>u&&!u.hero&&u.type!=='leader'&&!u.perks&&!u.bookLord&&!u.tideLord
  const plain=heroPassive(null)
  assert.ok(Object.isFrozen(plain))
  const counts={decisions:0,bare:0,passive:0,cell:0}
  const cache=installRankCache(M)
  const memo={stats:M.stats,heroStats:M.heroStats}
  Object.assign(M,original)
  let live=null,w=0,h=0,closed=false
  reserved.add(M)
  const compact={
    ...memo,
    stats(u){
      // No hero, training, equipment or perks. The ordinary stats path
      // returns exactly this baseRank reference, including its faction.
      if(ordinary(u)&&!u.training&&!u.gear){counts.bare++;return M.baseRank(u)}
      return memo.stats(u)
    },
    heroPower(u){return ordinary(u)?0:heroPower(u)},
    heroPassive(u){
      if(u?.hero?.origin===undefined){counts.passive++;return plain}
      return heroPassive(u)
    },
    explored(s,p){
      // Native fog.js:64. Never reuse a map, terrain, or a previous mask.
      // Preview boards have a separate mapFor(s) and always stay native.
      const mask=s===live&&w>0&&s.fog?.[0]
      if(!mask||!p||(p.z??0)!==0)return explored(s,p)
      counts.cell++
      return p.x>=0&&p.x<w&&p.y>=0&&p.y<h&&mask[p.y*w+p.x]==='0'
    }
  }
  const selected=mode==='compact'?compact:memo
  function call(v,fn){
    if(closed||live||!v.ffaId||v.side!==0||v.config.seed!==0)throw Error('Invalid protected FFA decision')
    if(M.stats!==stats||M.heroStats!==heroStats||M.explored!==explored||
       M.heroPassive!==heroPassive||M.heroPower!==heroPower)throw Error('Runtime changed')
    w=0
    if(mode==='compact'&&typeof v.fog?.[0]==='string'){
      const layers=M.mapOf(v).layers
      if(layers.length===1&&layers[0].w*layers[0].h===v.fog[0].length){
        w=layers[0].w;h=layers[0].h
      }
    }
    live=v
    counts.decisions++
    try{
      Object.assign(M,selected)
      const result=fn()
      if(result&&typeof result.then==='function')throw Error('Expected a synchronous decision')
      return result
    }finally{Object.assign(M,original);live=null}
  }
  function close(){
    if(closed)return
    if(live)throw Error('Active decision')
    closed=true
    cache.uninstall()
    reserved.delete(M)
  }
  return {call,close,report:()=>({...counts,...cache.report()})}
}

export function observer(M,mode='ranks',onBlock){
  assert.ok(modes.includes(mode))
  if(mode==='native')return protectedView(M,onBlock)
  const state=scope(M,mode)
  let mask
  try{mask=protectedView(M,onBlock)}catch(e){state.close();throw e}
  return {wrap(start){
    const guard=mask.wrap(start)
    return live=>{
      const turn=state.call(live,()=>guard(live))
      return {next(v=live){return state.call(v,()=>turn.next(v))}}
    }
  },report:state.report,close(){state.close();mask.close()}}
}
