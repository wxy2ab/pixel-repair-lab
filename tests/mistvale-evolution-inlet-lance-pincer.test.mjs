import test from 'node:test'
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {opposite,coupled} from '../scripts/mistvale-evolution-inlet-lance-pincer.mjs'
import {opportunities} from '../scripts/mistvale-evolution-inlet-lance-opportunity.mjs'
import {source,control} from '../scripts/mistvale-evolution-inlet-lance-panel.mjs'
import {runtime,divergence} from '../scripts/mistvale-evolution-inlet-ladder-arena-game.mjs'
import {root} from '../scripts/mistvale-evolution-inlet-lance-pincer-study.mjs'
import {get,digest} from '../scripts/mistvale-evolution-inlet-purse-data.mjs'
import {verified} from '../scripts/mistvale-evolution-cairn-arena.mjs'
import {compare} from '../scripts/mistvale-evolution-inlet-lance-report.mjs'

test('Opposite hexes reflect across odd and even columns',()=>{
  assert.deepEqual(opposite({x:1,y:1},{x:2,y:2}),{x:3,y:2})
  for(let x=1;x<8;x++)for(let dx=-1;dx<=1;dx++)for(let dy=-1;dy<=1;dy++){
    const c={x,y:5},p={x:x+dx,y:5+dy}
    assert.deepEqual(opposite(opposite(p,c),c),p)
  }
})
test('A live first view finds a low-retaliation flank before reading the terminal label',()=>{
  const src=source(26),{m}=src,ref=control(src),rt=runtime()
  try{
    const events=opportunities(rt,m,ref,coupled)
    const {event,round,offset}=events[0],q=event.pincer
    assert.deepEqual([round,offset,q.aid,q.id,q.attack,q.target],[25,1804,145,142,1,19])
    assert.ok(q.before<.002&&q.kill>.38&&q.taken===0&&q.originalTaken>29)
    assert.equal(events[2].event.pincer,undefined)
    const dir=join(root,'map-26'),ticket=get(dir,'ticket')
    assert.deepEqual(events,ticket.starts)
    const {one,receipt}=verified(dir,digest(ticket),m,0,'pincer')
    assert.equal(receipt.repairs,0)
    assert.deepEqual(one.data.trace.slice(offset,offset+3),ref.data.trace.slice(offset,offset+3))
    assert.equal(divergence(ref.data,one.data,0),offset+3)
  }finally{rt.close()}
})
test('A seat swap is a gain and a loss, even on one map with unchanged net wins',()=>{
  const outcome=(winner,seat)=>({winner,win:winner===seat,rounds:17,timeout:false})
  const s=compare([{j:26,rows:[0,1].map(seat=>({seat,b:outcome(0,seat),y:outcome(1,seat)}))}])
  assert.deepEqual([s.base,s.wins,s.gained,s.lost,s.flips.length],[1,1,1,1,2])
})
