import test from 'node:test'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {existsSync,readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {chooseOrigin,windows} from '../scripts/mistvale-evolution-rally-field-origin.mjs'
import {front,order,support,late} from '../scripts/mistvale-evolution-rally-field-policy.mjs'

const record=(rank,survived,losses)=>({actual:{rank,survived,result:{losses}}})
test('An extra elimination outranks a longer game and ties prefer lower losses',()=>{
  const a=record(2,25,12),b=record(3,50,15),c=record(2,25,9),d=record(2,24,2)
  assert.equal(chooseOrigin([a,b,c,d]),c)
})
test('Each window is a complete own turn and the leader is still alive',()=>{
  const frames=[90,130,230,260,190,30,25].map((hp,i)=>({round:i+1,hp,n:5,chief:i<5?25:0}))
  const w=windows(frames,3)
  assert.equal(w.initial.round,2)
  assert.equal(w.best.round,4)
  assert.equal(w.decline,230)
  assert.equal(windows(frames,7).initial.round,4)
})

const unit=(id,x,side=0)=>({id,x,y:0,z:0,hp:35,mp:3,side})
const troop=(reach,mp=3)=>({mp,reach,hp:35,heal:0,attacks:[{damage:10,strikes:3}]})
const leader=unit(1,0),shooter=unit(2,7),partner=unit(3,8),foe=unit(4,11,1)
const range=new Map([[leader,troop(1)],[shooter,troop(2)],[partner,troop(2)],[foe,troop(2)]])
const engine={v7Context:()=>({line:[shooter,partner],chief:leader,range,foes:[foe]}),
  distance:(u,t)=>Math.abs(u.x-t.x),explored:()=>true,commandTypes:{charge:{cost:3},heal:{cost:3},
    ward:{cost:2},march:{cost:2}},recipients:(s,id)=>id===1?[leader]:[shooter,partner]}
const s={fog:true,commands:[{points:3,used:false}]}
test('The same command can reach two active units while hidden threats cannot justify it',()=>{
  const team=front(engine,s)
  const a=order(engine,s,team,1)
  assert.equal(a.action.order,'charge')
  assert.deepEqual(a.group,[2,3])
  const unseen=front({...engine,explored:()=>false},s)
  assert.equal(order(engine,s,unseen,1),undefined)
  assert.equal(order(engine,{...s,commands:[{used:true,points:3}]},team,1),undefined)
})
test('Skill commitment requires a legal support preview for a nearby ally',()=>{
  const caster=unit(5,6),stats=new Map([...range,[caster,troop(1)]])
  const M={...engine,v7Context:()=>({...engine.v7Context(),line:[shooter,partner,caster],range:stats}),
    skills:{aim:{kind:'buff',reach:2,stat:'accuracy'}},abilities:u=>u===caster?['aim']:[],
    skillPoints:()=>2,skillCost:()=>2,skillPreview:()=>({})}
  const team=front(M,s)
  assert.equal(support(M,s,team,new Set()).id,caster.id)
  assert.equal(support({...M,skillPreview:()=>null},s,team,new Set()),undefined)
  assert.equal(support(M,s,team,new Set([caster.id])),undefined)
})
test('Use a refill only for active units that gain reach',()=>{
  const team=front(engine,s)
  assert.equal(late(engine,s,team,1),undefined)
  const M={...engine,usable:()=>true,v11Orders:{item:(u,item)=>({id:u.id,item})}}
  const units=[{...shooter,mp:0},{...partner,mp:0}]
  const context={...team,units,range:new Map(units.map(t=>[t,troop(2)])),
    meta:new Map(units.map(t=>[t,{close:1,reach:0}]))}
  assert.equal(late(M,{commands:[{used:true}]},context,1).item,'tailwind')
  for(const u of units)u.acted=true
  assert.equal(late(M,s,context,1),undefined)
})
const dir='training/mistvale/evolution/rally-field/90c5d191e6aaf4008032375e87de703128b52819563b86b21f4e8980278cd3fc/'
const read=k=>JSON.parse(readFileSync(dir+k+'.json'))
const digest=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex')
test('All 21 paired training seats preserve their policy prefixes and receipt links',
  {skip:!existsSync(dir+'summary.json')},()=>{
    const plan=read('plan'),selection=read('selection'),summary=read('summary'),rows=read('rows')
    assert.equal(summary.key,digest(plan))
    assert.equal(summary.selection,digest(selection.targets))
    assert.equal(summary.hash,digest(rows))
    assert.equal(summary.n,42)
    assert.equal(new Set(rows.map(r=>r.id)).size,21)
    for(const t of selection.targets){
      const matched=rows.filter(r=>r.id===t.id)
      assert.deepEqual(matched.map(r=>r.arm),['contact','peak'])
      for(const r of matched){
        assert.equal(r.parent,t.link)
        const {data,log,link}=JSON.parse(gunzipSync(readFileSync(dir+r.arm+'/'+r.id+'.json.gz')))
        assert.equal(r.link,link)
        assert.equal(link,digest([r.key,data,log]))
        const p=r.arm==='contact'?t.initial:t.best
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
