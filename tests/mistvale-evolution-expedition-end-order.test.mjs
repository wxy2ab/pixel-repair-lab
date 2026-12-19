import test from 'node:test'
import assert from 'node:assert/strict'
import {existsSync,readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {createHash} from 'node:crypto'
import {choices} from '../scripts/mistvale-evolution-expedition-end-order.mjs'

test('An alternative is a new actor, not another weapon or hex for the same actor',()=>{
  const unit=(id,x)=>({id,x,y:0,z:0,hp:60,mp:0})
  const line=[unit(1,4),unit(2,5),unit(3,4),unit(4,6)],lord=unit(9,7)
  const range=new Map(line.map(u=>[u,{reach:3,attacks:[{reach:3},{reach:3}]}]))
  const M={distance:(u,t)=>Math.abs(u.x-t.x),v4Visible:v=>v,
    v7Context:s=>({s,line,ranked:[{lord}],range}),inReach:()=>true,expected:n=>n,
    preview:(_,id,t,attack)=>({attacker:12-id+attack,defender:0})}
  const a={kind:'attack',id:1,target:9}
  const spec={position:0,risk:.1}
  const opts=choices(M,{},a,spec)
  assert.deepEqual(opts.map(z=>[z.act.id,z.act.attack,z.move]),[[2,1,null],[3,1,null]])
  assert.deepEqual(choices(M,{}, {...a,target:3},spec),[])
  assert.deepEqual(choices(M,{}, {...a,kind:'move'},spec),[])
  line[1].acted=true
  assert.deepEqual(choices(M,{},a,spec).map(z=>z.act.id),[3,4])
})

const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex')
const dir='training/mistvale/evolution/expedition-end-order/fb897ccaff8414a8d885563e2f4f07a823e17079dea1c349dbf360d0c344ce79/'
const json=f=>JSON.parse(readFileSync(dir+f+'.json'))
const record=(d,r)=>JSON.parse(gunzipSync(readFileSync(d+r.arm+'/'+r.id+'.json.gz')))
test('Isolate the first changed command and require a native full-match receipt for every win',
  {skip:!existsSync(dir+'summary.json')},()=>{
    const plan=json('plan'),summary=json('summary'),rows=json('rows')
    const source='training/mistvale/evolution/expedition-end/'+plan.prior+'/'
    assert.equal(summary.key,hash(plan))
    assert.equal(summary.hash,hash(rows))
    assert.equal(summary.n,8)
    assert.equal(summary.unique,8)
    assert.equal(summary.successes.length,3)
    for(const [i,r]of rows.entries()){
      assert.equal(r.key,hash([summary.key,plan.tasks[i]]))
      const {data,link,log}=record(dir,r)
      assert.equal(link,r.link)
      assert.equal(link,hash([r.key,data,log]))
      const t=plan.targets.find(t=>t.id===r.id),src=record(source,t)
      assert.equal(src.link,r.parent)
      const prefix=src.data.trace.slice(0,r.cut.n)
      assert.equal(hash(prefix),r.cut.hash)
      assert.deepEqual(data.trace.slice(0,r.cut.n),prefix)
      assert.deepEqual(src.data.trace[r.cut.n],[t.seat,r.cut.round,r.cut.act])
      assert.deepEqual(data.trace[r.cut.n],[t.seat,r.cut.round,r.delta.action])
      assert.notEqual(r.cut.act.id,r.delta.action.id)
      const shot=data.trace[r.cut.n+Number(r.delta.action.kind==='move')][2]
      assert.equal(shot.kind,'attack')
      assert.equal(shot.id,r.delta.action.id)
      assert.equal(shot.target,r.cut.act.target)
      if(r.actual.result.win){
        assert.equal(data.result.winner,t.seat)
        assert.equal(r.id,'4-81')
        assert.equal(r.delta.action.id,16)
        assert.equal(data.result.rounds,36)
        assert.equal(data.result.outAt[0],17)
        assert.deepEqual(json('proof-'+r.arm+'-'+r.id),{key:r.key,link:r.link})
      }
    }
    const r=rows.find(t=>t.id==='4-81'&&t.arm==='reorder-2-0')
    assert.equal(r.cut.n,524)
    assert.deepEqual(r.hits.slice(-2).map(h=>[h.actor,h.hp,h.left]),[[16,14,9],[46,9,0]])
  })
