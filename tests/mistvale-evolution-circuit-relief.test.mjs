import test from 'node:test'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {existsSync,readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {loss,peak} from '../scripts/mistvale-evolution-circuit-relief-origin.mjs'
import {exposure,responseOrder,care,settle} from '../scripts/mistvale-evolution-circuit-relief-policy.mjs'
test('Response loss counts damage on returning survivors and full HP of casualties only',()=>{
  const first={loss:1,chief:25,units:[{id:1,hp:25},{id:2,hp:15},{id:3,hp:17}]}
  const last={loss:2,chief:0,units:[{id:2,hp:27},{id:3,hp:7},{id:4,hp:25}]}
  assert.deepEqual(loss(first,last),{dead:1,hp:35,chiefLost:true})
})
test('Only full responses with a living commander and two earlier windows can set the pivot',()=>{
  const frame={complete:true,chief:35,dead:5,hp:130,round:12}
  assert.equal(peak([frame,{...frame,round:2,dead:8},{...frame,round:18,chief:0,dead:6},
    {...frame,round:22,dead:10,complete:false},{...frame,round:17,hp:125}]),frame)
  assert.equal(peak([frame,{...frame,round:15,hp:138}]).round,15)
})
const unit=(id,x,side=0)=>({id,x,y:0,z:0,hp:35,mp:3,side})
const target=unit(1,0),guard=unit(2,1),one=unit(3,2,1),two=unit(4,4,2)
const s={units:[target,guard,one,two]}
const engine={distance:(a,b)=>Math.abs(a.x-b.x),stats:()=>({heal:0}),evasion:()=>20,
  inReach:(s,u,t,r)=>Math.abs(u.x-t.x)<=r,canScreen:(u,t,g)=>u.x>t.x&&g===guard}
const bow={reach:2,strikes:3,damage:10},row={actor:one,cells:[one,one],weapons:[bow,bow]}
test('Each actor contributes one threat, guards only reduce directional physical shot exposure',()=>{
  const a=exposure(engine,s,target,[row])
  assert.equal(a.near,1)
  assert.equal(a.covered,1)
  assert.equal(a.incoming,22.5)
  const b=exposure(engine,s,target,[{...row,weapons:[{...bow,magic:true}]}])
  assert.equal(b.covered,0)
  assert.equal(b.incoming,30)
  const c=exposure(engine,s,target,[row,{...row,actor:two,cells:[two,{...two,x:-2}]}])
  assert.equal(c.near,2)
  assert.equal(c.now,1)
  assert.equal(c.covered,1)
  assert.equal(c.incoming,40.5)
  assert.ok(c.score>a.score)
})
test('Prefer army-wide care when enough damage is spread over allies, respect command budget',()=>{
  const M={...engine,v11Orders:{item:(u,item)=>item,craft:()=>undefined},usable:()=>true,
    recipients:()=>[target,guard],commandTypes:{ward:{cost:2},heal:{cost:3}}}
  const context={units:[target,guard],meta:new Map([[target,{hurt:17,danger:32}],[guard,{hurt:18,danger:36}]])}
  const board={commands:[{points:3}],bag:{}}
  assert.equal(care(M,board,context,false),'aurora')
  assert.equal(responseOrder(M,board,context,false).action.order,'heal')
  board.commands[0].points=2
  assert.equal(responseOrder(M,board,context,false).action.order,'ward')
  board.commands[0].used=true
  assert.equal(responseOrder(M,board,context,false),undefined)
})
test('Discretionary movement stays reserved, invalid refills force fresh decisions on unmodified MP',()=>{
  const board={...s,side:0,round:5}
  const views=[]
  const ctx={fallback:v=>{
    const mp=v.units.map(u=>u.mp)
    views.push(mp)
    return {next:()=>mp[0]?{kind:'end'}:{kind:'use',item:'tailwind',id:guard.id}}
  }}
  const driver=settle({usable:()=>false},ctx,new Set([target.id,guard.id]),board)
  assert.equal(driver.next(board).kind,'end')
  assert.deepEqual(views,[[0,0,3,3],[3,3,3,3]])
  assert.equal(target.mp,3)
})
const dir='training/mistvale/evolution/circuit-relief/acb8f7bce7edd23ab466b17f4c37cc6a9ec88ddfdf21a821627879171528eed0/'
const read=k=>JSON.parse(readFileSync(dir+k+'.json'))
const digest=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex')
test('All 18 paired training seats preserve their policy prefixes and receipt links',
  {skip:!existsSync(dir+'summary.json')},()=>{
    const plan=read('plan'),selection=read('../parents/'+plan.source+'/targets'),summary=read('summary'),rows=read('rows')
    assert.equal(summary.key,digest(plan))
    assert.equal(summary.selection,digest(selection.targets))
    assert.equal(summary.hash,digest(rows))
    assert.equal(summary.n,36)
    assert.equal(new Set(rows.map(r=>r.id)).size,18)
    for(const t of selection.targets){
      const matched=rows.filter(r=>r.id===t.id)
      assert.deepEqual(matched.map(r=>r.arm),['triage','screen'])
      for(const r of matched){
        assert.equal(r.parent,t.link)
        const {data,log,link}=JSON.parse(gunzipSync(readFileSync(dir+r.arm+'/'+r.id+'.json.gz')))
        assert.equal(r.link,link)
        assert.equal(link,digest([r.key,data,log]))
        const p=t.cuts[Number(r.arm==='screen')]
        assert.equal(r.start+r.span-2,t.pivot.round)
        assert.deepEqual(peak(t.history),t.pivot)
        assert.deepEqual(p,r.prefix)
        assert.equal(digest(data.trace.slice(0,p.n)),p.hash)
        assert.ok(log.every(e=>e.round>=r.start&&e.round<r.start+r.span))
        if(r.actual.result.win){
          assert.equal(data.result.winner,t.seat)
          assert.deepEqual(read('proof-'+r.arm+'-'+r.id),{key:r.key,link:r.link})
        }
      }
    }
  })
