import test from 'node:test'
import assert from 'node:assert/strict'
import {existsSync,readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {gunzipSync} from 'node:zlib'
import {target,approach,enlist} from '../scripts/mistvale-evolution-outrider-wing.mjs'
import {exchange,stockpile} from '../scripts/mistvale-evolution-outrider-column.mjs'

const distance=(a,b)=>Math.abs(a.x-b.x)+Math.abs(a.y-b.y)
const pos=x=>({x,y:0})
test('Target changes when a public goal disappears and honors a visible threat',()=>{
  const c={line:[],chief:pos(0),ranked:[
    {side:1,goal:pos(19),units:[pos(1),pos(5)],guarded:2},
    {side:2,goal:pos(14),units:[],guarded:0}]}
  assert.equal(target({distance},c,null,'near').side,2)
  assert.equal(target({distance},c,null,'danger').side,1)
  c.ranked[0].goal=null
  assert.equal(target({distance},c,1,'near').side,2)
  c.ranked[1].goal=null
  assert.equal(target({distance},c,1,'near'),undefined)
})
test('Scout uses a legal unknown landing without evaluating its hidden contents',()=>{
  const unit={id:4,mp:6,...pos(0)},s={fog:true}
  const stop=()=>assert.fail('Hidden ground leaked into scoring')
  const M={distance,explored:()=>false,moves:()=>[2,4,6].map(x=>({x,y:0,cost:x,path:[pos(x)]})),
    mapOf:stop,wildAt:stop,defensePreview:stop}
  const c={s,foes:[],range:new Map([[unit,{reach:3}]])}
  assert.equal(approach(M,s,c,unit,pos(12),8,0).x,4)
  assert.equal(approach(M,s,c,unit,pos(12),0,0).x,6)
})
test('A trade that uses the last action can prepare the next turn. An invalid quote never spends.',()=>{
  const stock={gem:2,wood:8,crystal:0,stone:14}
  const s={bag:{},eco:{sites:[{side:0,branch:1}]}}
  const M={capitalLevel:()=>2,ecoStock:()=>stock,townBlocked:()=>false,
    economy:{plotIndex:()=>0,siteLevel:()=>3,has:()=>true,recipes:{tailwind:{cost:{gem:2,wood:4,crystal:3}}},
      quote:(_,a)=>a.op==='buy'&&a.amount<=3},
    v11Orders:{craft:()=>undefined}}
  assert.deepEqual(stockpile(M,s,{stock:2}),{kind:'economy',op:'buy',type:'crystal',amount:3})
  M.economy.quote=()=>null
  assert.equal(exchange(M,s,{crystal:3}),undefined)
  s.bag.tailwind=2
  assert.equal(stockpile(M,s,{stock:2}),undefined)
})
test('Recruitment compares ranged candidates and respects the quoted cost and reserve',()=>{
  const M={distance,recruitCells:()=>[pos(1),pos(3)],recruitTypes:()=>['bow','sword'],
    twilightUnit:(_,t)=>t,stats:u=>({cost:15,mp:5,reach:u.type==='bow'?3:1,attacks:[{reach:3,damage:7,strikes:3}]}),
    v11Orders:{pay:(_,a,cost,keep)=>[a,cost,keep]}}
  const [order,cost,keep]=enlist(M,{}, {s:{},line:[]},pos(10),{bows:5,keep:9})
  assert.deepEqual(order,{kind:'recruit',type:'bow',x:3,y:0,z:0})
  assert.deepEqual(cost,{gold:15})
  assert.equal(keep,9)
})

const digest=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex')
const read=path=>JSON.parse(readFileSync(path+'.json'))
const packed=path=>JSON.parse(gunzipSync(readFileSync(path+'.json.gz')))
const dirs=['training/mistvale/evolution/outrider/eb537a41550569b49c000d870d572357f1df8295574e0c92d6dcef3c82ee24eb','training/mistvale/evolution/outrider/4ed1e07f1ca849ef209829a1dd378ee9949870a2784e87b9cde7961cfdb30329','training/mistvale/evolution/outrider/0f2068251126d6f7a3273c39071d34ad2de3817c72d70312e97b2feebbd70c3c','training/mistvale/evolution/outrider/c4c28e7cf5d003582d08fe9d1cb6a25431ba90ec6223b2f7211c0d381fcc3566']
for(const [dir,name] of [[dirs[0],'wave'],[dirs[0],'harry'],[dirs[1],'storm'],[dirs[2],'step-4'],[dirs[3],'step-6']]){
  const file=dir+'/'+name
  test('Archive '+name+' verifies every retained trace and rejected branch',{skip:!existsSync(file+'.json')},()=>{
    const plan=read(dir+'/plan'),{rows,summary}=read(file)
    assert.equal(digest(plan),summary.key)
    assert.equal(digest(rows),summary.hash)
    for(const row of rows){
      const {data,log,link}=packed(dir+'/'+row.arm+'/'+row.id)
      assert.equal(digest([row.key,data,log]),row.link)
      assert.equal(link,row.link)
      assert.equal(row.actual.result.win,summary.wins.some(t=>t[2]===link))
      if(row.parent){
        const p=plan.parents.find(t=>t.id===row.id)
        assert.equal(row.parent,p.link)
        const original=packed(dirs[1]+'/storm/'+row.id)
        assert.equal(original.link,p.link)
        assert.equal(digest(data.trace.slice(0,p.n)),p.prefix)
        assert.deepEqual(data.trace.slice(0,p.n),original.data.trace.slice(0,p.n))
      }
      if(row.actual.result.win){
        assert.deepEqual(read(dir+'/proof-'+row.arm+'-'+row.id),{key:row.key,link})
        assert.equal(row.actual.result.winner,data.result.winner)
        assert.equal(data.result.reason,'expedition')
      }
    }
  })
}
