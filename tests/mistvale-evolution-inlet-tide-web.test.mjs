import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {join} from 'node:path'
import {start,eligible} from '../scripts/mistvale-evolution-inlet-tide-web-policy.mjs'
import {pack,validate,sandbox,modelHash} from '../scripts/mistvale-evolution-inlet-tide-web.mjs'
import {digest} from '../scripts/mistvale-evolution-inlet-purse-data.mjs'

function example(admit){
  const unit=(id,side,type,x,y)=>({id,side,type,x,y,hp:30,mp:3,z:0})
  const units=[unit(1,0,'leader',0,0),unit(2,0,'archer',1,1),unit(3,0,'archer',1,2),unit(4,1,'leader',3,1)]
  const board={w:5,h:3,tiles:['.....','.....','.....'],spawns:[units[0],units[3]]}
  const v={round:5,side:0,phase:'playing',config:{victory:'leaders',richness:2},units,bag:{},
    commands:[{points:5,used:false}],gold:[20,0]}
  const activations=[],changes=[],votes=[]
  const M={mapOf:()=>board,townLimits:()=>({actions:2}),commandTypes:{charge:{cost:2}},
    distance:(a,b)=>Math.abs(a.x-b.x)+Math.abs(a.y-b.y),recipients:()=>units.slice(0,3),
    skillEffects:()=>({list:[]}),favoredTime:()=>false,formation:u=>u.type==='leader'?'lord':'bow',
    stats:()=>({hp:40,mp:3,reach:3,heal:0,attacks:[{damage:8,strikes:3}]}),
    v4Visible:s=>s,v1312Model:{},v1312Turn(s,m){
      activations.push({round:s.round,memory:m.memory})
      return {next:()=>({kind:'end'})}
    }}
  const model={kind:'teams',aim:Array(48).fill(0),
    w:[1,1,-1,-1,1].map(s=>[s*(admit?15:-15),...Array(87).fill(0)])}
  const {select}=start(M,q=>changes.push(q),q=>votes.push(q),model)
  return {M,select,v,activations,changes,votes}
}
test('round five warms the observer, one charge precedes the same V13.12 memory',()=>{
  const {v,select,activations,changes,votes}=example(true),begin=select(v)
  assert.equal(begin(v).next().kind,'end')
  assert.equal(votes.length,0)
  const turn=begin({...v,round:6})
  assert.deepEqual(turn.next(),{kind:'order',order:'charge',id:2})
  assert.equal(activations.length,1)
  assert.equal(turn.next().kind,'end')
  assert.equal(begin({...v,round:7}).next().kind,'end')
  assert.deepEqual(activations.map(t=>t.round),[5,6,7])
  assert.equal(new Set(activations.map(t=>t.memory)).size,1)
  assert.deepEqual(votes.map(t=>t.admit),[true])
  assert.equal(changes.length,1)
})
test('decline consumes the opportunity without changing the base action',()=>{
  const {v,select,activations,changes,votes}=example(false),begin=select(v)
  for(const round of [5,6,7,18,19])assert.equal(begin({...v,round}).next().kind,'end')
  assert.deepEqual(activations.map(t=>t.round),[5,6,7,18,19])
  assert.deepEqual(votes.map(t=>t.admit),[false])
  assert.deepEqual(changes,[])
})
test('a used pool cannot activate early and the window ends after round 18',()=>{
  const {v,select,votes}=example(true),begin=select(v)
  assert.equal(begin({...v,round:6,commands:[{points:5,used:true}]}).next().kind,'end')
  assert.equal(begin({...v,round:18}).next().order,'charge')
  const fresh=example(true)
  assert.equal(fresh.select(fresh.v)({...fresh.v,round:19}).next().kind,'end')
  assert.equal(fresh.votes.length,0)
  assert.equal(votes[0].round,18)
})
test('current chapter rules exclude open towns and non-leader games, regardless of score',()=>{
  for(const [victory,actions] of [['eliminate',1],['leaders',0]]){
    const {M,v,select,changes,votes}=example(true)
    v.config.stages=[{},{}]
    v.chapter=1
    M.stageConfig=(config,i)=>{assert.equal(i,1);return {victory}}
    M.townLimits=()=>({actions})
    assert.equal(eligible(M,v),false)
    assert.equal(select(v)({...v,round:6}).next().kind,'end')
    assert.deepEqual([changes,votes],[[],[]])
  }
})
test('the standalone script embeds only the frozen teams weights and preserves the trial UI',async()=>{
  const {folder,receipt,model}=await pack(true)
  const html=readFileSync(join(folder,receipt.file),'utf8'),js=readFileSync(join(folder,'tide.js'),'utf8')
  assert.ok(html.includes(js)&&html.includes('奋进时机研究版'))
  assert.doesNotMatch(html,/MistvaleGrid|MistvaleHex/)
  assert.equal(receipt.promotion,false)
  const M={v1312Model:{},v1312Turn(){}}
  sandbox(js).install(M)
  assert.equal(digest(M.v1313Model.weights.campaign),modelHash)
  assert.throws(()=>validate({...model,history:[]}))
  model.w[0][0]+=.001
  assert.throws(()=>validate(model))
})
