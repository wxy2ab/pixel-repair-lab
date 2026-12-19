import assert from 'node:assert/strict'
import {join} from 'node:path'
import {open} from './mistvale-v138-ffa.mjs'
import {masked} from './mistvale-evolution-relief-mask.mjs'
import {visible} from './mistvale-evolution-harbor-clear.mjs'
import {verified} from './mistvale-evolution-cairn-arena.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {home,get,digest} from './mistvale-evolution-inlet-purse-data.mjs'
import {root as gap} from './mistvale-evolution-inlet-gap.mjs'
import {root as pairs} from './mistvale-evolution-inlet-prospect-gap.mjs'
import {root as unwon,source} from './mistvale-evolution-inlet-unwon.mjs'
import {follow} from './mistvale-evolution-inlet-volley-policy.mjs'
import {hybrids} from './mistvale-evolution-inlet-mix-policy.mjs'

// A handoff to the incumbent is also a potential divergence.
export function split(M,mask,map,seat,one,mode){
  const [first,second]=hybrids[mode]
  const {trace,combat}=one.data,orders=one.orders[seat]
  const openings=one.observations.filter(t=>t.value.stage==='volley'&&t.value.why==='opening')
  assert.deepEqual(openings.map(t=>t.offset),orders.filter(t=>t.stage==='command/volley'&&t.why==='opening').map(t=>t.offset))
  if(!openings.length)return null
  const P=masked(visible(M)),g=open(map.config)
  try{
    assert.deepEqual([g.s.rng>>>0,digest(M.mapOf(g.view()).tiles)],[combat,map.terrain])
    let step=0
    for(const {offset,value:o} of openings){
      assert.deepEqual([trace[offset],o.mode],[[seat,o.round,o.action],first])
      while(step<=offset){
        const [k,r,a]=trace[step++]
        assert.deepEqual([g.side,g.s.round],[k,r])
        assert.ok(g.act(a))
      }
      if(trace[step]?.[0]!==seat||trace[step][1]!==o.round)continue
      const v=g.view()
      v.config.seed=0
      const probe=mask.wrap(live=>({next(){
        const s=P.v4Visible(live)
        return [first,second].map(k=>follow(P,s,o,k)??null)
      }}))
      const [before,after]=probe(v).next(v)
      const parent=orders.find(t=>t.offset===step&&t.stage==='command/volley')
      assert.deepEqual(before,parent?.action??null)
      if(digest(before)!==digest(after))return {offset:step,round:o.round,before,after}
    }
    return null
  }finally{g.dispose()}
}
export function references({map,j,pilot}){
  const dir=pilot?join(home,'variety','07bb9bea9c3973cd3d12dfb277e82bef8cc7b6458ba53d017a187b72ca11c1dc'):gap
  const src=join(dir,''+map.i),page=get(dir,'map-'+(j+1)),meta=get(src,'plan'),rows=get(src,'rows')
  assert.deepEqual([meta.map,meta.split,page.j,page.i,page.key,page.hash],
    [map,'search',j,map.i,digest(meta),digest(rows)])
  const base=verified(src,page.key,map,null,'base')
  const bySeat=map.seats.map(seat=>{
    assert.deepEqual([rows[seat].links.base,rows[seat].results.base],
      [base.link,terminal(base.one.data,seat)])
    return {base}
  })
  if(pilot){
    const anchor=get(unwon,'map-76'),p=source(76,get(unwon,'map-75').previous)
    assert.deepEqual([p.map,anchor.result.pending,anchor.previous],[map,[],digest(p.proof)])
    const d=join(unwon,''+map.i),s=get(d,'summary')
    assert.deepEqual([digest(s),s.key],[anchor.result.hash,digest(get(d,'plan'))])
    for(let n=1;n<=s.trials;n++){
      const t=get(d,'trial-'+n)
      if(!['relay','screen'].includes(t.arm))continue
      const item=verified(d,s.key,map,t.seat,t.arm)
      assert.deepEqual([item.link,terminal(item.one.data,t.seat)],[t.link,t.y])
      bySeat[t.seat][t.arm]=item
    }
  }else if(map.config.victory==='leaders'){
    const d=join(pairs,''+map.i),plan=get(d,'plan'),rs=get(d,'rows'),p=get(pairs,'map-'+(plan.n+1))
    assert.deepEqual([plan.map,plan.split,p.key,p.hash,p.source],[map,'search',digest(plan),digest(rs),digest(page)])
    for(const seat of map.seats)for(const k of ['relay','screen']){
      const item=verified(d,p.key,map,seat,k)
      assert.deepEqual([item.link,terminal(item.one.data,seat)],[rs[seat].links[k],rs[seat].results[k]])
      bySeat[seat][k]=item
    }
  }
  return bySeat
}
