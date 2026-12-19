import test from 'node:test'
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {runtime} from '../scripts/mistvale-evolution-runtime.mjs'
import {installKnownForts} from '../scripts/mistvale-evolution-known-forts.mjs'
import {input,parent} from '../scripts/mistvale-evolution-council-games.mjs'
import {baseline,get} from '../scripts/mistvale-evolution-pivot-source.mjs'
import {checked} from '../scripts/mistvale-evolution-beacon-orders.mjs'
import {match} from '../scripts/mistvale-evolution-rendezvous-play.mjs'
import {home,book} from '../scripts/mistvale-evolution-crossfire-source.mjs'
import {watch} from '../scripts/mistvale-evolution-crossfire-replan.mjs'
import {frozen} from '../scripts/mistvale-evolution-maneuver-intent-fit.mjs'
import {packed} from '../scripts/mistvale-evolution-jobs.mjs'
import {digest} from '../scripts/mistvale-v13-auto-jobs.mjs'

const db=book(33),dir=join(home,'replan','a6109beaf580f5d81fd17ac5709f92ba9cf3111968955bfc76c0f63f06f8e17b')
for(const [i,seat,use] of [[1196,0,true],[1204,1,false]]){
  test('same-turn refresh from first public contact, intervention = '+use,()=>{
    const M=runtime(),undo=installKnownForts(M)
    try{
      const t=db.rows.find(t=>t.i===i&&t.seat===seat),src=input()(t)
      const old=baseline(t,src).data,log=[]
      const data=match(M,src.proof,ctx=>{
        const team=parent(ctx,src.env.config.policy)
        return checked(M,team,watch(M,team,frozen().model.x,'respond',log))
      })
      assert.equal(log.length,1)
      assert.deepEqual(log[0].first,t.point.proposal)
      assert.equal(!!log[0].updated,use)
      if(!use)return assert.deepEqual(data,old)
      const record=packed(join(dir,'respond',i+'-'+seat+'.json.gz'))
      assert.equal(record.link,digest([record.request,record.game]))
      assert.deepEqual(data,record.game.data)
      const offset=get(dir,'rows').find(t=>t.i===i&&t.seat===seat).trials.respond.offset
      assert.ok(offset>t.point.offset)
      assert.deepEqual(data.trace.slice(0,offset),old.trace.slice(0,offset))
      assert.equal(data.trace[offset][1],t.point.proposal.round)
    }finally{undo()}
  })
}
