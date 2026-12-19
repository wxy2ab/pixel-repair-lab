import test from 'node:test'
import assert from 'node:assert/strict'
import {existsSync,readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {createHash} from 'node:crypto'
import {catchUp} from '../scripts/mistvale-evolution-expedition-end-pair.mjs'
import {recipient} from '../scripts/mistvale-evolution-expedition-end-supply.mjs'
const s={fog:true,bag:{tailwind:2}}
const distance=(u,t)=>Math.abs(u.x-t.x)
const M={distance,explored:()=>true,usable:()=>true,moves:()=>[],v11Orders:{item:(u,item)=>({kind:'use',id:u.id,item})}}
const leader={x:22,id:9}
const near={id:1,x:19,hp:10,mp:0}
const far={id:2,x:10,hp:10,mp:0}
const c={chief:{id:3},line:[near,far],ranked:[{lord:leader}],range:new Map([[near,{mp:6,reach:3}],[far,{mp:6,reach:4}]])}
test('Wait only for a known target and a remaining unit that can catch up with available stock',()=>{
  const a={id:1,target:9}
  assert.deepEqual(catchUp(M,null,s,c,a,{}),{kind:'use',id:3,item:'tailwind'})
  assert.equal(catchUp(M,null,{...s,bag:{tailwind:1}},c,a,{}),undefined)
  assert.equal(catchUp({...M,explored:()=>false},null,s,c,a,{}),undefined)
  assert.equal(catchUp(M,null,s,{...c,line:[near]},a,{}),undefined)
})
test('Reserve a prism for an eligible unit or use ordinary next-shooter allocation',()=>{
  assert.equal(recipient(M,s,c,'next'),undefined)
  assert.equal(recipient(M,s,c,'rear'),far)
  assert.equal(recipient(M,s,c,'near'),near)
  assert.equal(recipient({...M,usable:()=>false},s,c,'rear'),undefined)
})
const pair='training/mistvale/evolution/expedition-end-pair/f215f41b5ee849e276ddff2159a1ef23196b4e1332ec9cc3bc7fe9a463e73edf/'
const reserve='training/mistvale/evolution/expedition-end-reserve/53b92edb513d625e3b79960e61161720c17b255230f7d637b17c7315f08bea1b/'
const supply='training/mistvale/evolution/expedition-end-supply/c4728bc7ec53658724cf0da528ea5ab2766a83b8755fee287527af05ac684d7f/'
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex')
const json=(d,f)=>JSON.parse(readFileSync(d+f+'.json'))
const record=(d,r)=>JSON.parse(gunzipSync(readFileSync(d+r.arm+'/'+r.id+'.json.gz')))
test('Only the craft and equip commands were inserted before the finishing blow',
  {skip:![pair,reserve,supply].every(d=>existsSync(d+'summary.json'))},()=>{
    for(const d of [pair,reserve,supply]){
      const plan=json(d,'plan'),rows=json(d,'rows'),summary=json(d,'summary')
      assert.equal(hash(plan),summary.key)
      assert.equal(hash(rows),summary.hash)
      for(const r of rows){
        const {data,log,link}=record(d,r)
        assert.equal(link,r.link)
        assert.equal(link,hash([r.key,data,log]))
        const {prefix}=plan.targets[0]
        assert.equal(hash(data.trace.slice(0,prefix.n)),prefix.hash)
      }
    }
    const [both,wait,all]=json(pair,'rows')
    const [repair]=json(reserve,'rows')
    const [win]=json(supply,'rows')
    assert.deepEqual([both,wait,all,repair,win].map(t=>t.closestHP),[1,3,1,7,0])
    assert.equal(repair.parent,all.link)
    assert.deepEqual(repair.hits.slice(-2).map(t=>t.actor),[26,60])
    assert.equal(win.parent,both.link)
    const orig=record(pair,both).data.trace
    const {trace,result}=record(supply,win).data
    assert.equal(result.winner,0)
    assert.equal(result.rounds,18)
    assert.equal(result.losses[0],11)
    assert.deepEqual(trace[702],[0,18,{kind:'economy',op:'craft',type:'prism'}])
    assert.deepEqual(trace[714],[0,18,{kind:'equip',item:'prism',id:65}])
    assert.equal(trace.length,729)
    assert.deepEqual(trace.filter((_,i)=>i!==702&&i!==714),orig.slice(0,727))
    assert.deepEqual(win.hits.map(t=>t.actor),both.hits.map(t=>t.actor))
    assert.deepEqual(win.hits.map(t=>t.left),[65,49,45,25,13,0])
    assert.deepEqual(both.hits.map(t=>t.left),[65,49,45,27,15,1])
    assert.deepEqual(json(supply,'proof-spare-next-3-67'),{key:win.key,link:win.link})
  })
