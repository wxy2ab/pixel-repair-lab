import test from 'node:test'
import assert from 'node:assert/strict'
import {existsSync,readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {createHash} from 'node:crypto'
import {closing,threat,options,mark,returnToKeep} from '../scripts/mistvale-evolution-expedition-end-policy.mjs'

const p=x=>({x,y:0,z:0})
const distance=(a,b)=>Math.abs(a.x-b.x)
const unit=(id,x,side=0)=>({...p(x),id,side,hp:40,mp:5})
const leader=(id,x,side)=>({...unit(id,x,side),type:'leader'})
const s={fog:true},chief=leader(1,0,0)
const M={distance,explored:(_,t)=>t.x<=40}
const stat={mp:5,reach:3,attacks:[{reach:2},{reach:3}]}
const context=(line,foes)=>({s,chief,line,foes,range:new Map([...line,...foes].map(u=>[u,stat]))})

test('A far or unknown objective never generates a combat forecast or movement search',()=>{
  const line=[unit(2,4),unit(3,5)],boss=leader(9,14,1)
  const c=context(line,[boss])
  assert.deepEqual(options(M,null,c,boss,{}),[])
  boss.x=13
  assert.deepEqual(closing(M,c,boss),[line[1]])
  boss.x=41
  line[0].x=39
  assert.deepEqual(options(M,null,c,boss,{}),[])
})
test('Threat uses replenished enemy movement, skips unseen units and cannot see past reach',()=>{
  const foes=[unit(2,8,1),unit(3,9,1),unit(4,5,0),unit(5,4,2)]
  foes[0].mp=0
  foes[3].guard=true
  const c=context([],foes)
  assert.deepEqual(threat(M,c),[foes[0]])
  assert.deepEqual(threat({...M,explored:()=>false},c),[])
})
test('The same attacker can choose between an immediate shot and moving to a lower-risk hex',()=>{
  const friend=unit(2,5),boss=leader(9,8,1),c=context([friend],[boss])
  const cells=[{...p(6),cost:1},{...p(7),cost:6},{...p(8),cost:4},{...p(5),cost:0,z:1}]
  const engine={...M,moves:()=>cells,expected:n=>n,inReach:(s,x,y,r)=>distance(x,y)<=r,
    defensePreview:(_,u,x)=>({failed:x.x===8}),
    preview:(_,id,t,index)=>index===1?{attacker:13,defender:8}:null,
    forecast:(_,u,t,w)=>({attacker:w.reach===2?11:6,defender:0})}
  const safe=options(engine,null,c,boss,{position:0,risk:1})
  assert.deepEqual(safe.map(t=>[t.from.x,t.attack]),[[6,0],[5,1],[6,1]])
  const rush=options(engine,null,c,boss,{position:0,risk:0})
  assert.equal(rush[0].here,true)
  friend.acted=true
  assert.deepEqual(options(engine,null,c,boss,{}),[])
})
test('Debuffing requires three distinct attackers and a live skill preview',()=>{
  const group=[unit(2,3),unit(3,4),unit(4,5)].map(u=>({u}))
  const boss=leader(9,6,1)
  const engine={...M,abilities:()=>['mark'],skills:{mark:{reach:3}},skillPoints:()=>2,
    skillCost:()=>2,skillPreview:(_,id)=>id===4}
  assert.equal(mark(engine,null,{s},boss,[group[0],group[1],group[1]]),undefined)
  assert.deepEqual(mark(engine,null,{s},boss,group),{kind:'skill',skill:'mark',id:4,target:9})
  assert.equal(mark({...engine,skillPoints:()=>1},null,{s},boss,group),undefined)
  assert.equal(mark({...engine,skillPreview:()=>null},null,{s},boss,group),undefined)
})
test('The chief goes home only when the keep is reachable and known',()=>{
  const home={...leader(1,2,0),cost:2},map={tiles:[['.','.','k']],spawns:[home]}
  const engine={...M,moves:()=>[home]}
  assert.deepEqual(returnToKeep(engine,null,{s,map,chief}),{kind:'move',id:1,...p(2)})
  assert.equal(returnToKeep({...engine,explored:()=>false},null,{s,map,chief}),undefined)
  assert.equal(returnToKeep(engine,null,{s,map,chief:home}),undefined)
})

const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex')
const dir='training/mistvale/evolution/expedition-end/a616e7a7d34f338fe1d3b7759f6c17ae61ddaab0d0f27865c338472f5eb199f0/'
const json=f=>JSON.parse(readFileSync(dir+f+'.json'))
const record=(d,r)=>JSON.parse(gunzipSync(readFileSync(d+r.arm+'/'+r.id+'.json.gz')))
test('Each sealed duel exactly reproduces the original double or single elimination and proves wins',
  {skip:!existsSync(dir+'step-1.json')},()=>{
    const plan=json('plan'),source='training/mistvale/evolution/expedition/'+plan.prior+'/'
    assert.equal(plan.targets.length,4)
    assert.deepEqual(plan.targets.map(t=>t.marks.length),[2,2,2,1])
    let parent=hash(plan),prev=[]
    for(let n=1;existsSync(dir+'step-'+n+'.json');n++){
      const {summary,rows}=json('step-'+n)
      assert.equal(summary.parent,parent)
      assert.equal(summary.step,n)
      assert.equal(summary.hash,hash(rows))
      assert.deepEqual(rows.slice(0,prev.length),prev)
      assert.equal(rows.length,summary.n)
      for(const r of rows.slice(prev.length)){
        const {link,data,log}=record(dir,r)
        assert.equal(link,r.link)
        assert.equal(hash([r.key,data,log]),r.link)
        const t=plan.targets.find(t=>t.id===r.id)
        const src=record(source,t)
        assert.equal(src.link,r.parent)
        assert.deepEqual(t.cut,r.prefix)
        assert.equal(r.policy.spec.start,t.cut.round+1)
        const before=src.data.trace.slice(0,t.cut.n)
        assert.equal(hash(before),r.prefix.hash)
        assert.deepEqual(data.trace.slice(0,t.cut.n),before)
        assert.deepEqual(r.marks.slice(0,t.marks.length),t.marks)
        if(r.mutation)assert.ok(prev.some(z=>z.id===r.id&&z.link===r.mutation))
        if(r.actual.result.win){
          assert.equal(data.result.winner,t.seat)
          assert.deepEqual(json('proof-'+r.arm+'-'+r.id),{key:r.key,link:r.link})
        }
      }
      parent=hash(summary)
      prev=rows
    }
  })
