import test from 'node:test'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {existsSync,readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {forecast,menu} from '../scripts/mistvale-evolution-rally-field-shift-policy.mjs'

const point=x=>({x,y:0,z:0})
const u={...point(1),id:3,mp:0,side:0,hp:10}
const foe={...point(6),id:7,side:1,hp:10}
const s={side:0,fog:false,config:{},phase:'playing',bag:{},units:[u,foe],commands:[{points:2,used:false}]}
const distance=(a,b)=>Math.abs(a.x-b.x)
const engine={distance,stats:()=>({mp:4,reach:2,attacks:[{reach:2}]}),inReach:(s,a,b,r)=>distance(a,b)<=r,
  mapOf:()=>({tiles:[Array(8).fill('.')]}),
  moves:()=>[2,3,4,5].map(x=>({...point(x),cost:x-1,path:[point(x)]})),
  preview:board=>({x:board.units[0].x}),exchangeOdds:(u,t,q)=>({dealt:q.x+5,taken:0,kill:0,loss:0}),
  recipients:()=>[u],commandTypes:{march:{cost:2}},
  v11Orders:{item:(u,item)=>({kind:'use',id:u.id,item}),craft:()=>null},usable:()=>true}
test('Predict both the full replenish path and the best three-point march without changing the real unit',()=>{
  const options=forecast(engine,s,u,[foe])
  assert.deepEqual(options.map(t=>[t.id,t.cost,t.point.x]),[[3,4,5],[3,3,4]])
  assert.equal(s.units[0].mp,0)
  const choice=menu(engine,s,[u],options)
  assert.deepEqual(choice.action,{kind:'order',order:'march',id:3})
  assert.equal(choice.selected[0].cost,3)
})
test('No credit for an existing attack, unknown destination or losing exchange',()=>{
  const close={...u,mp:3}
  assert.deepEqual(forecast(engine,{...s,units:[close,foe]},close,[foe]),[])
  const fogged={...engine,explored:(_,p)=>p.x!==4&&p.x!==5}
  assert.deepEqual(forecast(fogged,{...s,fog:true},u,[foe]),[])
  const risky={...engine,exchangeOdds:()=>({dealt:8,taken:10,kill:0,loss:1})}
  assert.deepEqual(forecast(risky,s,u,[foe]),[])
})
test('One global movement item can serve several allies but cannot reserve a hex twice',()=>{
  const s2={...s,commands:[{used:true}],bag:{tailwind:1}}
  const t={id:3,target:8,cost:4,mp:0,value:17,point:point(2)}
  const choices=[t,{...t,id:4,target:9},{...t,id:5,target:10,point:point(3)}]
  const pick=menu(engine,s2,[u],choices)
  assert.equal(pick.action.item,'tailwind')
  assert.deepEqual(pick.selected.map(p=>p.id),[3,5])
  assert.equal(menu(engine,{...s2,bag:{}},[u],choices),undefined)
})

const dir='training/mistvale/evolution/rally-field-shift/7f5cdec899c3d654724660115f8213bbbc8ae56585510571f476c62994fa0d2a/'
const read=k=>JSON.parse(readFileSync(dir+k+'.json'))
const digest=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex')
test('Every selected refill branches on the same active turn with real movements and shot receipts',
  {skip:!existsSync(dir+'summary.json')},()=>{
    const plan=read('plan'),selection=read('selection'),summary=read('summary'),rows=read('rows')
    assert.equal(summary.key,digest(plan))
    assert.equal(summary.selection,digest(selection.targets))
    assert.equal(summary.hash,digest(rows))
    assert.equal(summary.n,Math.min(summary.eligible,plan.limit))
    assert.equal(new Set(rows.map(r=>r.id)).size,rows.length)
    for(const r of rows){
      const t=selection.targets.find(t=>t.id===r.id)
      assert.equal(r.parent,t.parent)
      const {data,log,link}=JSON.parse(gunzipSync(readFileSync(dir+r.arm+'/'+r.id+'.json.gz')))
      assert.equal(link,r.link)
      assert.equal(link,digest([r.key,data,log]))
      assert.equal(digest(data.trace.slice(0,r.prefix.n)),t.best.prefix.hash)
      assert.equal(data.trace[r.prefix.n-1][2].kind,'move')
      assert.deepEqual(log,r.orders)
      const refill=log.find(e=>e.stage==='shift-refill')
      assert.deepEqual(refill.action,t.best.opportunity.action)
      assert.deepEqual(refill.targets,t.best.opportunity.selected)
      assert.equal(log.filter(e=>e.stage==='shift-hit').length,r.count)
      for(const [i,e] of log.entries()){
        assert.equal(e.round,r.start)
        assert.deepEqual(data.trace[r.prefix.n+i][2],e.action)
        if(e.stage==='shift-move')assert.ok(e.old<e.cost&&e.mp>=e.cost)
        if(e.stage==='shift-hit'){
          assert.equal(log[i-1].stage,'shift-move')
          assert.equal(log[i-1].action.id,e.action.id)
          assert.ok(refill.targets.some(z=>z.target===e.action.target&&z.id===e.action.id&&z.value>0))
        }
      }
      if(r.actual.result.win){
        assert.equal(data.result.winner,plan.targets.find(t=>t.id===r.id).seat)
        assert.deepEqual(read('proof-'+r.arm+'-'+r.id),{key:r.key,link:r.link})
      }
    }
  })
