import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {createHash} from 'node:crypto'
import {waypoint} from '../scripts/mistvale-evolution-inlet-tide-crossing-policy.mjs'
import {shouldTurn} from '../scripts/mistvale-evolution-inlet-tide-crossing-wing.mjs'

const folder=new URL('../training/mistvale/evolution/inlet-tide-crossing/',import.meta.url)
const read=name=>JSON.parse(readFileSync(new URL(name,folder)))
const hash=t=>createHash('sha256').update(JSON.stringify(t)).digest('hex')

test('distant sight cannot skip staging and the turn is made within reach of either target',()=>{
  const board={w:41,h:31,groups:[{home:945},{home:325}]}
  const q={wide:4,short:2,turn:5,finish:12}
  assert.deepEqual(waypoint(board,q),{x:36,y:27,z:0})
  assert.deepEqual(waypoint(board,{...q,north:true,wide:15}),{x:4,y:0,z:0})
  assert.equal(shouldTurn(30,32,q),false)
  assert.equal(shouldTurn(6,13,q),false)
  assert.equal(shouldTurn(5,24,q),true)
  assert.equal(shouldTurn(18,12,q),true)
})

test('all archived paths are linked, identical motion has one weight, and two wins cover one seat',()=>{
  const {rows,wins,groups,solved,map,seat,split}=read('index.json')
  assert.deepEqual([map.i,seat,split,solved],[432969,0,'search',1])
  assert.deepEqual([rows.length,groups.length,wins.length],[18,11,2])
  assert.deepEqual(groups.flat().sort((a,b)=>a-b),rows.map(t=>t.index))
  for(const g of groups){
    assert.equal(new Set(g.map(i=>rows[i].id)).size,1)
    assert.equal(g.filter(i=>rows[i].unique).length,1)
  }
  for(const r of rows){
    const dir=new URL('../inlet/'+r.dir+'/',folder)
    const filename=map.i+'-'+seat+'-'+r.arm+'.json.gz'
    const {one,request,receipt,link}=JSON.parse(gunzipSync(readFileSync(new URL('games/'+filename,dir))))
    assert.equal(request,hash([r.key,map.i,map.terrain,seat,r.arm]))
    assert.equal(link,hash([request,one,receipt]))
    assert.deepEqual([link,receipt.repairs,receipt.n,receipt.hash],[r.link,0,r.y.actions,r.y.hash])
    assert.equal(hash(one.data.trace.filter(([s,k,a])=>a.kind!=='order')),r.id)
    if(r.run==='scout')assert.equal(r.hits.length,0)
    if(r.run==='direct')assert.ok(one.orders[0].every(t=>t.step!=='cross'))
    if(r.run==='flank'){
      assert.ok(r.confirmed&&r.y.win&&r.y.rounds===6&&r.y.losses===0)
      assert.deepEqual(r.hits.map(t=>t.unit),['falcon','sunwing',r.arm==='south'?'gryphon':'tempest'])
      assert.equal(r.hits.at(-1).after,0)
      assert.equal(one.orders[0].filter(t=>t.step==='tailwind').length,2)
      assert.ok(one.orders[0].filter(t=>t.step==='cross').length>=35)
      assert.deepEqual(r.sourceOffset,one.observations.map(t=>t.offset))
    }
  }
})
