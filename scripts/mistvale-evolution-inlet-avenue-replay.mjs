import assert from 'node:assert/strict'
import {join} from 'node:path'
import {game} from './mistvale-evolution-estuary-series.mjs'
import {native} from './mistvale-evolution-toll-eval-control.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {protectedView} from './mistvale-evolution-inlet-sight.mjs'
import {get,digest,grid} from './mistvale-evolution-inlet-purse-data.mjs'
import {domain} from './mistvale-evolution-inlet-flow.mjs'
import {actor} from './mistvale-evolution-inlet-grid.mjs'
import {artifact} from './mistvale-evolution-inlet-grid-snap.mjs'
import {root} from './mistvale-evolution-inlet-avenue-fit.mjs'
import {launch} from './mistvale-evolution-inlet-avenue-policy.mjs'

export function run(){
  const M=native(),undo=installKnownForts(M),mask=protectedView(M)
  try{
    const models=get(root,'heads'),ticket=get(root,'ticket'),replay=join(root,'replay')
    const picks=get(replay,'choices')
    assert.deepEqual([digest(models),digest(picks)],[ticket.heads,get(replay,'report').choices])
    const key='guarded',heads={timing:models.live.timing,[key]:models.live[key]}
    for(const arm of ['base','guild','line']){
      const q=picks.find(t=>t.live[key]===arm),n=Math.floor(q.i/36),stamp=get(grid,'batch-'+n)
      const dir=join(grid,''+n,stamp.grid),plan=get(dir,'plan'),rows=get(dir,'rows')
      assert.deepEqual([digest(plan),digest(rows),plan.config.split],[stamp.grid,stamp.hash,'search'])
      const m=plan.maps.find(t=>t.i===q.i),j=rows.findIndex(t=>t.i===q.i&&t.seat===q.seat)
      const ref=artifact({dir,plan,grid:stamp.grid},j,arm)
      assert.equal(ref.link,rows[j].links[arm])
      const make=a=>actor(domain(m.config),a,{})
      const {data,observations}=game(M,mask,m,q.seat,(...args)=>launch(...args,make,{key,heads}))
      const decision=observations.find(t=>t.value.stage==='avenue').value
      assert.deepEqual([decision.arm,decision.chance,data.hash,data.repairs],
        [arm,q.chance,ref.one.data.hash,[]])
      assert.deepEqual(data.trace,ref.one.data.trace)
      console.log(JSON.stringify({arm,i:m.i,seat:q.seat,actions:data.trace.length,hash:data.hash}))
    }
  }finally{mask.close();undo()}
}
if(import.meta.main)run()
