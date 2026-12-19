import test from 'node:test'
import assert from 'node:assert/strict'
import {existsSync,readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {createHash} from 'node:crypto'
import {sanctuary,back} from './mistvale-evolution-sanctuary-policy.mjs'

const leader={id:1,type:'leader',x:4,y:2,hp:40,mp:2,gear:'cloak',tonic:true,side:0}
const visible={side:0,fog:true,round:7,units:[leader,{id:2,side:1,x:2,y:2,hp:20}]}
const map={tiles:Array(5).fill('.........')}
const steps=[{x:3,y:2,cost:1,path:[{x:3,y:2}]},{x:5,y:2,cost:1,path:[{x:5,y:2}]},
  {x:6,y:2,cost:2,path:[{x:5,y:1},{x:6,y:2}]}]
const M={v4Visible:v=>v,mapOf:()=>map,stats:()=>({hp:40}),explored:(_,p)=>p.y!==1,
  distance:(a,b)=>Math.abs(a.x-b.x)+Math.abs(a.y-b.y),moves:()=>steps,v11Orders:{lesson:()=>null}}
test('Do not use an unseen path or an already spent leader',()=>{
  assert.deepEqual(back(M,visible,visible,leader),{kind:'move',id:1,x:5,y:2,z:0})
  assert.equal(back(M,visible,visible,{...leader,acted:true}),undefined)
  assert.equal(back(M,visible,visible,{...leader,mp:0}),undefined)
})
test('Spend remaining movement only after all normal attacks and then close the turn',()=>{
  const queue=[{kind:'attack',id:3,target:2,attack:0},{kind:'end'}],events=[]
  const normal={next:()=>queue.shift()}
  const pilot=sanctuary(M,{fallback:()=>normal,notify:e=>events.push(e)},{start:7,stop:7},[])
  assert.equal(pilot({...visible,round:6}),normal)
  const turn=pilot(visible)
  assert.equal(turn.next().kind,'attack')
  assert.equal(turn.next().kind,'move')
  assert.equal(turn.next().kind,'end')
  assert.deepEqual(events.map(t=>t.stage),['withdraw'])
  assert.equal(pilot({...visible,round:8}),normal)
})
test('Start the regular controller on the board after a quoted purchase',()=>{
  const events=[],s={...visible,bag:{},units:[{...leader,hp:15}]}
  const buy={kind:'economy',op:'craft',type:'potion'}
  const mock={...M,economy:{recipes:{potion:{}},quote:()=>true},
    usable:v=>!!v.bag.potion,v11Orders:{...M.v11Orders,craft:()=>buy}}
  const ctx={notify:e=>events.push(e),fallback:v=>{
    assert.equal(v.units[0].hp,40)
    return {next:()=>({kind:'end'})}
  }}
  const turn=sanctuary(mock,ctx,{start:7,stop:7},[])(s)
  assert.equal(turn.next(s),buy)
  assert.deepEqual(turn.next({...s,bag:{potion:1}}),{kind:'use',id:1,item:'potion'})
  assert.equal(turn.next(visible).kind,'move')
  assert.deepEqual(events.map(t=>t.stage),['supply','supply','withdraw'])
})

const dir='training/mistvale/evolution/sanctuary/5238a8ad7ed42a14ccb0b98e3fdd5f455a7da77946892014e08cf6ab544694e5/'
const read=f=>JSON.parse(readFileSync(dir+f+'.json'))
const unpack=f=>JSON.parse(gunzipSync(readFileSync(dir+f+'.json.gz')))
const hash=value=>createHash('sha256').update(JSON.stringify(value)).digest('hex')

test('Both eight-game windows keep exactly the same whole trace up to and including the first protected turn',
  {skip:!existsSync(dir+'summary.json')},()=>{
    const plan=read('plan'),rows=read('rows'),summary=read('summary')
    assert.equal(hash(plan),summary.key)
    assert.equal(hash(rows),summary.hash)
    assert.equal(plan.targets.length,8)
    assert.equal(summary.total,rows.length+summary.wins.length)
    assert.ok(summary.total<=24)
    const first=new Map()
    for(const row of rows){
      const t=plan.targets.find(a=>a.id===row.id)
      const {data,log,link}=unpack(row.arm+'/'+row.id)
      assert.equal(link,hash([row.key,data,log]))
      assert.equal(link,row.link)
      for(const {action:a} of data.events)if(a.id!==undefined)assert.equal(a.id,t.lord)
      if(row.arm==='early')continue
      const n=data.trace.findIndex(([k,r,a])=>k===t.seat&&r===t.round&&a.kind==='end')
      assert.ok(n>=0)
      const key=hash(data.trace.slice(0,n+1))
      if(row.arm==='once')first.set(t.id,key)
      else assert.equal(key,first.get(t.id))
    }
    assert.equal(first.size,8)
    assert.equal(rows.filter(t=>t.arm==='sustained').length,8)
  })
