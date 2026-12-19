import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync,existsSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {createHash} from 'node:crypto'
import {assign,walk,aid} from '../scripts/mistvale-evolution-rally-policy.mjs'
import {cluster} from '../scripts/mistvale-evolution-rally-stage-2.mjs'

const unit=(id,x,mp=3)=>({id,x,y:0,z:0,hp:20,mp})
const near={side:1,goal:unit(11,9)},far={side:2,goal:unit(12,18)},chief=unit(1,0)
const line=[unit(2,1),unit(3,3),unit(4,2),unit(5,5)]
const range=new Map(line.map((u,i)=>[u,{mp:3,hp:40,reach:i<2?3:1,attacks:[{damage:5,strikes:4}]}]))
const c={line,chief,range,ranked:[near,far]}
const distance=(u,t)=>Math.abs(u.x-t.x)
const M={distance}

test('Assign the long-range squad to the farther castle or explicitly swap destinations',()=>{
  const squad=assign(M,c,{split:2,reverse:false})
  assert.deepEqual([...squad],[[2,2],[3,2],[4,1],[5,1]])
  assert.deepEqual([...assign(M,c,{split:2,reverse:true}).values()],[1,1,2,2])
  assert.ok([...assign(M,{...c,ranked:[far]},{split:2,reverse:false}).values()].every(x=>x===2))
  assert.equal(assign(M,{...c,ranked:[]},{split:2}).size,0)
})

test('A supplied terrain field can prefer a detour while fog disables full map routing',()=>{
  const goal={x:22,y:0},u=line[0]
  const fields=new Map(),spec={routes:true,axis:0}
  const engine={distance,moves:()=>[2,3].map(x=>({x,y:0,cost:2,path:[x]})),routes(){
    return new Map([['1,0',{cost:24}],['2,0',{cost:14}],['3,0',{cost:18}]])
  }}
  const board={...c,s:{fog:false},map:{tiles:[Array(30).fill('.')]}}
  assert.equal(walk(engine,{},board,u,goal,0,spec,fields).x,2)
  assert.equal(fields.size,1)
  const hidden={...engine,routes:()=>assert.fail('hidden terrain'),explored:()=>false}
  assert.equal(walk(hidden,{}, {...board,s:{fog:true},foes:[]},u,goal,0,spec,new Map()).x,3)
})
test('A squad order checks public eligible recipients and still needs command points',()=>{
  const engine={...M,recipients:(_,id)=>id===3?[line[0],line[1]]:[line.find(u=>u.id===id)]}
  const board={commands:[{used:false,points:3}]}
  assert.equal(cluster(engine,board,c,'charge').id,3)
  assert.deepEqual(aid(engine,board,c,{heal:true}),{kind:'order',order:'heal',id:3})
  board.commands[0].points=2
  assert.equal(aid(engine,board,c,{heal:true}),undefined)
  board.commands[0]={used:true,points:4}
  assert.equal(aid(engine,board,c,{heal:true}),undefined)
})

const hash=a=>createHash('sha256').update(JSON.stringify(a)).digest('hex')
const dir='training/mistvale/evolution/rally/216ec5c3c4610c7c0b98c38e8b0e19eddf924295afbb39c27c00d82e19bbdc87/'
const read=n=>JSON.parse(readFileSync(dir+n+'.json'))
const packed=r=>JSON.parse(gunzipSync(readFileSync(dir+r.arm+'/'+r.id+'.json.gz')))
test('Every sealed generation restores its own branch and every success has a repeat receipt',
  {skip:!existsSync(dir+'step-1.json')},()=>{
    const plan=read('plan')
    assert.equal(plan.previous,'d3a10513ae047c0aa5ae6d9ab16c5bf71f5344b376ac608e60a732ef6554c1ff')
    assert.deepEqual(plan.targets.map(u=>u.id),['3-49','6-90'])
    let before=[],parent=hash(plan)
    for(let step=1;existsSync(dir+'step-'+step+'.json');step++){
      const {rows,summary}=read('step-'+step)
      assert.equal(summary.key,hash(plan))
      assert.equal(summary.hash,hash(rows))
      assert.equal(summary.parent,parent)
      assert.deepEqual(rows.slice(0,before.length),before)
      for(const r of rows.slice(before.length)){
        const {data,log,link}=packed(r)
        assert.equal(link,r.link)
        assert.equal(link,hash([r.key,data,log]))
        assert.equal(hash(data.trace.slice(0,r.prefix.n)),r.prefix.hash)
        const t=plan.targets.find(z=>z.id===r.id)
        if(r.parent!==t.parent){
          const old=before.find(z=>z.link===r.parent&&z.id===r.id)
          assert.ok(old)
          assert.deepEqual(packed(old).data.trace.slice(0,r.prefix.n),data.trace.slice(0,r.prefix.n))
        }
        if(r.actual.result.win){
          assert.equal(data.result.winner,t.seat)
          assert.deepEqual(read('proof-'+r.arm+'-'+r.id),{key:r.key,link:r.link})
        }
      }
      assert.equal(rows.length,summary.n)
      parent=hash(summary)
      before=rows
    }
  })
