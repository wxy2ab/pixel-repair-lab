import test from 'node:test'
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {digest} from '../scripts/mistvale-v13-auto-jobs.mjs'
import {packed} from '../scripts/mistvale-evolution-jobs.mjs'
import {runtime} from '../scripts/mistvale-evolution-runtime.mjs'
import {installKnownForts} from '../scripts/mistvale-evolution-known-forts.mjs'
import {input,parent} from '../scripts/mistvale-evolution-council-games.mjs'
import {checked} from '../scripts/mistvale-evolution-beacon-orders.mjs'
import {match} from '../scripts/mistvale-evolution-rendezvous-play.mjs'
import {get,baseline} from '../scripts/mistvale-evolution-pivot-source.mjs'
import {home} from '../scripts/mistvale-evolution-crossfire-source.mjs'
import {book as late} from '../scripts/mistvale-evolution-crossfire-late.mjs'
import {pair} from '../scripts/mistvale-evolution-crossfire-timing-fit.mjs'
import {predict,learn,player,timed} from '../scripts/mistvale-evolution-crossfire-timing.mjs'
import {frozen} from '../scripts/mistvale-evolution-maneuver-intent-fit.mjs'

const commit=join(home,'timing','ce25ca0046be517568f03862c681d8fa046855531c22ab51237cf008dc33b020')
const before=get(commit,'before'),predictions=get(commit,'predictions')
const db=late(34),M=runtime(),fetch=input()
test('waiting forecasts use the prior block only and cannot use future cover availability',()=>{
  assert.equal(digest(predictions),get(commit,'commit').hash)
  assert.equal(digest(before),get(commit,'plan').model)
  assert.deepEqual(Object.keys(player(before)),['play'])
  const t=db.src.rows.find(t=>t.i===1243&&t.seat===0)
  const p=t.point.proposal,x=predict(before,p,t.players)
  assert.equal(x.choice,'wait')
  assert.deepEqual(predict(before,{...p,later:null,outcome:'loss'},t.players),x)
  assert.deepEqual(predict(before,{...p,later:{offset:714},outcome:'win'},t.players),x)
  const u=db.rows.find(t=>t.i===1243&&t.seat===0)
  const args={...t,results:{base:t.source,hunt:t.source},trials:{hunt:{}}}
  assert.throws(()=>pair(args,{...u,point:{offset:t.point.offset-1}},{...x,i:t.i,seat:t.seat}))
  assert.deepEqual(learn({},[{point:null}]),{})
})
for(const [i,seat,offset] of [[1236,1,null],[1243,0,714]])test('replay the actual waiting controller on '+i+'/'+seat,()=>{
  const j=db.rows.findIndex(t=>t.i===i&&t.seat===seat)
  const t=db.src.rows[j],r=db.rows[j],src=fetch(t),undo=installKnownForts(M),seen=[]
  try{
    assert.equal(predictions[j].choice,'wait')
    assert.equal(r.point?.offset??null,offset)
    const data=match(M,src.proof,ctx=>{
      const team=parent(ctx,src.env.config.policy)
      return checked(M,team,timed(M,team,frozen().model.x,player(before),e=>seen.push(e)))
    })
    assert.deepEqual(seen,[{choice:'wait',proposal:t.point.proposal}])
    const game=offset?packed(join(db.dir,'cover',i+'-'+seat+'.json.gz')).game:baseline(t,src)
    assert.deepEqual(data,game.data)
  }finally{undo()}
})
